# Investigación (Fase 0): Página de inicio con la línea de tiempo del mes

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Fecha**: 2026-12-11

No quedan `NEEDS CLARIFICATION`. Cada decisión indica lo investigado, la razón y las alternativas.
Lo verificado en la documentación local de Next.js 16.5 (`web/node_modules/next/dist/docs/`, como
exige `web/AGENTS.md`) se cita con su archivo. Las decisiones marcadas **[verificar]** dependen de
un comportamiento que la documentación no confirma del todo; el plan las convierte en
verificaciones tempranas (B1, B2, S1, S2) con alternativa ya definida.

**Revisión 2026-12-11**: la spec ahora incluye contrato y backend. Cambian R1 (nota), R2, R3, R4 y
R5, y desaparecen la suma de dinero en la web, el Route Handler del acumulado, la concurrencia de
6 llamadas y el tope de 60 meses.

Hechos del código y del contrato en los que se apoya todo lo demás:

- `GET /api/v1/incomes` y `GET /api/v1/expenses` filtran por `month` (`AAAA-MM`), devuelven una
  página `{ content, page, size, totalElements, totalPages }` y aceptan `size` de 1 a 100 (por
  defecto 20). Hoy no hay totales ni rango de fechas.
- `amount` es un `number` JSON; `transactionDate` es texto `AAAA-MM-DDTHH:mm:ss` sin zona. Las
  respuestas **no** traen la fecha de registro.
- Backend (`backend-mi-bolsillo/CLAUDE.md`): capas `controller → service → persistence → model` por
  módulo; SQL solo en `persistence/`; un módulo usa a otro solo por su `service`; dinero
  `BigDecimal` escala 2; esquema creado por `ddl-auto=update`, sin Flyway ni Liquibase; `Clock` y
  `TimeProperties` ya existen (`CurrentMonth` los usa para el mes actual en la zona de la
  aplicación).
- `IncomeRepository` no tiene sumas; `ExpenseRepository` ya tiene `sumAmount(userId, categoryId,
  from, to)` con `coalesce(sum(e.amount), 0)` (la usa el presupuesto).
- `web/src/lib/api/reads.ts` no pasa `size`: las lecturas existentes reciben 20 por página y el
  historial de la spec 003 depende de eso.
- `apiCall` ya añade el token, aplica 10 s de espera por llamada, usa `cache: "no-store"` y
  normaliza errores a español.
- `web/src/app/(private)/layout.tsx` envuelve las páginas en `<Suspense>` y tiene la barra de
  navegación; el enlace "Mi Bolsillo" ya lleva a `/`.

---

## R1. Cómo se lee el mes completo (web)

**Decisión**: una función `readAllMovements(month)` en `src/lib/api/movements.ts` que, para
ingresos y para gastos a la vez, pide la página 0 con `size=100`, lee `totalPages` y pide las
páginas restantes en paralelo; devuelve todos los movimientos del mes. El `month` se pasa
explícito (`now.month`) y proviene del mismo `getNowInBogota()` que da "hoy".

- Los movimientos se deduplican por `id` dentro de cada tipo: si alguien registra algo mientras
  se leen las páginas, el desplazamiento de las páginas puede repetir una fila.
- Cualquier página que falle hace fallar la lectura completa (FR-019: nunca días parciales). La
  página usa `unwrap`, que lanza y muestra `error.tsx` con "Reintentar".
- Las lecturas existentes (`getIncomes`, `getExpenses`) no se tocan: se agregan lecturas nuevas
  con `size: 100`.
- La página pide **en paralelo** la lectura del mes, las categorías y los saldos (`getBalance`,
  R4); no se pide nada dos veces.

**Razón**: el contrato obliga a paginar y la línea de tiempo necesita todos los movimientos del
mes para ordenar y agrupar por día. Con 100 por página, 500 movimientos (volumen de diseño,
ingresos y gastos juntos) son como máximo 5 páginas por tipo y 2 rondas de red. Lo que **ya no**
hace falta es leer el mes para sumar: los totales los entrega el backend (R4).

