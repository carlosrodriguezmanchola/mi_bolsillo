---

description: "Lista de tareas de 004-web-home-timeline: página de inicio con la línea de tiempo del mes (contrato, backend y web)"
---

# Tasks: Página de inicio con la línea de tiempo del mes

**Input**: documentos de diseño en `/specs/004-web-home-timeline/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/api-changes.md](contracts/api-changes.md), [contracts/routes.md](contracts/routes.md), [quickstart.md](quickstart.md) y el contrato [`contracts/openapi.yaml`](../../contracts/openapi.yaml) (fuente única de rutas y datos de la API; **esta spec lo amplía**, solo con cambios aditivos).

**Alcance (revisión 2026-12-11)**: contrato → backend (`backend-mi-bolsillo/`) → cliente generado → web (`web/`), en ese orden (constitución, principio II). El backend calcula los totales y los saldos y devuelve la fecha y hora de registro; la web solo los muestra.

**Pruebas**: incluidas (constitución, principio V). En cada capa se escriben primero y deben fallar antes de implementar. Los Server Components no se prueban con Vitest: sus escenarios van en Playwright. Las sumas de dinero, los límites de mes y el orden de desempate, lo de mayor riesgo, tienen pruebas con casos límite.

**Skills y documentación obligatorias para `/speckit-implement`**:

- **Backend**: invocar la skill `java-springboot` **antes de crear o modificar cualquier archivo `.java`** (también las pruebas), como exige `backend-mi-bolsillo/CLAUDE.md`. No leer ni imprimir `backend-mi-bolsillo/.env` (tiene secretos). Si Maven no encuentra Java, `JAVA_HOME` apunta a `~/.jdks/temurin-25.0.5.1`.
- **Web**: invocar la skill `vercel-react-best-practices` antes de escribir componentes, carga de datos o rendimiento, y leer la guía local de Next.js 16 en `web/node_modules/next/dist/docs/` antes de usar una API de Next (`web/AGENTS.md`: "This is NOT the Next.js you know"). Las que importan aquí: `revalidatePath`, Cache Components y `guides/preserving-ui-state.md` (Activity), `useLayoutEffect`, `<Suspense>`.
- **Base de datos de pruebas**: las pruebas con base de datos del backend usan `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`; **nunca** se apunta `create-drop` al esquema de desarrollo (`public`) ni se crea otra base de datos.

## Formato: `[ID] [P?] [Story] Descripción`

- **[P]**: se puede ejecutar en paralelo (archivos distintos, sin dependencias pendientes).
- **[Story]**: historia de la spec (US1 a US5). Las fases de Setup, Foundational (contrato, backend y lógica base de la web) y Polish no llevan historia.

## Rutas y convenciones (aplican a todas las tareas)

- Rutas relativas a la raíz del monorepo. `web/` = aplicación web (`web/src/`, `web/tests/`); `backend-mi-bolsillo/` = backend (`src/main/java/com/mibolsillo/backend/` y `src/test/java/com/mibolsillo/backend/`). Comandos de npm desde Git Bash, o `npm.cmd` en PowerShell (los scripts `.ps1` están bloqueados).
- Código, rutas, archivos, clases y campos en **inglés**; comentarios, JSDoc/Javadoc, mensajes de commit y **todos los textos visibles y los mensajes de error en español** (principio VI). Commits con Conventional Commits en español, alcance `contracts`, `backend`, `web` o `docs`.
- **Backend por capas** (`controller → service → persistence → model`): SQL/JPQL solo en `persistence/`; un módulo usa a otro **solo por su `service`**; controladores sin lógica de negocio y solo con DTOs; dinero `BigDecimal` con escala 2; toda consulta de datos del usuario filtra por su id (el del token, nunca de un parámetro).
- Tipos de la API en la web solo con `import type { components } from "@api-client/schema"`; **no se redeclara** ninguna entidad de la API. Las rutas (`/api/v1/...`) son literales en el código; la dirección base solo sale de `API_BASE_URL`.
- Módulos de la web que tocan sesión o API llevan `import "server-only"`. Ningún token ni respuesta completa de la API llega a un componente de cliente ni a `console.*`. Sin variables de módulo con datos de la petición (`server-no-shared-module-state`). Sin archivos `index.ts` que re-exporten. Íconos de Font Awesome solo por archivo.
- `transactionDate` y `createdAt` son texto de punta a punta en la web: **nunca** `new Date(...)` sobre un valor de la API. Se ordena por el texto, el día es `slice(0, 10)` y la hora `slice(11, 16)`.
- **La web no suma ni resta dinero**: los totales y los saldos los entrega `GET /api/v1/balance`; la web solo les da formato.
- "Hoy" y el mes salen de **un solo** `getNowInBogota()` por petición y el mes se pide a la API con `month=` explícito. Nunca el reloj del navegador.
- Orden de dos movimientos (de menor a mayor, FR-024): `transactionDate` (texto), luego `createdAt` (texto; vacío o `null` antes que cualquier valor), luego tipo (**ingreso antes que gasto**) y luego `id` menor.
- Los mensajes de la API (`detail`) se muestran sin traducir; los textos propios son en español.
- Estilos: Tailwind 4, móvil primero (360 px); contraste WCAG 2.2 AA; área táctil mínima `min-h-11`; la diferencia entre ingreso y gasto nunca depende solo del color.
- Los E2E eligen sus días **relativos a los límites del mes** (primer día, último día y hoy): sin "H−3" si hoy es 1, 2 o 3; sin comprobar días posteriores si hoy es el último día (quickstart, "Fechas relativas al día de hoy"). Dos movimientos que deban desempatarse por `createdAt` se registran con **al menos 1,1 s de diferencia** (la fecha de registro tiene precisión de segundos).

---

## Phase 1: Setup

**Propósito**: rama y línea base limpia.

- [X] T001 Crear la rama `feat/004-web-home-timeline` a partir de `dev` (`git switch dev && git switch -c feat/004-web-home-timeline`), como pide la constitución; el nombre ya figura en `specs/004-web-home-timeline/plan.md`. Los archivos de `specs/004-web-home-timeline/` pasan a la rama.
- [X] T002 Comprobar la línea base antes de cambiar nada: en `web/` `npm run lint`, `npm run typecheck` y `npm test`; en `packages/api-client/` `npm run check`; en `backend-mi-bolsillo/` `./mvnw test` con `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`. Todo debe pasar. Si algo falla, anotarlo en `specs/004-web-home-timeline/verification.md` (sección "Línea base"; se crea aquí si no existe y se completa en T065) y no seguir hasta entenderlo.

**Checkpoint**: rama creada y línea base en verde.

---

## Phase 2: Foundational (bloquea todas las historias)

**Propósito**: el contrato, el backend y la lógica base de la web que usan todas las historias. Pruebas primero en cada capa. Orden: contrato → backend → cliente generado → web.

### Contrato y cliente generado

- [X] T003 Editar `contracts/openapi.yaml` según `specs/004-web-home-timeline/contracts/api-changes.md`: subir `info.version` de `1.1.0` a `1.2.0` y nombrar la spec `004-web-home-timeline` en la descripción; añadir la etiqueta `Balance`; añadir la ruta `GET /api/v1/balance` (`operationId: getBalance`, parámetro `$ref: '#/components/parameters/Month'`, respuestas `200` con `BalanceResponse`, `400` con `ValidationError` y `401` con `Unauthorized`); añadir el esquema `BalanceResponse` (`required: [month, incomeTotal, expenseTotal, monthBalance, accumulatedBalance]`; `month` con `$ref` a `Month`; `incomeTotal` y `expenseTotal` `type: number` con `minimum: 0`; `monthBalance` y `accumulatedBalance` `type: number` sin mínimo); y añadir a `IncomeResponse` y `ExpenseResponse` el campo `createdAt` (`oneOf` de `TransactionDate` y `type: 'null'`) **sin** agregarlo a `required` y **sin** agregarlo a ningún `Request` ni `Patch`. Solo cambios aditivos.
- [X] T004 Regenerar el cliente: en `packages/api-client/` ejecutar `npm run generate` y `npm run check`. Comprobar que `src/schema.d.ts` contiene `getBalance`, `BalanceResponse` y `createdAt: string | null` en ambas respuestas, y que `git diff` solo toca `contracts/openapi.yaml` y `packages/api-client/src/schema.d.ts`. No editar `schema.d.ts` a mano.

### Backend: pruebas (escribir primero; deben fallar)

> Invocar la skill `java-springboot` antes de crear o modificar cualquiera de estas pruebas o de las clases de T015 a T020.

- [X] T005 [P] Crear `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/shared/service/CurrentDateTimeTest.java`: con un `Clock` fijo en UTC (por ejemplo `2026-12-11T14:15:42.987654321Z`) y la zona `America/Bogota`, `now()` devuelve `2026-12-11T09:15:42` (zona de la aplicación, **sin fracciones de segundo**, truncado y no redondeado); con otra zona (`Asia/Tokyo`) cambia la hora local; cruza el día correctamente (`2026-12-12T03:00:00Z` en Bogotá es `2026-12-11T22:00:00`). Mismo estilo que `CurrentMonthTest`.
- [X] T006 [P] Ampliar `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/income/persistence/IncomeRepositoryTest.java` con `sumAmountInRange(userId, from, to)` y `sumAmountBefore(userId, to)`: suman solo los ingresos del usuario indicado (los de otro usuario no cuentan); el rango es `[from, to)`: un ingreso a `from` entra y uno exactamente a `to` no; 23:59:59 del último día entra y 00:00:00 del día siguiente no; sin ingresos devuelven `0` (no `null`); `sumAmountBefore` incluye movimientos de años anteriores y excluye los de `to` en adelante.
- [X] T007 [P] Ampliar `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/expense/persistence/ExpenseRepositoryTest.java` con las mismas pruebas de T006 sobre gastos (`sumAmountInRange` y `sumAmountBefore`, **sin** categoría; ya existe `sumAmount` con categoría y no debe cambiar su comportamiento).
- [X] T008 [P] Ampliar `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/income/service/IncomeServiceTest.java`: al crear, el ingreso guarda `createdAt` con el valor de `CurrentDateTime` (simulado) y la respuesta lo incluye; `replace` y `patch` **no** cambian `createdAt`; un ingreso sin `createdAt` (fila antigua) responde `createdAt` en `null` sin fallar; `sumInRange` y `sumBefore` delegan en el repositorio con el id del usuario y devuelven el valor con **escala 2** (`new BigDecimal("1500")` → `1500.00`).
- [X] T009 [P] Ampliar `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/expense/service/ExpenseServiceTest.java` con las mismas pruebas de T008 sobre gastos (incluida la respuesta `withBudget`, que debe conservar `createdAt`).
- [X] T010 [P] Crear `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/balance/service/BalanceServiceTest.java` (`IncomeService`, `ExpenseService` y `CurrentMonth` simulados): con ingresos del mes `3000000.00`, gastos del mes `1250500.00`, ingresos anteriores `500000.00` y gastos anteriores `200000.00` → `incomeTotal` `3000000.00`, `expenseTotal` `1250500.00`, `monthBalance` `1749500.00` y `accumulatedBalance` `2049500.00` (= anteriores `300000.00` + `monthBalance`); saldo del mes negativo; acumulado negativo; todo en cero → cuatro `0.00`; `month` se devuelve como `AAAA-MM`; sin `month` usa el mes de `CurrentMonth`; pide las sumas del mes con `[inicio del mes, inicio del mes siguiente)` y las anteriores con `< inicio del mes`; todos los valores con escala 2.
- [X] T011 [P] Crear `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/balance/controller/BalanceControllerTest.java` (mismo estilo que `IncomeControllerTest`): `GET /api/v1/balance` sin token → `401`; `month=2026-13`, `month=abc` y `month=0000-01` → `400` con el mensaje en español `El mes debe tener el formato AAAA-MM`; con token válido y sin `month` → `200` y se llama al servicio con `month = null` y el id del usuario **del token**; con `month=2026-12` → `200` y el cuerpo trae `month`, `incomeTotal`, `expenseTotal`, `monthBalance` y `accumulatedBalance`; un parámetro `userId` en la URL se ignora.
- [X] T012 Crear `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/balance/BalanceIntegrationTest.java` contra PostgreSQL (esquema `pruebas`, mismo estilo que `IncomeIntegrationTest`, con `ApiClient` y `DatabaseCleaner`): dos usuarios con movimientos en el mes, en meses y años anteriores (incluido uno de hace más de 5 años) y en un mes posterior → el acumulado de cada uno cuenta solo lo propio, incluye los antiguos y **no** cuenta el posterior; un mes pasado calcula hasta el final de **ese** mes; un movimiento a 23:59:59 del último día entra en el mes y uno a 00:00:00 del primer día del mes siguiente no; sin movimientos → cuatro `0.00`; `0.10 + 0.20 + 0.30` suma exactamente `0.60`; sin sesión `401`; mes inválido `400` en español; y la forma de la respuesta cumple `contracts/openapi.yaml` (`BalanceResponse`).
- [X] T013 [P] Ampliar `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/income/IncomeIntegrationTest.java`: `POST` devuelve `createdAt` con formato `AAAA-MM-DDTHH:mm:ss` y la hora actual de la zona de la aplicación; `PUT` y `PATCH` no lo cambian; `PATCH` con `createdAt` en el cuerpo → `400` en español (campo no modificable); el historial (`GET /api/v1/incomes`) incluye `createdAt` en cada elemento; un ingreso insertado sin `createdAt` se devuelve con `createdAt: null`.
- [X] T014 [P] Ampliar `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/expense/ExpenseIntegrationTest.java` con las mismas comprobaciones de T013 sobre gastos.

### Backend: implementación

- [X] T015 Crear `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/shared/service/CurrentDateTime.java` (`@Component`): `LocalDateTime now()` = `LocalDateTime.now(clock.withZone(timeProperties.timeZone())).truncatedTo(ChronoUnit.SECONDS)`, con el `Clock` y la `TimeProperties` ya existentes (como `CurrentMonth`). Javadoc en español: por qué se trunca y no se redondea (un movimiento no debe cambiar de segundo ni de día por redondeo).
- [X] T016 [P] Backend, módulo `income`: en `income/model/Income.java` añadir el campo `createdAt` (`@Column(name = "created_at", nullable = true, updatable = false, secondPrecision = 0)`; tipo `TIMESTAMP(0)`; **nullable**: las filas existentes quedan en `null`, no se rellenan), su getter y un **constructor adicional** que recibe `LocalDateTime createdAt` como último parámetro y lo guarda truncado a segundos; el constructor actual de 7 parámetros **se conserva** (deja `createdAt` en `null`, lo usan las pruebas y las filas antiguas) y `update(...)` **no** toca `createdAt`. En `income/dto/IncomeResponse.java` añadir `createdAt` con el mismo `@JsonFormat` que `transactionDate` (`yyyy-MM-dd'T'HH:mm:ss`), `null` si no hay valor, y poblarlo en `from(...)`. No añadirlo a `IncomeRequest`.
- [X] T017 [P] Backend, módulo `expense`: lo mismo que T016 en `expense/model/Expense.java` y `expense/dto/ExpenseResponse.java`; además `withBudget(...)` conserva `createdAt`. No añadirlo a `ExpenseRequest`.
- [X] T018 Backend, `income`: en `income/persistence/IncomeRepository.java` añadir `sumAmountInRange(userId, from, to)` y `sumAmountBefore(userId, to)` (JPQL, `coalesce(sum(i.amount), 0)`, `i.user.id = :userId`, rango `[from, to)` y `< to`); en `income/service/IncomeService.java` inyectar `CurrentDateTime`, usar el constructor con `createdAt` en `create(...)` y añadir `BigDecimal sumInRange(Long userId, LocalDateTime from, LocalDateTime to)` y `BigDecimal sumBefore(Long userId, LocalDateTime to)` (`@Transactional(readOnly = true)`, resultado con `setScale(2)`). Depende de T015 y T016.
- [X] T019 [P] Backend, `expense`: lo mismo que T018 en `expense/persistence/ExpenseRepository.java` (nombres `sumAmountInRange` y `sumAmountBefore`, **sin categoría**, sin tocar el `sumAmount` existente) y `expense/service/ExpenseService.java`. Depende de T015 y T017.
- [X] T020 Backend, módulo nuevo `balance`: `balance/dto/BalanceResponse.java` (`record` con `String month`, `BigDecimal incomeTotal`, `BigDecimal expenseTotal`, `BigDecimal monthBalance`, `BigDecimal accumulatedBalance`); `balance/service/BalanceService.java` (`@Service`, `@Transactional(readOnly = true)`, `BalanceResponse balance(Long userId, String month)`: `YearMonth` de `CurrentMonth`, `MonthRange.of(...)`, cuatro sumas **solo a través de `IncomeService` y `ExpenseService`**, `monthBalance = incomeTotal − expenseTotal`, `accumulatedBalance = (ingresos anteriores − gastos anteriores) + monthBalance`, todo con escala 2); y `balance/controller/BalanceController.java` (`@RestController`, `@RequestMapping("/api/v1/balance")`, `@GetMapping` con `@AuthenticationPrincipal Jwt jwt` y `@RequestParam(required = false) @Pattern(regexp = MonthRange.PATTERN, message = "El mes debe tener el formato AAAA-MM") String month`; id con `CurrentUser.id(jwt)`; sin lógica de negocio). Sin entidades ni SQL en este módulo. Javadoc en español.
- [X] T021 Verificar **B1** (plan): con el esquema `pruebas` ya poblado con `incomes` y `expenses` creados **antes** del cambio, levantar el backend nuevo con `ddl-auto=update` y comprobar que la columna `created_at` se agrega nullable y las filas viejas quedan en `null`, sin fallar; anotar el resultado en `specs/004-web-home-timeline/research.md` (R5). Si falla, documentar el `ALTER TABLE incomes ADD COLUMN created_at TIMESTAMP(0)` y el equivalente de `expenses` en `quickstart.md`; no agregar herramientas de migración.
- [X] T022 Verificar **B2** (plan): los índices `idx_incomes_user_date` y `idx_expenses_user_date` ya existen (`user_id, transaction_date, id`). Con unas 100.000 filas de un usuario en el esquema `pruebas`, ejecutar el `EXPLAIN` de `sumAmountBefore` en ingresos y en gastos y anotar en `research.md` (R13) si usan el índice y el tiempo de `GET /api/v1/balance`; si pasa de 1 s, proponer un índice o una spec de saldos mensuales (fuera de alcance) y no cambiar el diseño aquí.
- [X] T023 En `backend-mi-bolsillo/` ejecutar `./mvnw test` (con `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`) y que pasen **todas** las pruebas, incluidas las anteriores a esta spec (compatibilidad). Con el backend levantado, comprobar a mano `GET /api/v1/balance` con un token (quickstart, "Comprobaciones del backend"). *(La prueba de integración `BalanceIntegrationTest` ya cubre el endpoint de punta a punta; la comprobación manual contra la base de desarrollo queda para T065.)*

**Checkpoint (backend)**: `GET /api/v1/balance` y `createdAt` funcionan y están probados; el cliente generado ya los trae.

### Web: pruebas (escribir primero; deben fallar)

- [X] T024 [P] Crear `web/tests/unit/day-format.test.ts`: `formatDayLabel("2026-12-11")` → `"Viernes, 11 de diciembre"` (primera letra en mayúscula, sin desfase de zona horaria aunque `process.env.TZ` sea otra: probar con `America/Los_Angeles` y `Asia/Tokyo`), con `isToday` → `"Hoy · Viernes, 11 de diciembre"`; `formatTime("2026-12-02T23:59:59")` → `"23:59"` y `formatTime("2026-12-02T00:00:00")` → `"00:00"`.
- [X] T025 [P] Crear `web/tests/unit/balance-format.test.ts`: `formatBalance(0)` → `"0,00"` y nunca `"-0,00"` (también con `-0`); `formatBalance(-1250.5)` → `"-1.250,50"`; `formatBalance(1749500)` → `"1.749.500,00"`; `formatBalance(9999999999.99)` → `"9.999.999.999,99"`.
- [X] T026 [P] Crear `web/tests/unit/build-timeline.test.ts` con `buildTimeline(incomes, expenses, { month, today })`: (a) agrupa por `slice(0, 10)` y ordena los días de menor a mayor; (b) dentro del día ordena por `transactionDate`; (c) mismo `transactionDate`: desempata por `createdAt` ascendente (un gasto con `createdAt` menor va **antes** que un ingreso con `createdAt` mayor); (d) mismo `transactionDate` y mismo `createdAt`: ingreso antes que gasto; (e) mismo tipo y mismo `createdAt`: `id` menor primero; (f) `createdAt` `null` cuenta como el más antiguo y no rompe el orden; (g) 23:59:59 y 00:00:00 quedan en su día; (h) hoy sin movimientos aparece igual, entre sus vecinos y con `movements: []`; (i) los demás días sin movimientos no existen; (j) mes sin movimientos → solo el día de hoy y `isEmpty: true`; (k) un movimiento cuyo día no empieza con el mes pedido se descarta; (l) un movimiento con fecha futura del mes cae en un día posterior a hoy y uno de hoy con hora posterior cae en hoy; (m) `isToday` solo en el día de hoy; (n) el resultado es el mismo con la entrada en cualquier orden. La función **no suma dinero**.
- [X] T027 [P] Crear `web/tests/unit/movements-read.test.ts` (API simulada con `vi.mock("@/lib/api/client")`, como `subcategories-route.test.ts`): `readAllMovements(month)` pide la página `0` de ingresos y de gastos con `size: 100` y `month` explícito; lee `totalPages` y pide las restantes **después**, en paralelo; deduplica por `kind` + `id`; si cualquier página falla devuelve `{ ok: false, problem }` sin datos parciales; un mes con `totalElements: 0` no pide más páginas; el resultado fallido pasado por `unwrap` de `web/src/lib/api/reads.ts` lanza un error con el `detail` del problema (así la página muestra `error.tsx` con "Reintentar" y nunca datos parciales; las llamadas servidor→backend no se pueden interceptar desde Playwright, por eso se prueba aquí). Y `getBalance(month)`: llama a `GET /api/v1/balance` con `month` y devuelve los cinco campos; una falla devuelve `{ ok: false, problem }` y `unwrap` lanza.

### Web: implementación

- [X] T028 [P] Crear `web/src/lib/format/day.ts` con `formatDayLabel(day: string, isToday = false)`: `Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })` sobre `Date.UTC(año, mes − 1, día)` armado desde el texto `AAAA-MM-DD`, primera letra en mayúscula, prefijo `"Hoy · "` si `isToday`. Y añadir `formatTime(value)` a `web/src/lib/format/datetime.ts` (corta `HH:mm` con la misma expresión `DATE_TIME` ya existente; si no coincide devuelve el valor).
- [X] T029 [P] Crear `web/src/lib/format/balance.ts` con `formatBalance(value: number)`: `formatMoney(value === 0 ? 0 : value)` de `web/src/lib/format/money.ts` (evita `-0,00`; un valor negativo conserva el signo menos). Comprobar que `formatMoney` ya formatea negativos con `es-CO`; si no, ajustarlo sin cambiar el formato de los valores positivos. Comentario en español: la web **no** suma ni resta dinero, solo da formato (research R3).
- [X] T030 [P] Crear `web/src/lib/timeline/build-timeline.ts` (sin `server-only`): tipos `Movement` y `TimelineDay` según `data-model.md` (campos `kind`, `id`, `description`, `categoryId`, `categoryName`, `amount`, `transactionDate`, `createdAt`, `day`, `time`, `href`) y `buildTimeline(incomes, expenses, { month, today })` → `{ days: TimelineDay[], isEmpty: boolean }`. Tipos de entrada con `components["schemas"]["IncomeResponse"]` y `["ExpenseResponse"]`. `href` = `/incomes/{id}` o `/expenses/{id}`. Orden total de FR-024 (convenciones de arriba). Sin suma de dinero.
- [X] T031 Crear `web/src/lib/api/movements.ts` (con `import "server-only"`): `readAllMovements(month)` → `ReadResult<{ incomes: IncomeResponse[]; expenses: ExpenseResponse[] }>`. Usa `apiCall` de `web/src/lib/api/client.ts` con `client.GET("/api/v1/incomes", { params: { query: { month, page, size: 100 } } })` (y gastos igual). Página `0` de ambos tipos en paralelo; después las restantes de cada tipo en paralelo; deduplica por `id`; cualquier falla → el primer `problem`, sin datos parciales. **No modificar** `getIncomes`/`getExpenses` de `web/src/lib/api/reads.ts` (el historial usa 20 por página).
- [X] T032 Añadir `getBalance(month: string)` a `web/src/lib/api/reads.ts`, con el mismo patrón que las demás lecturas: `client.GET("/api/v1/balance", { params: { query: { month } } })` y el tipo `components["schemas"]["BalanceResponse"]`.

**Checkpoint**: `./mvnw test` pasa en el backend; en `web/`, `npm test` pasa con las pruebas de T024 a T027 en verde y `npm run typecheck` pasa.

---

## Phase 3: User Story 1 - Ver el mes en una línea de tiempo situada en hoy (Priority: P1) 🎯 MVP

**Goal**: la página de inicio muestra los totales y el saldo del mes y una línea de tiempo por día, con la vista situada en hoy; sin tarjetas.

**Independent Test**: con una cuenta con ingresos y gastos en varios días del mes, iniciar sesión y comprobar que no hay tarjetas, que aparecen los totales y el saldo del mes (los de `GET /api/v1/balance`), que los movimientos están agrupados por día y ordenados por hora con tipo, descripción, categoría, valor y hora, y que hoy queda a la vista sin desplazarse (spec, Historia 1; quickstart, Historia 1).

### Tests (escribir primero; deben fallar)

- [X] T033 [P] [US1] Añadir a `web/tests/e2e/helpers.ts` funciones para elegir días relativos al mes: `diasDelMes(ahora)` que devuelva `{ hoy, primero, ultimo, anterior? , posterior? }` (días con formato `AAAA-MM-DD`; `anterior` ausente si hoy es el primer día, `posterior` ausente si hoy es el último) y `fechaHora(dia, hora)` → `AAAA-MM-DDTHH:mm`. Documentar en español el porqué (pruebas que no fallan una vez al mes).
- [ ] T034 [US1] Crear `web/tests/e2e/home-timeline.spec.ts` (usa `crearSesion`, `crearCategoria` y `registrarMovimientos` de `web/tests/e2e/helpers.ts`) con los escenarios de la Historia 1: sin título "¿Qué quieres hacer?" ni tarjetas y con el menú; totales de ingresos y gastos y saldo del mes con valores comprobados a mano (incluido un movimiento de fecha futura del mes cuando existe); hoy a la vista sin desplazarse (el encabezado `Hoy ·` dentro del viewport); un día con tres movimientos (08:00 ingreso, 12:30 y 19:45 gastos) en ese orden con etiqueta **Ingreso**/**Gasto**, descripción, categoría, valor `1.250.500,00` y hora `HH:mm`; un movimiento a las 23:59 con esa hora aun con `timezoneId: "Asia/Tokyo"` en el contexto del navegador; **desempate por registro** (FR-024): un gasto y un ingreso a las 10:00 registrando primero el gasto y esperando más de 1 s antes del ingreso → primero el **gasto**; registrados en el orden contrario → primero el ingreso; dos gastos a las 10:00 → primero el registrado antes; el orden no cambia al recargar; aislamiento (FR-016, SC-008): otra cuenta no ve nada de la primera, **con navegación dentro de la aplicación** y no solo con `page.goto`: la cuenta A registra un movimiento con una descripción única, pulsa **Cerrar sesión**, inicia con la cuenta B desde el formulario y usa "atrás" y "adelante" del navegador; en ningún momento el DOM de la página (`page.content()`, que incluye lo oculto por Activity) contiene la descripción ni los importes de A (el caso de `session.spec.ts` solo usa `goto` y la home vieja no tenía datos).

### Implementation

- [X] T035 [P] [US1] Crear `web/src/components/home/movement-row.tsx` (servidor): un solo `<Link>` (`next/link`) con `min-h-14`, a `movement.href`; etiqueta de texto **Ingreso** o **Gasto** (clases `text-success`/`text-danger` y `bg-success-surface`/`bg-danger-surface`), descripción con `break-words`, categoría con `CategoryIcon` de `web/src/components/ui/category-icon.tsx` (ícono desde un mapa `icons: Record<number, string>`, vacío si no cargó), valor con `formatMoney(amount)` sin signo y `time`. Móvil primero: columna a 360 px y fila desde `sm:`.
- [X] T036 [P] [US1] Crear `web/src/components/home/timeline.tsx` (servidor): recibe `days: TimelineDay[]` e `icons`; una `<section>` por día con `aria-labelledby`, `<h2>` con `formatDayLabel(day, isToday)` y `<ul>` de `MovementRow`. La sección de hoy lleva `id="today"` y todas las secciones `scroll-mt-40` (margen bajo la barra fija). El `<h2>` de hoy lleva `id="today-heading"`.
- [X] T037 [P] [US1] Crear `web/src/components/home/balance-summary.tsx` con `"use client"` (se amplía en US5): barra `sticky top-0 z-10 border-b border-border bg-background` con **Ingresos**, **Gastos** y **Saldo del mes**; recibe por props `month`, `incomeTotal`, `expenseTotal`, `monthBalance` y `accumulatedBalance` (todos números ya calculados por el backend) y los muestra con `formatBalance`; saldo negativo con signo menos. En esta historia solo muestra el saldo del mes. Se ve bien a 360 px (valores en una cuadrícula que pasa a varias filas, sin desplazamiento horizontal). **No suma ni resta.**
- [X] T038 [P] [US1] Crear `web/src/components/home/today-control.tsx` con `"use client"`: recibe `targetId = "today"`; un efecto (`useEffect`) desplaza ese elemento a la vista con `scrollIntoView({ block: "start" })` **instantáneo** al montarse y cada vez que la página se vuelve a mostrar (Activity; ver `guides/preserving-ui-state.md`); sin botón todavía (es US2). No usa `Date` ni el reloj.
- [X] T039 [US1] Reescribir `web/src/app/(private)/page.tsx` (async, servidor): `const now = await getNowInBogota()`; `Promise.all([readAllMovements(now.month), getBalance(now.month), getCategories(null)])`; `unwrap` de los dos primeros (un fallo en cualquiera → `error.tsx`, sin datos parciales) y mapa de íconos (si las categorías fallan, `{}`); `today = now.dateTime.slice(0, 10)`; `buildTimeline`; `<h1>` `Movimientos de {mes de año}` con `formatMonthLabel(now.month)`; `BalanceSummary` (con los cinco valores de `getBalance`), `Timeline` y `TodayControl`. `metadata = { title: "Inicio" }`. Eliminar las tarjetas y el título "¿Qué quieres hacer?" y **reemplazar el comentario que cita la decisión vieja** por una referencia a la spec 004.
- [ ] T040 [US1] Actualizar `web/tests/e2e/session.spec.ts`: la prueba "con sesión, login y registro llevan a la pantalla principal, que solo tiene el menú" cambia su título (ya no "solo tiene el menú") y sigue comprobando el menú y las redirecciones; añadir que no aparece "¿Qué quieres hacer?" y que `/` sin sesión lleva a `/login` (FR-015).
- [ ] T041 [US1] Verificar **S2** (plan): `npm run build && npm run start` y abrir `/` a 360, 768 y 1280 px con 100+ movimientos; anotar en `specs/004-web-home-timeline/research.md` (R6) si hay parpadeo visible antes de situar hoy y si la barra fija tapa el encabezado de hoy. Si el parpadeo molesta, aplicar la alternativa del plan (ocultar la lista con `visibility` hasta que el efecto la ubique, con respaldo sin JavaScript); si la barra tapa el encabezado, ajustar `scroll-mt-*` en `timeline.tsx`. Con el backend detenido, comprobar a mano que `/` muestra la pantalla de error con "Reintentar" y ningún dato parcial, y que mientras carga se ve el esqueleto del layout (FR-019). Ejecutar `npm run e2e -- home-timeline.spec.ts session.spec.ts` y que pasen. **Si falla el caso de aislamiento de T034** (el DOM de la cuenta anterior sobrevive al cerrar sesión), aplicar la mitigación: que `logoutAction` termine con una navegación completa del documento (por ejemplo, el botón "Cerrar sesión" del menú hace una recarga completa a `/login` después de la acción) o usar `useRouter().bfcacheId` como `key`; dejarla comentada en español en el código y anotarla en `research.md` R7.

**Checkpoint**: Historia 1 completa y probada; MVP entregable.

---

## Phase 4: User Story 2 - Recorrer los días del mes y volver a hoy (Priority: P2)

**Goal**: desplazarse hacia arriba y hacia abajo por los días con movimientos (sin días vacíos ni de otros meses) y volver a hoy con un botón.

**Independent Test**: con un mes con movimientos en los días 3, 10, hoy, 25 y 28 y ninguno en los demás, comprobar que se llega a los días 10 y 3 hacia arriba, al 25 y al 28 hacia abajo, sin días intermedios vacíos, y que **Ir a hoy** regresa a hoy (spec, Historia 2).

### Tests (escribir primero; deben fallar)

- [X] T042 [P] [US2] Crear `web/tests/component/today-control.test.tsx` (`// @vitest-environment jsdom`; `IntersectionObserver` y `scrollIntoView` simulados): el botón **Ir a hoy** no se muestra mientras la sección `#today` se ve y aparece cuando deja de verse; al pulsarlo llama a `scrollIntoView` de hoy y mueve el foco a `#today-heading` con `preventScroll`; con `prefers-reduced-motion: reduce` el desplazamiento del botón es `behavior: "auto"` y sin esa preferencia es `"smooth"`; el desplazamiento inicial es siempre instantáneo; es un `<button type="button">` con nombre accesible "Ir a hoy" y `min-h-11`.
- [ ] T043 [US2] Ampliar `web/tests/e2e/home-timeline.spec.ts` con la Historia 2: desplazarse hacia arriba muestra los días anteriores con movimientos y no los intermedios vacíos; hacia abajo, los posteriores (omitir si hoy es el último día); **Ir a hoy** aparece con hoy fuera de pantalla y no con hoy a la vista; al pulsarlo hoy queda visible y el foco está en su encabezado; no hay días de otro mes (el movimiento del mes anterior no aparece); Tab llega al botón.

