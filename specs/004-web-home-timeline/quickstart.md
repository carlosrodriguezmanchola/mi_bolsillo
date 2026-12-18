# Guía de validación (Fase 1): Página de inicio con la línea de tiempo del mes

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Contratos**: [contracts/api-changes.md](contracts/api-changes.md) y [contracts/routes.md](contracts/routes.md)

Guía para comprobar de punta a punta cada historia contra el backend real. No contiene código de
implementación. Para levantar el backend, generar el cliente y arrancar la web sigue
[../003-web-screens/quickstart.md](../003-web-screens/quickstart.md) (secciones 1 y 2); esta guía
solo agrega lo propio de la página de inicio, el endpoint de saldos y la fecha de registro.

> En esta máquina PowerShell tiene los scripts deshabilitados: `npm` puede fallar por
> `npm.ps1`. Usa Git Bash (`npm …`) o PowerShell con `npm.cmd …`.

## Requisitos

- Backend levantado con **esta feature ya aplicada** (contrato, backend y cliente regenerado) y web
  en `http://localhost:3000` (spec 003, secciones 1 y 2).
- Una cuenta nueva por escenario, con categorías de ingreso y de gasto ya creadas (por ejemplo
  "Salario" de ingreso y "Comida" de gasto). Para el desarrollo y las pruebas se usa la base
  `mi_bolsillo` con el esquema aparte `pruebas`, como indica la 003 y `backend-mi-bolsillo/CLAUDE.md`;
  **no se crea otra base**.
- Para los escenarios de fechas, la hora de referencia es la de **America/Bogota**, no la del
  navegador ni la de tu máquina.

## Cómo preparar los datos

Los movimientos se crean con los formularios `/incomes/new` y `/expenses/new` (la fecha se puede
escribir a mano), con la API (`POST /api/v1/incomes` y `/expenses`) o con las funciones de prueba
de `web/tests/e2e/helpers.ts` (`registrarMovimientos`, `ahoraBogota`, `desplazarMes`).

| Para probar | Crea (hoy = día H del mes actual) |
|---|---|
| Historias 1 y 2 | Ingresos y gastos en los días 2, H−3, **H**, H+2 y H+5 (si H+5 se sale del mes, usa el último día), y **ningún** movimiento en los demás días |
| Un día con tres movimientos | Un ingreso a las 08:00 y dos gastos a las 12:30 y a las 19:45 del mismo día |
| Orden de desempate | Un gasto y un ingreso a la misma hora (por ejemplo 10:00), registrando primero el gasto; y dos gastos a la misma hora |
| Historia 3 (hoy vacío) | Movimientos solo en días distintos de hoy |
| Historia 3 (mes vacío) | Una cuenta sin movimientos |
| Historia 5 (acumulado) | Movimientos en el mes actual, en el mes anterior, hace más de 5 años (por ejemplo, hace 6 años) y uno en un mes **posterior** al actual (**no** debe contarse) |
| Mes con muchos movimientos | Más de 100 movimientos en un mes (el helper `registrarMovimientos` o un guion) para recorrer varias páginas de la API |
| Filas antiguas sin `createdAt` | Antes de aplicar el cambio, crea movimientos en el esquema `pruebas`; después de levantar el backend nuevo deben seguir apareciendo con `createdAt` en `null` |

**Fechas relativas al día de hoy**: las pruebas E2E no pueden fijar días calendario. Deben elegir
sus días relativos a los límites del mes (primer día, último día y hoy): si hoy es 1, 2 o 3 no
existe "H−3"; si hoy es el último día no existen días posteriores. En esos casos se usan los días
que sí existen y se omiten las comprobaciones de los días posteriores, para que las pruebas no
fallen una vez al mes.

## Comprobaciones del backend

**Fecha y hora de registro (FR-023)**

1. Registra un ingreso con `POST /api/v1/incomes`: la respuesta trae `createdAt` con la hora actual
   de Bogotá, sin zona ni milisegundos (por ejemplo `2026-12-11T09:15:42`).
2. Modifica ese ingreso con `PUT` y con `PATCH` → `createdAt` **no cambia**.
3. Envía `createdAt` en un `PATCH` → 400 en español (campo no modificable).
4. Repite 1 a 3 con un gasto.
5. Las filas que existían antes del cambio devuelven `createdAt: null` y no fallan **(spike B1)**.