**Alternativas**
- *Dejar el tamaño por defecto (20)*: 5 veces más llamadas para el mismo mes. Descartado.
- *Un endpoint de backend que devuelva el mes ya agrupado por día*: ampliaría mucho el contrato
  y movería a la API una decisión de pantalla (días, hoy). Descartado (principio VII); la web
  agrupa con una función pura.

## R2. Dónde se ordena y se agrupa (web)

**Decisión**: una función pura en `src/lib/timeline/build-timeline.ts` (sin `server-only`, sin
React): `buildTimeline(incomes, expenses, { month, today })` une, ordena, agrupa por día y garantiza
el día de hoy. **No suma dinero.**

**Orden dentro de un día** (FR-024, cierra CHK013): por el texto `transactionDate` ascendente; a
igual valor, por `createdAt` ascendente (un `createdAt` vacío cuenta como el más antiguo); a
igual valor, el **ingreso antes que el gasto**; entre dos del mismo tipo, el de **`id` menor**.
Nunca se usa `Date` para ordenar: el texto `AAAA-MM-DDTHH:mm:ss` ya ordena igual que el tiempo.

**Día y hora**: el día es `transactionDate.slice(0, 10)` y la hora `slice(11, 16)`. Un movimiento
cuyo día no empiece con el mes pedido se descarta (defensa; la API ya filtra).

**Razón**: son reglas de pantalla con casos límite (23:59, mismo minuto, mes sin movimientos, hoy
sin movimientos). Como funciones puras se prueban sin navegador ni servidor. Con `createdAt` el
desempate entre un ingreso y un gasto ya no es arbitrario: se sabe cuál se registró antes.

**Alternativa**: ordenar en el backend: ya devuelve el más reciente primero por página; reordenar
por día y hora es una decisión de la pantalla y se haría igual de nuevo al unir dos listas.

## R3. Dinero y sumas: en el servidor

**Decisión**: **toda la aritmética de dinero ocurre en el backend**, con `BigDecimal` de escala 2
y sumas de la base de datos (`sum(amount)`); la web recibe números ya calculados y solo les da
formato. Se eliminan de la web `cents.ts`, la suma en centavos enteros y la resta del saldo.

- Consultas nuevas en `persistence/` (JPQL, siempre filtradas por `user.id`):
  - `sumAmountInRange(userId, from, to)`: suma de un tipo con `transactionDate` en `[from, to)`
    (en gastos, junto al `sumAmount` por categoría que ya existe y no cambia).
  - `sumAmountBefore(userId, to)`: suma de un tipo con `transactionDate < to`.
  - Ambas con `coalesce(sum(x.amount), 0)`, así que sin movimientos devuelven 0. El servicio
    aplica `setScale(2)` al resultado.
- La web recibe `number` JSON con hasta dos decimales (por ejemplo `-1250500.5`). Solo se formatea
  con `formatMoney` (es-CO); no se suma, no se resta y no se compara. Un saldo `0` nunca se
  muestra como `-0,00` (prueba unitaria).

**Razón**: `BigDecimal` en el servidor es la forma exacta de sumar dinero (constitución III);
mantenerlo en un solo lugar evita que la web y el backend calculen distinto (SC-005, SC-012) y
hace el acumulado independiente de la cantidad de movimientos.

**Alternativas**
- *Seguir sumando centavos en la web*: ya era correcto, pero obligaba a leer todo el mes y,
  para el acumulado, 120 llamadas. Lo pidió el usuario: toda la lógica de saldos va en el servidor.
- *Sumar en Java sobre las filas leídas*: trae miles de filas por una suma. La base lo hace mejor.

## R4. Los saldos: un solo endpoint

**Decisión**: `GET /api/v1/balance?month=AAAA-MM` (módulo nuevo `balance`). `month` es opcional
(si falta, el mes actual en la zona de la aplicación, como en los historiales) y usa el mismo
patrón de validación (`MonthRange.PATTERN`) y el mismo mensaje en español de los historiales
("El mes debe tener el formato AAAA-MM"). Respuesta `BalanceResponse`:

| Campo | Significado |
|---|---|
| `month` | el mes calculado, `AAAA-MM` |
| `incomeTotal` | suma de ingresos con fecha dentro del mes |
| `expenseTotal` | suma de gastos con fecha dentro del mes |
| `monthBalance` | `incomeTotal − expenseTotal` |
| `accumulatedBalance` | ingresos − gastos de todo el historial hasta el final del mes |

- **Cómo se calcula el acumulado**: `accumulatedBalance = (ingresos anteriores al mes − gastos
  anteriores al mes) + monthBalance`. Así el acumulado es **coherente por construcción** con el
  saldo del mes aunque alguien registre un movimiento entre dos consultas. Sin tope de años
  (decisión del usuario). Los movimientos de meses posteriores no cuentan.
- **Cuatro sumas**: ingresos y gastos del mes, e ingresos y gastos anteriores al mes. Todo en una
  transacción de solo lectura.
- **Arquitectura**: `BalanceController` → `BalanceService` → `IncomeService` y `ExpenseService`
  (nuevos métodos `sumInRange` y `sumBefore`, que llaman a su repositorio). El módulo `balance`
  no tiene entidades ni SQL.
- **Seguridad**: el id del usuario sale del token (`CurrentUser.id(jwt)`), nunca de un parámetro;
  sin sesión responde 401 como el resto de `/api/v1`.
- **Mes consultado**: el acumulado llega al final del mes consultado, no a hoy.

**Razón**: la web necesita los cuatro valores en cada visita de la página (los totales siempre,
los saldos al alternar); una sola respuesta evita llamadas, esperas y estados de carga distintos
(el alternar es instantáneo, sin Route Handler ni error propio del acumulado).

**Alternativas**
- *Dos endpoints (resumen y acumulado)*: el usuario eligió uno solo; el acumulado cuesta una
  suma más, no justifica una ruta aparte.
- *Tabla de saldos o caché*: dato duplicado que hay que mantener al editar y borrar; innecesario
  mientras la suma indexada sea rápida (B2).
- *Parámetros `from` y `to`*: más general, pero ninguna pantalla lo pide (principio VII).

## R5. Fecha y hora de registro (`createdAt`)

**Decisión**: columna `created_at` (`TIMESTAMP(0)`, `secondPrecision = 0`) en `incomes` y
`expenses`; campo `createdAt` en `Income` y `Expense` con `@Column(name = "created_at",
updatable = false, nullable = true)`.

- **Quién la fija**: el constructor de la entidad recibe la hora de `CurrentDateTime` (clase nueva
  en `shared/service/`: `LocalDateTime.now(clock.withZone(zona de la aplicación))` truncada a
  segundos, la misma zona que usa `CurrentMonth`). Se fija **solo al crear**; `update(...)` no la
  toca (FR-023).
- **Respuestas**: `IncomeResponse.createdAt` y `ExpenseResponse.createdAt`, con el mismo
  `@JsonFormat` que `transactionDate` (`yyyy-MM-dd'T'HH:mm:ss`), `null` si no hay valor. En el
  contrato es opcional y anulable (`type: string, nullable: true`), así que no rompe a los
  clientes existentes.
- **Filas existentes**: `ddl-auto=update` agrega la columna con `null` y no la rellena. Se deja
  `null` a propósito: copiar `transactionDate` sería inventar un dato (FR-023).
- **PUT/PATCH**: `createdAt` no está en los `Request` y no se puede modificar desde la API.

**Razón**: es el dato que permite ordenar dos movimientos de la misma fecha y hora según el orden
real de registro, incluso entre un ingreso y un gasto (los `id` son secuencias separadas y no se
pueden comparar). Pasa también a mostrarse en el futuro sin otro cambio.

**Alternativas**
- *`NOT NULL` con un `DEFAULT now()`*: rellenaría las filas viejas con la fecha de la migración,
  un dato falso. Y `ddl-auto=update` no agrega `NOT NULL` sin valor por defecto sobre tablas con
  filas.
- *Anotaciones de auditoría de Spring Data (`@CreatedDate`)*: añaden configuración
  (`@EnableJpaAuditing`) y dependen del reloj del sistema, no del `Clock` inyectable que usa el
  resto; para una columna no valen la pena.