### Implementation

- [X] T044 [US2] Ampliar `web/src/components/home/today-control.tsx`: `IntersectionObserver` sobre el elemento `#today` con `rootMargin` superior igual a la altura de la barra fija (`-160px 0px 0px 0px`) para saber si hoy se ve; botón flotante `fixed bottom-4 right-4` con texto "Ir a hoy" (`min-h-11`, mismas clases del botón primario de la web) solo cuando hoy **no** se ve; al pulsarlo: `scrollIntoView({ block: "start", behavior })` con `behavior` según `matchMedia("(prefers-reduced-motion: reduce)")`, y luego `document.getElementById("today-heading")?.focus({ preventScroll: true })`. Limpiar el observador al desmontar.
- [X] T045 [US2] En `web/src/components/home/timeline.tsx`: `tabIndex={-1}` y `focus:outline-none` con un anillo visible (`focus-visible:ring-2 ring-ring`) en el `<h2 id="today-heading">` para recibir el foco programático sin perder el indicador.
- [ ] T046 [US2] Ejecutar la Historia 2 del `quickstart.md` a mano a 360 px y solo con teclado (Tab recorre resumen, filas y botón) y `npm run e2e -- home-timeline.spec.ts`; corregir lo que falle.

**Checkpoint**: Historias 1 y 2 funcionan de forma independiente.