**Saldos (FR-022)**: `GET /api/v1/balance?month=AAAA-MM` con el token de acceso.

1. Sin `month` devuelve el mes actual de Bogotá, con `month` igual a ese mes.
2. Con ingresos de 3.000.000,00 y gastos de 1.250.500,00 en el mes: `incomeTotal` 3000000.00,
   `expenseTotal` 1250500.00, `monthBalance` 1749500.00.
3. `accumulatedBalance` = ingresos − gastos de **todo** el historial hasta el final del mes
   (incluidos movimientos de hace más de 5 años) y no cuenta los de meses posteriores.
4. Pide un mes pasado: el acumulado llega al final de **ese** mes, no a hoy.
5. Usuario sin movimientos → los cuatro valores en `0.00`.
6. `month=2026-13` o `month=abc` → 400 con el mensaje en español de los historiales.
7. Sin token → 401. Con el token de otro usuario → solo ve sus propias sumas (aislamiento).
8. Los valores tienen siempre dos decimales, sin pérdida (por ejemplo, tres movimientos de
   `0.10`, `0.20` y `0.30` suman `0.60`).

## Escenarios de validación por historia (web)

**Historia 1 — línea de tiempo situada en hoy (SC-001, SC-002, SC-005, SC-006)**

1. Inicia sesión → llegas a `/`. No existe el título "¿Qué quieres hacer?" ni las tarjetas
   Categorías, Ingresos, Gastos y Presupuesto; el menú de arriba sí tiene los enlaces.
2. Arriba ves **Ingresos**, **Gastos** y **Saldo del mes**; los valores coinciden con la
   respuesta de `GET /api/v1/balance` y con la suma de tus movimientos del mes, incluidos los de
   fecha futura.
3. El día de hoy está a la vista **sin que te desplaces**, con el prefijo "Hoy ·" y la fecha
   (por ejemplo "Hoy · Viernes, 11 de diciembre").
4. En el día con tres movimientos: orden 08:00, 12:30, 19:45, mezclando ingresos y gastos; cada
   fila dice **Ingreso** o **Gasto**, la descripción, la categoría, el valor con formato
   (`1.250.500,00`) y la hora en 12 horas (`7:45 p. m.`, FR-025).
5. Con el gasto y el ingreso a la misma hora registrados primero el gasto: el **gasto** (el
   registrado antes, `createdAt` menor) va arriba. Con dos gastos a la misma hora, el registrado
   antes va arriba. Recarga varias veces: el orden no cambia (SC-013).
6. Un movimiento a las 23:59 aparece en su día con esa hora, aunque cambies la zona horaria del
   navegador en las herramientas de desarrollo.
7. Cierra sesión e inicia con otra cuenta → no queda rastro de la anterior, tampoco con "atrás" y
   "adelante" (SC-008).

**Historia 2 — recorrer el mes y volver a hoy (SC-003, SC-007)**

1. Desplázate hacia arriba → ves los días anteriores con movimientos (del más reciente al más
   antiguo según subes). Los días intermedios sin movimientos **no** aparecen.
2. Desplázate hacia abajo → ves los días posteriores (movimientos de fecha futura).
3. Con hoy fuera de pantalla aparece el botón **Ir a hoy**; púlsalo → vuelves a hoy y el foco
   queda en el encabezado de hoy. Con hoy a la vista, el botón no se muestra.
4. Llega al principio y al final: no hay días de otros meses ni forma de cargarlos.
5. Con "reducir movimiento" activado en el sistema, el botón desplaza sin animación.
6. Solo con teclado: Tab llega al resumen, a las filas y al botón **Ir a hoy**.

**Historia 3 — días y meses sin movimientos**

1. Con movimientos en el mes pero ninguno hoy → hoy aparece, con "Hoy no tienes movimientos.",
   entre los días vecinos con movimientos.
2. Con una cuenta sin movimientos → ves "Este mes aún no tienes movimientos.", los tres valores
   en `0,00` y el día de hoy con su aviso.

**Historia 4 — detalle y modificación (SC-004)**

1. Abre un ingreso de la línea de tiempo → `/incomes/{id}`. Abre un gasto → `/expenses/{id}`.
2. Cambia el valor de un movimiento, guarda y vuelve a `/` (con el menú o con "atrás") →
   el movimiento muestra el valor nuevo y el total y el saldo cambiaron; la vista está de nuevo en
   hoy **(spike S1)**.