- *Hibernate `@CreationTimestamp`*: usa el reloj de la JVM y su zona, y no se puede controlar en
  las pruebas.

**[verificar] B1**: que `ddl-auto=update` agregue la columna nullable sobre tablas con filas y no
falle. Alternativa: `ALTER TABLE` documentado en el quickstart.

**Resultado de B1 (verificado)**: con `incomes` y `expenses` creadas sin la columna y con una fila
ya guardada en cada una, al arrancar el backend nuevo con `ddl-auto=update` Hibernate agrega
`created_at` como `TIMESTAMP(0)` **nullable** en las dos tablas, sin fallar. Las filas viejas
quedan con `created_at = null`. No hace falta un `ALTER TABLE` a mano ni una herramienta de
migración.

## R6. Situar la vista en hoy y volver a hoy

**Decisión**: `today-control.tsx` (componente de cliente) recibe el identificador del día de hoy
(`today`, que viene del servidor, nunca del reloj del navegador) y:

1. **Al montarse y cada vez que Activity vuelve a mostrar la página**, ejecuta un efecto que
   desplaza el encabezado de hoy a la parte visible con `scrollIntoView({ block: "start" })`
   instantáneo. Esto cumple la suposición de la spec: al volver desde un detalle, la vista queda
   de nuevo en hoy.
2. Observa la sección de hoy con `IntersectionObserver` (con `rootMargin` superior igual a la
   altura de la barra de totales). Cuando hoy **no** se ve, muestra un botón flotante "Ir a hoy".
3. Al pulsar el botón desplaza a hoy y **mueve el foco al encabezado de hoy**
   (`tabindex="-1"`, `focus({ preventScroll: true })`), para que un usuario de teclado no pierda
   el foco cuando el botón desaparezca.
4. Respeta `prefers-reduced-motion`: el desplazamiento del botón es suave solo si el usuario no
   pidió reducir el movimiento; el inicial es siempre instantáneo.

El botón es un `<button>` con nombre accesible "Ir a hoy", alcanzable con Tab y con el área de
toque mínima de 44 px que usa el resto de la web (`min-h-11`).

**La barra de totales y el saldo quedan fijas arriba (`sticky top-0`)**: como la vista arranca en
la mitad del mes, sin esto los totales quedarían fuera de pantalla justo al abrir. Cada encabezado
de día lleva `scroll-margin-top` para no quedar tapado por la barra (S2).

**Razón**: el contenido se dibuja en el servidor y el desplazamiento solo puede hacerlo el
navegador, así que hace falta una pieza mínima de cliente. Sin JavaScript, la lista se ve
completa desde el primer día del mes: degrada a usable.

**[verificar] S1 y S2**: con `cacheComponents` Next conserva hasta 3 páginas ocultas
(`guides/preserving-ui-state.md`) y los efectos "se limpian y se vuelven a ejecutar con normalidad"
al mostrarse (`guides/migrating-to-cache-components.md`); el efecto debe confirmarse. El
parpadeo antes de situar la vista se mide; ver las alternativas en el plan.

**Alternativas**
- *Enlace `<a href="#today">`*: cambia la URL y añade entradas al historial, y no sabe cuándo
  hoy ya está a la vista.
- *Contenedor interno con desplazamiento propio*: desplazamiento anidado, malo en móvil y con
  altura difícil de calcular con la barra de la app.
- *Siempre visible*: la spec pide que no estorbe cuando hoy ya se ve.

## R7. Estado de cliente y la preservación de páginas con Activity

**Decisión**: el componente `balance-summary.tsx` solo guarda en su estado **qué saldo se muestra**
(del mes o acumulado) y lo reinicia a "saldo del mes" en un `useLayoutEffect` con limpieza, como
indica la guía de Next.js para estados transitorios. Los valores llegan como propiedades desde el
servidor; alternar no hace ninguna llamada.

**Riesgo de aislamiento (FR-016, SC-008)**: lo mismo que conserva el estado puede dejar en el DOM
oculto la línea de tiempo de la cuenta anterior tras cerrar sesión. Hay una prueba E2E con
navegación dentro de la aplicación y "atrás"/"adelante"; si falla, la mitigación es que cerrar
sesión haga una navegación completa del documento.