---

## Phase 5: User Story 3 - Entender los días y los meses sin movimientos (Priority: P3)

**Goal**: hoy siempre aparece con un aviso si no tiene movimientos, y un mes sin movimientos lo dice con un mensaje claro.

**Independent Test**: con una cuenta sin movimientos ver el aviso del mes, los tres valores en `0,00` y hoy con su aviso; con movimientos en el mes pero ninguno hoy, ver hoy con su aviso entre sus vecinos (spec, Historia 3).

### Tests (escribir primero; deben fallar)

- [ ] T047 [US3] Ampliar `web/tests/e2e/home-timeline.spec.ts` con la Historia 3: (a) cuenta sin movimientos → "Este mes aún no tienes movimientos.", Ingresos, Gastos y Saldo del mes en `0,00` y el día de hoy con "Hoy no tienes movimientos."; (b) movimientos solo en días distintos de hoy → hoy aparece con "Hoy no tienes movimientos." entre un día anterior y uno posterior (si existe); (c) un día distinto de hoy sin movimientos no aparece.

### Implementation

- [ ] T048 [US3] En `web/src/components/home/timeline.tsx` mostrar, dentro del día de hoy sin movimientos, el texto exacto `Hoy no tienes movimientos.` (un `<p>` en lugar de la lista vacía). En `web/src/app/(private)/page.tsx` mostrar, **encima** de la línea de tiempo y solo si `isEmpty`, el texto exacto `Este mes aún no tienes movimientos.` (`role="status"`, estilo `rounded-md border border-border p-4`); el día de hoy se sigue mostrando con su aviso.
- [ ] T049 [US3] Ejecutar `npm run e2e -- home-timeline.spec.ts` y que pasen las historias 1 a 3.