3. Cambia la fecha de un movimiento a un mes anterior → desaparece de la línea de tiempo y de los
   totales. Registra un movimiento con fecha de hoy → aparece en hoy.

**Historia 5 — saldo del mes y acumulado (SC-012)**

1. El saldo del mes es ingresos menos gastos. Si los gastos superan a los ingresos se ve con
   signo menos.
2. Elige **Acumulado** → el rótulo cambia a **Saldo acumulado** al instante (sin "Calculando…" ni
   llamadas nuevas en la pestaña Red) y el valor coincide con `accumulatedBalance`, incluidos los
   movimientos de hace más de 5 años. El movimiento de un mes posterior **no** se cuenta.
3. Vuelve a **Saldo del mes** → regresa el saldo del mes.
4. Abre un movimiento, modifícalo y vuelve → la página abre en **Saldo del mes** (no conserva la
   elección) y al elegir **Acumulado** el valor es el actualizado.
5. Sin movimientos de meses anteriores el acumulado es igual al saldo del mes.

**Transversales**

- A 360 px de ancho no hay desplazamiento horizontal y la barra fija arriba no tapa el encabezado
  de hoy (spike S2).
- Sin sesión, `/` lleva a `/login`.
- Con el backend detenido, `/` muestra la pantalla de error con **Reintentar** y no muestra
  totales, saldos ni días parciales (FR-019). Si falla solo la consulta de saldos, también.

## Verificaciones tempranas (hacer antes de seguir construyendo)

| # | Cómo se hace | Qué se anota |
|---|---|---|
| B1 | En el esquema `pruebas` con tablas de `incomes` y `expenses` ya pobladas, levantar el backend con el cambio (`ddl-auto=update`) | Si la columna `created_at` se agrega nullable y las filas viejas quedan en `null`; si falla, el `ALTER TABLE` que se aplicó a mano |
| B2 | Con unas 100.000 filas en el esquema `pruebas`, ejecutar el `EXPLAIN` de las sumas acumuladas de ingresos y de gastos | Si usan los índices por usuario y fecha que ya existen (`idx_incomes_user_date`, `idx_expenses_user_date`) y el tiempo de la consulta |
| S1 | Con la web en `npm run dev` y luego en `npm run build && npm run start`: abrir un detalle, modificar, volver con el menú y con "atrás"; cerrar sesión, iniciar con otra cuenta y usar "atrás" | Si los datos son los nuevos, si el efecto vuelve a situar la vista en hoy y si no queda nada de la cuenta anterior |
| S2 | Abrir `/` a 360 px, 768 px y 1280 px con 100+ movimientos | Si hay parpadeo visible antes de situar hoy y si la barra fija tapa el encabezado |

## Pruebas automáticas

**Backend** (con las variables de `backend-mi-bolsillo/CLAUDE.md`; las pruebas de base de datos usan
`TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`, nunca el esquema de desarrollo):

```bash
cd backend-mi-bolsillo
./mvnw test
```

**Cliente generado** (después de editar el contrato):

```bash
cd packages/api-client
npm run generate
npm run check
```

**Web**:

```bash
cd web
npm run lint          # ESLint
npm run typecheck     # tsc --noEmit
npm test              # Vitest: unitarias (orden, agrupación, formatos, lecturas) y de componentes
npm run build         # next build: valida Cache Components con la página dinámica
```

**Extremo a extremo (Playwright)**, con el backend levantado (esquema `pruebas`) y la web en
`localhost:3000`:

```bash
cd web
npm run e2e -- home-timeline.spec.ts home-balance.spec.ts session.spec.ts layout.spec.ts
```

Cada ejecución crea su usuario con un email único. No ejecutes `./mvnw test` mientras corre el
E2E con el esquema `pruebas` (borraría sus tablas); ver la 003.

## Cómo medir SC-009

| Criterio | Cómo se mide | Umbral |
|---|---|---|
| SC-009 | Mes con 500 movimientos (ingresos y gastos juntos): desde que se pide `/` hasta que se ven los totales y el día de hoy (pestaña Red del navegador, conexión doméstica) | menos de 3 s |
| Informativo | Tiempo de `GET /api/v1/balance` con 100.000 movimientos del usuario | menos de 1 s |