**Razón**: con `cacheComponents` la página no se desmonta al abrir un detalle: se oculta y
conserva el estado (`guides/preserving-ui-state.md`). La spec dice que la elección no se conserva
entre visitas.

## R8. Frescura de los datos (FR-014)

**Decisión**: agregar `revalidatePath("/")` a las cuatro acciones que escriben movimientos:
`createIncomeAction` y `updateIncomeAction` (en `actions/incomes.ts`) y `createExpenseAction` y
`updateExpenseAction` (en `actions/expenses.ts`).

**Razón**: hoy invalidan `/incomes`, `/expenses` y `/budget`, no `/`. La documentación dice que,
por ahora, una acción de servidor también refresca las demás páginas visitadas, pero lo describe
como "temporal" (`api-reference/functions/revalidatePath.md`); no se puede apoyar un requisito en
eso. Los saldos se vuelven a pedir en la misma carga (`no-store`), así que quedan frescos.

## R9. Qué se muestra en cada fila y en el encabezado de cada día

**Decisión**:

- **Fila** = enlace a `/incomes/{id}` o `/expenses/{id}` (toda la fila es el enlace, con área de
  toque mínima de 44 px): etiqueta de texto **Ingreso** o **Gasto**, descripción, categoría,
  valor (`formatMoney`) y hora de 12 horas (`7:45 p. m.`). Con el ícono de la categoría, igual que los historiales, y
  si las categorías no cargan se usa el ícono de reemplazo (la lista no depende de ellas).
- **Diferencia ingreso/gasto sin depender del color**: la etiqueta de texto y, además, el color
  (`success` y `danger` de los tokens ya definidos); el valor se muestra sin signo (como en los
  historiales). Un **saldo negativo** sí lleva signo menos.
- **Valor de fecha futura**: no se distingue visualmente; solo aparece en su día, abajo (CHK010).
- **Descripción larga**: se ajusta a varias líneas (`break-words`), sin recortar, para que se
  pueda leer entera.
- **Encabezado del día** (`h2`): `formatDayLabel("2026-12-11")` → `Viernes, 11 de diciembre`,
  con `Intl.DateTimeFormat("es-CO")` fijado en UTC y construido desde partes del texto, sin zona
  horaria del navegador. El día de hoy lleva el prefijo `Hoy ·`.
- **Formato**: la hora es de 12 horas, `7:45 p. m.` (FR-025; se arma a mano, con espacios normales, para no depender de ICU) y los valores usan `es-CO` (spec, Assumptions).

**Alternativa**: reutilizar `TransactionList`: está pensada para el historial paginado de un tipo
(sin agrupar, con subcategoría y método); forzarla complicaría ambas pantallas. Se reutilizan
solo `CategoryIcon`, `formatMoney` y los tokens.

## R10. Estados: carga, error, vacío

**Decisión**:

- **Carga**: la cáscara estática del layout y su `<Suspense>` con `ListSkeleton` (ya existen).
- **Error de la página**: `unwrap` lanza y `error.tsx` muestra "Reintentar" (ya existe; mismo
  comportamiento que los historiales). No hay datos parciales: si fallan los saldos o cualquier
  página del mes, falla la página completa (FR-019).
- **Día de hoy sin movimientos**: sección normal con el mensaje "Hoy no tienes movimientos."
- **Mes vacío** (además del día de hoy): mensaje "Este mes aún no tienes movimientos." encima de
  la línea de tiempo y los tres valores en `0,00`.

## R11. Pruebas

**Decisión**: tres niveles en la web, como en la spec 003, y dos en el backend, como en las
specs 001 y 002.