**Checkpoint**: Historias 1 a 3 funcionan de forma independiente.

---

## Phase 6: User Story 4 - Abrir un movimiento para consultarlo o modificarlo (Priority: P4)

**Goal**: cada fila lleva al detalle y, tras modificar o registrar, la página de inicio refleja el dato actual y vuelve a situarse en hoy.

**Independent Test**: abrir un ingreso y un gasto desde la línea de tiempo, modificar el valor de uno, volver y comprobar el valor nuevo, los totales y el saldo actualizados (spec, Historia 4).

### Tests (escribir primero; deben fallar)

- [ ] T050 [US4] Ampliar `web/tests/e2e/home-timeline.spec.ts` con la Historia 4: elegir un ingreso → `/incomes/{id}` y un gasto → `/expenses/{id}`; modificar el valor de un movimiento, volver a `/` con el menú y con "atrás" del navegador → valor nuevo, totales y saldo recalculados por el backend, y hoy otra vez a la vista; cambiar la fecha de un movimiento al mes anterior → desaparece de la línea de tiempo y de los totales; registrar un movimiento con fecha de hoy → aparece en hoy y los totales lo incluyen.

### Implementation

- [X] T051 [P] [US4] En `web/src/actions/incomes.ts` añadir `revalidatePath("/")` junto a los `revalidatePath` existentes de `createIncomeAction` y de `updateIncomeAction`. Sin otros cambios de contrato ni de validación.
- [X] T052 [P] [US4] En `web/src/actions/expenses.ts` añadir `revalidatePath("/")` junto a los `revalidatePath` existentes de `createExpenseAction` y de `updateExpenseAction`. Sin otros cambios.
- [ ] T053 [US4] Verificar **S1** (plan): con `npm run dev` y luego con `npm run build && npm run start`, abrir un detalle, modificar, volver con el menú y con "atrás", y anotar en `specs/004-web-home-timeline/research.md` (R6/R8) si los datos son los nuevos y si el efecto de `today-control.tsx` vuelve a situar la vista en hoy. Si los datos quedan viejos: llamar `router.refresh()` desde el efecto al volver a mostrarse; si el efecto no se repite: usar `useRouter().bfcacheId` como `key` de `TodayControl` (alternativas del plan). Repetir además el caso de aislamiento de T034 con `npm run build && npm run start`. Dejar la solución elegida en el código con comentario en español.
- [ ] T054 [US4] Ejecutar `npm run e2e -- home-timeline.spec.ts` y que pasen las historias 1 a 4.

**Checkpoint**: Historias 1 a 4 funcionan de forma independiente.

---

## Phase 7: User Story 5 - Ver el saldo del mes y el saldo acumulado (Priority: P5)

**Goal**: junto a los totales, el saldo del mes (ya mostrado desde la Historia 1) y una opción para ver el saldo acumulado de todo el historial hasta el final del mes. Los dos valores llegan con la página desde el backend: alternar es instantáneo y no hace consultas.

**Independent Test**: con movimientos en el mes actual, en meses y años anteriores y en un mes posterior, elegir el acumulado y comprobar que suma todo el historial hasta el final del mes actual (sin el mes posterior), y volver al saldo del mes (spec, Historia 5).

### Tests (escribir primero; deben fallar)

- [X] T055 [P] [US5] Crear `web/tests/component/balance-summary.test.tsx` (`// @vitest-environment jsdom`): por defecto muestra la etiqueta **Saldo del mes** con `monthBalance`; elegir **Acumulado** cambia la etiqueta a **Saldo acumulado** y el valor a `accumulatedBalance` **sin llamar a `fetch`** (espía comprobando que no hay llamadas); volver a **Saldo del mes** restablece el valor; los totales de Ingresos y Gastos son los del mes en ambas opciones; un saldo negativo (del mes o acumulado) se ve con signo menos y `0` como `0,00`; los botones están en un `role="group"` con `aria-label="Tipo de saldo"`, usan `aria-pressed` y se activan con teclado (Tab y Enter o Espacio); al ocultarse la página (limpieza del efecto de layout) el estado vuelve a **Saldo del mes**; no existe ningún texto de carga ni de error propio del acumulado.
- [ ] T056 [US5] Crear `web/tests/e2e/home-balance.spec.ts`: saldo del mes = ingresos − gastos y negativo con signo menos cuando los gastos superan a los ingresos; **Acumulado** con movimientos en el mes actual, en el mes anterior, en un año anterior (hace más de 5 años, por ejemplo hace 6) y uno en un mes **posterior** al actual (no se cuenta): valor correcto y cambio instantáneo sin llamadas nuevas (`page.on("request")` no ve ninguna al alternar); volver a **Saldo del mes**; sin movimientos de meses anteriores el acumulado es igual al saldo del mes; abrir un movimiento, modificarlo y volver → la página abre en **Saldo del mes** y el acumulado muestra el valor actualizado; con `GET /api/v1/balance` fallando (parar el backend) la página muestra la pantalla de error con **Reintentar** y ningún valor.