- **Backend (JUnit 5 + Spring Boot test)**:
  - `BalanceServiceTest`: cuatro sumas combinadas, saldo negativo, escala 2 y mes por defecto.
  - `IncomeServiceTest`/`ExpenseServiceTest`: `createdAt` fijado al crear, no cambia al modificar,
    `sumInRange`/`sumBefore` delegan al repositorio.
  - `IncomeRepositoryTest`/`ExpenseRepositoryTest`: las sumas respetan el usuario y los límites
    `[from, to)`, incluidos 23:59:59 y 00:00:00, y devuelven 0 sin filas.
  - `BalanceControllerTest` y `BalanceIntegrationTest` contra PostgreSQL (esquema `pruebas`): sin
    sesión 401, mes inválido 400 en español, aislamiento entre dos usuarios, el acumulado cuenta
    meses y años antiguos y no los posteriores, y la respuesta cumple `contracts/openapi.yaml`.
  - `CurrentDateTimeTest`: zona de la aplicación y truncado a segundos.
- **Web, unitarias (Vitest)**: orden y agrupación (23:59, mismo minuto, desempate con `createdAt`
  vacío y con valor, hoy vacío, mes vacío, movimientos de otro mes), formatos de día, hora y saldo
  (`0`, negativo, grande), lectura de páginas (deduplicación, fallo total).
- **Web, componentes (Testing Library)**: `balance-summary` (alternar, reinicio al ocultarse) y
  `today-control` (botón solo cuando hoy no se ve, foco, movimiento reducido), simulando
  `IntersectionObserver`.
- **Web, E2E (Playwright, backend real)**: un usuario con movimientos en días pasados, hoy y
  futuros: tarjetas ausentes, totales y saldo, día de hoy a la vista, desplazamiento arriba y
  abajo, días vacíos ausentes, "Ir a hoy", abrir un movimiento, modificarlo y ver el cambio al
  volver (S1), mes vacío, acumulado con movimientos de meses y años anteriores, y aislamiento
  entre cuentas. Se actualiza `session.spec.ts`, que hoy asegura que la pantalla principal "solo
  tiene el menú".

## R12. Fechas permitidas (verificado)

La web, el contrato y el backend aceptan fechas futuras y antiguas: `checkDateTimeLocal`
(`web/src/lib/validation/core.ts`) solo exige una fecha real con año ≥ 1; el contrato
(`TransactionDateInput`) solo fija el patrón; y el backend no tiene validaciones de fecha pasada o
presente (`@Past`, `@PastOrPresent` o comparaciones) en ingresos ni gastos. Por tanto los
movimientos de fecha futura dentro del mes (FR-011) y los de meses y años antiguos (para el
acumulado sin tope) se pueden crear con los formularios existentes.

**Resultado de B2 (verificado)**: con 100.000 filas de un solo usuario en `incomes` y otras
100.000 en `expenses` (esquema `pruebas`), la suma de todo lo anterior al 1 de diciembre de 2026
tarda unos 33 ms en ingresos y unos 35 ms en gastos. El plan usa un barrido secuencial, y es lo
correcto: el rango cubre el 99,99 % de las filas del usuario, así que el índice
`idx_incomes_user_date` / `idx_expenses_user_date` no aporta. Está muy por debajo del límite de
1 s, así que no se agrega ningún índice ni se cambia el diseño.

## R13. Riesgos y qué no se hace

- **Filas existentes sin `createdAt`** (B1): quedan en `null`; el orden las trata como las más
  antiguas y la página no se rompe. No se rellenan.
- **Rendimiento de las sumas** (B2): el acumulado recorre todo el historial del usuario. Los
  índices `idx_incomes_user_date` e `idx_expenses_user_date` (`user_id, transaction_date, id`) ya
  existen; se confirma con `EXPLAIN` y se mide con 100.000 filas.
  Si no alcanzara, la salida es un índice o una tabla de saldos mensuales, en una spec propia.
- **Mes con miles de movimientos**: el DOM crece; no se agrega virtualización ni
  `content-visibility` (rompe el desplazamiento a un ancla y añade complejidad) hasta que alguien
  lo mida como problema.
- **Cambio de día con la página abierta**: "hoy" se fija en cada carga; la página no tiene
  temporizadores (spec, Edge Cases).
- **Compatibilidad**: el cambio de contrato solo agrega (una ruta, un esquema y un campo
  anulable), así que la app móvil y los clientes ya generados siguen funcionando.
- **Movimientos de meses posteriores al actual**: no cuentan en el acumulado del mes consultado
  (spec, FR-010b).