### Implementation

- [X] T057 [US5] Ampliar `web/src/components/home/balance-summary.tsx` según el estado de `data-model.md` ("Estado del resumen"): grupo `role="group"` `aria-label="Tipo de saldo"` con dos botones `aria-pressed` **Saldo del mes** (por defecto) y **Acumulado**; el estado solo guarda cuál se ve (`"month" | "accumulated"`), sin `fetch`, sin `AbortController`, sin carga ni error propios; con **Acumulado** el rótulo es **Saldo acumulado** y el valor `accumulatedBalance`. Los totales de Ingresos y Gastos siguen siendo los del mes. Reiniciar el estado en la limpieza de un `useLayoutEffect` (research R7). Sin nota de período (el acumulado no tiene límite de años). Botones con `min-h-11`.
- [ ] T058 [US5] Ejecutar `npm run e2e -- home-balance.spec.ts home-timeline.spec.ts` y que pasen.

**Checkpoint**: las 5 historias funcionan de forma independiente.

---

## Phase 8: Polish y verificación final

**Propósito**: documentación, accesibilidad, rendimiento y verificación de punta a punta.

- [X] T059 [P] Actualizar `specs/003-web-screens/spec.md` (nota breve junto a la aclaración de la sesión 2026-12-11 sobre la pantalla principal y junto a FR-007: "reemplazado por la spec 004") y la fila de `/` en `specs/003-web-screens/contracts/routes.md` para que apunte a `specs/004-web-home-timeline/contracts/routes.md`. Cierra CHK038 de `specs/004-web-home-timeline/checklists/timeline.md` (el revisor marca la casilla).
- [X] T060 [P] Documentación: actualizar `docs/MER/MER_mi_bolsillo.puml` con el atributo de fecha de registro (`created_at`, nullable) en `ingreso` y `gasto`; documentar en `web/README.md` la página de inicio (línea de tiempo, saldo del mes y acumulado) si el README lista rutas o pantallas; y en `backend-mi-bolsillo/CLAUDE.md` o el README del backend el módulo `balance` y el endpoint `GET /api/v1/balance` solo si esos archivos listan módulos o endpoints; revisar el `README.md` de la raíz y actualizarlo solo si menciona el menú de inicio o la lista de endpoints.
- [ ] T061 [P] Pasada de accesibilidad y diseño con la guía de `quickstart.md` (Transversales): recorrer `/` solo con teclado; 360 px sin desplazamiento horizontal; contraste de etiquetas, estados y botones en tema claro y oscuro; `prefers-reduced-motion`; tecnologías de apoyo (un `h2` por día, lista de movimientos, nombres accesibles del botón y de los enlaces). Ampliar `web/tests/e2e/layout.spec.ts` para que `/` se revise a 360 px con una cuenta con 100+ movimientos (hoy solo ve la página con la cuenta sin datos): sin desplazamiento horizontal, controles de al menos 44 px (filas, **Saldo del mes**, **Acumulado**, **Ir a hoy**) y la barra fija sin tapar el encabezado de hoy. Corregir lo que falle.
- [ ] T062 En `web/` ejecutar `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`; todos deben pasar sin advertencias nuevas. Comprobar que no queda código muerto de la versión anterior del plan (no existen `cents.ts`, `previousMonths` ni `web/src/app/api/balance/`), que `git diff` solo toca `contracts/openapi.yaml`, `packages/api-client/src/schema.d.ts`, `backend-mi-bolsillo/`, `web/`, `docs/` y `specs/`, y que ninguna prueba nueva depende de la hora de la máquina.
- [ ] T063 En `backend-mi-bolsillo/` ejecutar `./mvnw test` (con `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`) y en `packages/api-client/` `npm run check`; ambos deben pasar. Comprobar que la respuesta real de `GET /api/v1/balance` y de los historiales cumple `contracts/openapi.yaml` y que ninguna respuesta incluye `password_hash` ni datos internos (principios III y IV).
- [ ] T064 Con el backend (esquema `pruebas`, ver `specs/003-web-screens/quickstart.md`) y la web levantados, ejecutar `npm run e2e` completo en `web/` (incluye las 003, `layout.spec.ts` ampliado y las nuevas) y que pase. No ejecutar `./mvnw test` mientras corre.
- [ ] T065 Medir **SC-009** (mes con 500 movimientos, ingresos y gastos juntos: totales y hoy visibles en menos de 3 s) y el tiempo de `GET /api/v1/balance` con 100.000 movimientos del usuario (informativo, B2) según `quickstart.md` ("Cómo medir SC-009") y crear o completar `specs/004-web-home-timeline/verification.md` con: qué se ejecutó, resultados de B1, B2, S1 y S2, tiempos medidos, el estado de cada criterio SC-001 a SC-013 y lo que quedó pendiente.
- [ ] T066 Marcar como completadas las tareas de este archivo y dejar el árbol de trabajo listo para commits en español con Conventional Commits (por ejemplo `feat(contracts): agregar el endpoint de saldos y la fecha de registro`, `feat(backend): calcular los saldos del mes y el acumulado`, `feat(web): mostrar la línea de tiempo del mes en la página de inicio`, `docs: documentar la página de inicio`). No hacer commit ni push sin que el usuario lo pida.

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Setup (Phase 1)**: sin dependencias; T001 antes de escribir código.
- **Foundational (Phase 2)**: depende de Setup; **bloquea todas las historias**. Orden interno: contrato (T003, T004) → pruebas del backend (T005 a T014, que deben fallar) → implementación del backend (T015 a T020) → verificaciones B1, B2 y la corrida completa (T021 a T023) → pruebas de la web (T024 a T027) → implementación de la web (T028 a T032). T004 (cliente generado) debe estar antes que T031 y T032, que usan los tipos nuevos.
- **US1 (P1)**: depende de Phase 2. Es el MVP.
- **US2 (P2)**: depende de US1 (extiende `today-control.tsx` y `timeline.tsx`).
- **US3 (P3)**: depende de US1 (extiende `timeline.tsx` y `page.tsx`).
- **US4 (P4)**: depende de US1 (los enlaces ya existen en `movement-row.tsx`); T051 y T052 son independientes del resto de historias.
- **US5 (P5)**: depende de US1 (`balance-summary.tsx`, `page.tsx`) y del backend (T020); sus pruebas (T055, T056) no dependen de US2 a US4.
- **Polish (Phase 8)**: depende de las historias que se vayan a entregar.

### Dependencias dentro de cada fase

- Pruebas primero y confirmadas en fallo; luego implementación.
- Backend: `CurrentDateTime` (T015) y las entidades con DTO (T016, T017) antes de los repositorios y servicios (T018, T019); estos antes del módulo `balance` (T020).
- Web: `movement-row.tsx` y `timeline.tsx` antes que `page.tsx`.
- Cada historia termina con su verificación E2E (T041, T046, T049, T054, T058).

### Oportunidades de paralelismo

- Backend, pruebas: T005 a T011, T013 y T014 (archivos distintos); T012 comparte el soporte de pruebas y va aparte.
- Backend, implementación: T016 con T017 (módulos distintos); luego T018 con T019.
- Web, pruebas: T024, T025, T026 y T027 (cuatro archivos distintos); luego T028, T029 y T030 en paralelo.
- US1: T033 con T035, T036, T037 y T038 (archivos distintos); T039 espera a los cuatro.
- US2: T042 con T043 (archivos distintos); T044 y T045 (archivos distintos) en paralelo.
- US4: T051 y T052 en paralelo.
- US5: T055 y T056 (archivos distintos) en paralelo.
- Polish: T059, T060 y T061 en paralelo.
- Con varias personas: el backend (T005 a T023) y las pruebas de la web que no usan los tipos nuevos (T024 a T026, T028 a T030) pueden avanzar a la vez una vez hecho el contrato; tras US1, US2 + US3, US4 y US5 pueden avanzar en paralelo (cuidando que US2 y US3 tocan `timeline.tsx`).

### Ejemplo de ejecución en paralelo (backend)

```text
T005 CurrentDateTimeTest | T006 IncomeRepositoryTest | T007 ExpenseRepositoryTest | T008 IncomeServiceTest | T009 ExpenseServiceTest | T010 BalanceServiceTest | T011 BalanceControllerTest
        └──── todas deben fallar ────┘
T015 CurrentDateTime  →  T016 income + T017 expense  →  T018 income repo/service | T019 expense repo/service  →  T020 balance
```

## Estrategia de implementación

1. **MVP**: Phase 1, Phase 2 y US1 (T001 a T041). Ya entrega el endpoint de saldos, la fecha de registro, y la página de inicio nueva con totales, saldo del mes y línea de tiempo situada en hoy. Validar con el quickstart antes de seguir.
2. **Incrementos**: US2 (recorrer y volver a hoy) → US3 (estados vacíos) → US4 (detalle y frescura) → US5 (saldo acumulado). Cada historia se prueba y se puede mostrar por separado.
3. **Verificaciones tempranas**: B1 (T021) y B2 (T022) en el backend, S2 en US1 (T041) y S1 en US4 (T053). Si alguna falla, aplicar la alternativa del plan antes de seguir.
4. **Cierre**: Phase 8, con `verification.md` como evidencia.

## Resumen de cobertura

| Requisito | Tareas |
|---|---|
| FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-010, FR-010a, FR-018 | T024 a T032, T034 a T041 |
| FR-007, FR-009 | T042 a T046 |
| FR-008, FR-012 | T047 a T049 |
| FR-011 | T012, T026, T034 |
| FR-010b | T010, T012, T055 a T058 |
| FR-013, FR-014 | T050 a T054 |
| FR-015, FR-016 | T034, T040 |
| FR-017, FR-019 | T027, T031, T032, T039, T041 |
| FR-020 | T043, T046, T061 |
| FR-021 | T003, T004, T062, T063 |
| FR-022 | T003, T010 a T012, T020, T023 |
| FR-023 | T005, T008, T009, T013, T014, T015 a T019, T021 |
| FR-024 | T026, T030, T034 |
| SC-009 | T065 |
| SC-012 | T010, T012, T056 |
| SC-013 | T026, T034 |

## Phase 9: Convergence

- [ ] T067 HIGH: alinear el margen de la barra fija con su altura real a 360–419 px: compactar `web/src/components/home/balance-summary.tsx` (por ejemplo los tres valores en una fila o los botones junto al saldo) y usar **una sola medida** para `scroll-mt-*` en `web/src/components/home/timeline.tsx` y para el `rootMargin` de `web/src/components/home/today-control.tsx` (hoy `scroll-mt-40` y `-160px` frente a una barra de unos 228 px), de modo que el encabezado de hoy no quede tapado y «Ir a hoy» aparezca cuando hoy no se ve; comprobarlo a 360, 420 y 1280 px per FR-006, FR-020, SC-002 (partial)
- [ ] T068 Enmendar la constitución con `/speckit-constitution` (cambio PATCH, en un commit propio) para añadir a la tabla de equivalencias del MER del principio VI la columna `fecha_registro` → `created_at` en `ingreso` y `gasto`, y alinear `docs/MER/MER_mi_bolsillo.puml` si el nombre cambia per Constitution VI (missing)

## Phase 10: Convergence

- [X] T069 HIGH: escribir primero las pruebas del formato de 12 horas (deben fallar): en `web/tests/unit/format.test.ts` `formatDateTime("2026-12-02T14:30:00")` → `"02/12/2026 2:30 p. m."`, `"2026-12-31T23:59:59"` → `"31/12/2026 11:59 p. m."`, `"2026-01-01T00:00:00"` → `"01/01/2026 12:00 a. m."`, mediodía `12:00 p. m.`, `00:30` → `12:30 a. m.`, `01:05` → `1:05 a. m.` y un valor inválido sin cambios; en `web/tests/unit/day-format.test.ts` `formatTime("2026-12-02T19:45:10")` → `"7:45 p. m."` con los mismos casos de mediodía, medianoche y 23:59; en `web/tests/unit/build-timeline.test.ts` el campo `time` de un movimiento a las 09:05 es `"9:05 a. m."` y el orden por hora no cambia. Si se usa `Intl`, normalizar o comparar el espacio especial que puede traer `es-CO` per FR-025 (contradicts)
- [X] T070 HIGH: en `web/src/lib/format/datetime.ts` hacer que `formatTime` y `formatDateTime` produzcan la hora en 12 horas, sin segundos, sin cero a la izquierda y con `a. m.` / `p. m.` (la fecha de `formatDateTime` sigue como `DD/MM/AAAA`), cortando el texto sin pasar por `Date`; armarla a mano con espacios normales para que no dependa de la versión de ICU; usar `formatTime` en `web/src/lib/timeline/build-timeline.ts` para el campo `time` (el orden sigue saliendo de `transactionDate`, nunca de `time`) y comprobar que `web/src/components/home/movement-row.tsx`, `web/src/components/list/transaction-list.tsx` y `web/src/components/forms/transaction-form.tsx` muestran el formato nuevo per FR-025, FR-004 (contradicts)
- [X] T071 HIGH: actualizar las pruebas de extremo a extremo que esperan la hora mostrada en 24 horas al formato nuevo: `web/tests/e2e/home-timeline.spec.ts` (`8:00 a. m.`, `12:30 p. m.`, `7:45 p. m.`, `11:59 p. m.` y el caso con `timezoneId: "Asia/Tokyo"`), `web/tests/e2e/history-edit.spec.ts` (líneas con `10:00`, `09:30` y `08:15` en el historial) y `web/tests/e2e/transactions-create.spec.ts` (la confirmación `30/11/2026 23:59`); agregar un caso a las 12:00 y a las 00:00 del día; no cambiar las fechas que se escriben en el campo de los formularios, que sigue en 24 horas por ser del navegador per FR-025, SC-006 (contradicts)
- [X] T072 LOW: alinear los textos que aún dicen `HH:mm` o 24 h con FR-025: `specs/004-web-home-timeline/data-model.md` (campo `time`), `quickstart.md` (verificación de la hora), `research.md` (R9 y la línea de formato), `plan.md` (comentario de `datetime.ts`) y `contracts/routes.md` (fila «Hora»); y añadir en `specs/003-web-screens/research.md` y `specs/003-web-screens/data-model.md` una nota breve de que el formato de hora de salida quedó reemplazado por la spec 004 (FR-025) per FR-025 (partial)
