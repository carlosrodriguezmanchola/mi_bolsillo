# Implementation Plan: Página de inicio con la línea de tiempo del mes

**Branch**: `feat/004-web-home-timeline` (aún no creada; la rama actual es `dev`) | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/004-web-home-timeline/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

**Revisión 2026-12-11**: el alcance pasó de "solo la web" a **contrato + backend + web** (spec,
"Cambio de alcance"). El backend calcula los totales y los saldos y devuelve la fecha y hora de
registro de cada movimiento; la web solo los muestra. Este plan reemplaza el anterior, que
calculaba los saldos en la web con un Route Handler y hasta 120 llamadas.

## Summary

Reemplazar la página de inicio de `web/` (`/`): quitar las cuatro tarjetas y mostrar los ingresos
y los gastos del mes actual (America/Bogota) en una sola línea de tiempo agrupada por día, con
los totales del mes y el saldo arriba, la vista situada en hoy y una opción para ver el saldo
acumulado de todo el historial. Para eso el backend gana una consulta de saldos y un campo de
fecha y hora de registro.

Enfoque técnico (detalle y alternativas en [research.md](research.md)):

- **Orden de trabajo de la constitución**: contrato → backend → regenerar el cliente → web. Los
  cambios al contrato solo agregan datos ([contracts/api-changes.md](contracts/api-changes.md)).
- **Backend, un módulo nuevo `balance`** con `controller/`, `dto/` y `service/`: un endpoint
  `GET /api/v1/balance?month=AAAA-MM` que devuelve total de ingresos, total de gastos, saldo del
  mes y saldo acumulado. Calcula con sumas en la base de datos (`sum(amount)`, consultas
  nuevas en `IncomeRepository` y `ExpenseRepository` llamadas solo desde sus `service`) y dinero
  en `BigDecimal` con escala 2. Sin tope de años.
- **Backend, `created_at`** en `incomes` y `expenses` (columna `TIMESTAMP(0)`, **nullable** porque
  `ddl-auto=update` no puede agregar una columna `NOT NULL` a tablas con filas), puesta al crear
  y nunca al modificar; `createdAt` en `IncomeResponse` y `ExpenseResponse` (nullable para los
  movimientos antiguos).
- **Web**: una sola pasada en el servidor. La página `/` lee en paralelo el mes completo (todas
  las páginas de ingresos y de gastos, de 100 en 100), las categorías (para el ícono) y los
  saldos (`getBalance`), ordena y agrupa por día con funciones puras y dibuja todo. **No suma
  dinero ni llama al backend desde el navegador.** Sin Route Handler nuevo, sin virtualización y
  sin dependencias nuevas.
- **Dos componentes de cliente mínimos**: el desplazamiento a hoy con el botón "Ir a hoy"
  (efecto + `IntersectionObserver`) y el resumen con la opción de alternar entre el saldo del mes
  y el acumulado (estado local, sin consultas).
- **Frescura (FR-014)**: las cuatro acciones de crear y modificar ingresos y gastos agregan
  `revalidatePath("/")`.

## Technical Context

**Language/Version**:
- Backend: Java 25, Spring Boot 4.2, Maven (`mvnw`), paquete base `com.mibolsillo.backend` (`backend-mi-bolsillo/CLAUDE.md`).
- Web: TypeScript 5 (strict), Node.js 24, React 19.3, Next.js 16.5 (App Router, `src/`, `cacheComponents` y `partialPrefetching` ya activos en `web/next.config.ts`).

**Primary Dependencies**: las ya instaladas en ambos proyectos (Spring Web MVC, Spring Data JPA, Bean Validation, Spring Security; Next.js, React, Tailwind CSS 4.3, `openapi-fetch`, `server-only`, `@fortawesome/free-solid-svg-icons`). **Ninguna dependencia nueva.** El cliente se regenera con `openapi-typescript` (ya instalado en `packages/api-client`).

**Storage**: PostgreSQL 18 (esquema creado por `ddl-auto=update`; sin migraciones). Cambio: columna `created_at` nullable en `incomes` y `expenses`. La web no guarda datos del usuario.

**Testing**: backend con JUnit 5 y Spring Boot test (pruebas unitarias del servicio, de repositorio y del controlador, e integración contra PostgreSQL real, como las de `income` y `expense`; las de base de datos usan el esquema `pruebas`, nunca el de desarrollo). Web con Vitest + Testing Library y Playwright contra el backend real; `tsc --noEmit`, `eslint` y `next build`.

**Target Platform**: servidor Spring Boot y navegadores web actuales (escritorio y desde 360 px).

**Project Type**: monorepo con API REST (backend), contrato OpenAPI, cliente generado y aplicación web Next.js.

**Performance Goals**: totales, saldos y día de hoy visibles en menos de 3 s con un mes de hasta 500 movimientos (SC-009): 2 rondas de llamadas (página 0 de cada tipo, categorías y saldos en paralelo; después las páginas restantes). Los saldos son 2 sumas filtradas por usuario y fecha (ver B2 en las verificaciones tempranas).

**Constraints**: backend por capas por módulo, sin SQL fuera de `persistence/`; módulos entre sí solo por su `service`; dinero en `BigDecimal` escala 2; fecha y hora sin zona ni milisegundos; el cambio de contrato solo agrega; fecha y hora como texto en la web (nunca `Date`); "hoy" y el mes de un único `getNowInBogota()`; textos y errores en español; antes de tocar cualquier `.java` se invoca la skill `java-springboot`.

**Scale/Scope**: backend: 1 módulo nuevo (3 clases), 2 consultas nuevas por tipo, 2 entidades y 2 respuestas con un campo más. Web: 1 página reescrita, 2 componentes de cliente y 2 de servidor, 1 lectura nueva y 4 acciones con una línea más. Diseñado para hasta 500 movimientos por mes; el acumulado no depende del volumen porque lo suma la base de datos.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Evaluación | Estado |
|---|---|---|
| I. Monorepo y Spec-Driven | La spec cita CU-01 y CU-02 y ahora cubre las capas que toca (contrato, backend, web), como pide el principio. Una sola instalación de Spec Kit. | ✅ |
| II. Contrato como fuente de verdad | Orden contrato → backend → regenerar cliente → web. El contrato gana `GET /api/v1/balance`, el esquema `BalanceResponse` y `createdAt` en `IncomeResponse`/`ExpenseResponse`, todo **aditivo** (no rompe a nadie; declarado en [contracts/api-changes.md](contracts/api-changes.md)). Los tipos de la web salen del cliente generado. | ✅ |
| III. Backend por capas | Módulo nuevo `balance` con `controller/`, `dto/` y `service/`; sin entidades ni SQL propios. Las sumas viven en `persistence/` de `income` y `expense`; `BalanceService` las usa **solo a través de `IncomeService` y `ExpenseService`** (un módulo usa a otro por su `service`). Dinero `BigDecimal` escala 2. `created_at` como `TIMESTAMP(0)` truncado (nunca redondeado), igual que `transaction_date`. Nombres de columna `snake_case` con `@Column(name = ...)` explícito. | ✅ |
| IV. Seguridad y aislamiento (NON-NEGOTIABLE) | El endpoint es privado (el resto de `/api/v1` ya lo es) y toda suma filtra por `user_id`; el id del usuario sale del token, nunca de un parámetro. En la web, la página exige sesión y se prueba el aislamiento entre cuentas, también con "atrás". | ✅ |
| V. Pruebas y verificación | Pruebas unitarias del servicio y del repositorio, del controlador y de integración del endpoint; la respuesta se valida contra `contracts/openapi.yaml`. Web: unitarias, de componentes y E2E. Cliente regenerado y compilando. | ✅ |
| VI. Idioma y nombres (NON-NEGOTIABLE) | Código, rutas y campos en inglés (`/api/v1/balance`, `accumulatedBalance`, `createdAt`, `created_at`); comentarios y commits en español; mensajes de error en español. | ✅ |
| VII. Simplicidad | Un endpoint, un módulo, una columna, sin dependencias nuevas, sin tabla de saldos ni caché (el saldo se calcula con una suma). Se descartan en research.md los saldos materializados y los dos endpoints. | ✅ |

Flujo de trabajo: la rama se creará a partir de `dev` con el prefijo `feat/` antes de escribir
código; commits en español con Conventional Commits (alcance `backend`, `contracts`, `web` o
`docs`); antes de integrar: pruebas del backend en verde, contrato validado y clientes
compilando; un único `.gitignore` en la raíz.

**Re-evaluación tras el diseño (Fase 1)**: sin cambios. Un solo punto exige atención: el
`ddl-auto=update` no permite una columna `NOT NULL` nueva en tablas con filas, por eso
`created_at` queda nullable (Complexity Tracking).

## Cambios en el contrato y en el backend

Resumen (texto del contrato y de las respuestas en [contracts/api-changes.md](contracts/api-changes.md)):

| Capa | Cambio |
|---|---|
| `contracts/openapi.yaml` | Nueva ruta `GET /api/v1/balance` (`getBalance`, parámetro `month`), esquema `BalanceResponse`, campo `createdAt` (nullable) en `IncomeResponse` y `ExpenseResponse`. Solo agrega. |
| `income/model/Income.java`, `expense/model/Expense.java` | Campo `createdAt` (`created_at`, `TIMESTAMP(0)`, nullable, `updatable = false`), fijado al crear. |
| `income/dto/IncomeResponse.java`, `expense/dto/ExpenseResponse.java` | Campo `createdAt` con el mismo formato que `transactionDate`. |
| `income/persistence/IncomeRepository.java`, `expense/persistence/ExpenseRepository.java` | Dos consultas de suma cada uno: `sumAmountInRange` (`[from, to)`) y `sumAmountBefore` (`< to`). |
| `income/service/IncomeService.java`, `expense/service/ExpenseService.java` | `sumInRange(userId, from, to)` y `sumBefore(userId, to)`; fijan `createdAt` al crear. |
| `balance/` (nuevo) | `BalanceController`, `BalanceResponse`, `BalanceService`. |
| `shared/service/` | `CurrentDateTime`: "ahora" en la zona de la aplicación, sin fracciones de segundo, para fijar `createdAt` (usa el `Clock` y `TimeProperties` ya existentes). |
| `packages/api-client/src/schema.d.ts` | Regenerado con `npm run generate`. |

## Project Structure

### Documentation (this feature)

```text
specs/004-web-home-timeline/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones, alternativas y spikes
├── data-model.md        # Fase 1: modelo de datos y modelos de vista
├── quickstart.md        # Fase 1: guía de validación de punta a punta
├── contracts/
│   ├── api-changes.md   # Fase 1: cambios al contrato de la API (OpenAPI)
│   └── routes.md        # Fase 1: pantalla `/` de la web
├── checklists/
│   ├── requirements.md  # Calidad de la spec (/speckit-specify, /speckit-clarify)
│   └── timeline.md      # Calidad de los requisitos (/speckit-checklist)
└── tasks.md             # Fase 2 (/speckit-tasks)
```

### Source Code (repository root)

Nuevo = N, modificado = M.

```text
contracts/
└── openapi.yaml                              # M: /api/v1/balance, BalanceResponse, createdAt

packages/api-client/src/
└── schema.d.ts                               # M: regenerado

backend-mi-bolsillo/src/
├── main/java/com/mibolsillo/backend/
│   ├── balance/
│   │   ├── controller/BalanceController.java # N: GET /api/v1/balance
│   │   ├── dto/BalanceResponse.java          # N: record con el mes y los cuatro valores
│   │   └── service/BalanceService.java       # N: arma la respuesta con IncomeService y ExpenseService
│   ├── income/
│   │   ├── model/Income.java                 # M: created_at
│   │   ├── dto/IncomeResponse.java           # M: createdAt
│   │   ├── persistence/IncomeRepository.java # M: sumas del mes y acumulada
│   │   └── service/IncomeService.java        # M: createdAt al crear y sumas
│   ├── expense/
│   │   ├── model/Expense.java                # M: created_at
│   │   ├── dto/ExpenseResponse.java          # M: createdAt
│   │   ├── persistence/ExpenseRepository.java# M: sumas del mes y acumulada
│   │   └── service/ExpenseService.java       # M: createdAt al crear y sumas
│   └── shared/service/CurrentDateTime.java   # N: ahora en la zona de la aplicación
└── test/java/com/mibolsillo/backend/
    ├── balance/
    │   ├── controller/BalanceControllerTest.java   # N
    │   ├── service/BalanceServiceTest.java         # N
    │   └── BalanceIntegrationTest.java             # N: aislamiento, mes y acumulado, validación
    ├── income/                                     # M: pruebas de createdAt y de sumas (service, repository, integration)
    ├── expense/                                    # M: ídem
    └── shared/service/CurrentDateTimeTest.java     # N

web/
├── src/
│   ├── app/(private)/page.tsx                # M: reescrita (era el menú de tarjetas)
│   ├── actions/
│   │   ├── incomes.ts                        # M: revalidatePath("/") al crear y al modificar
│   │   └── expenses.ts                       # M: ídem
│   ├── components/home/
│   │   ├── timeline.tsx                      # N: servidor; días y movimientos
│   │   ├── movement-row.tsx                  # N: servidor; una fila (enlace al detalle)
│   │   ├── balance-summary.tsx               # N: cliente; totales, saldo y alternar acumulado
│   │   └── today-control.tsx                 # N: cliente; desplazamiento a hoy y botón "Ir a hoy"
│   └── lib/
│       ├── api/
│       │   ├── movements.ts                  # N: lectura de todas las páginas de un mes (size 100)
│       │   └── reads.ts                      # M: getBalance(month)
│       ├── timeline/build-timeline.ts        # N: puro; ordena (FR-024), agrupa por día e inserta hoy
│       └── format/
│           ├── datetime.ts                   # M: añade `formatTime` y pasa `formatDateTime` a 12 horas (FR-025)
│           └── day.ts                        # N: `formatDayLabel` (viernes, 11 de diciembre)
└── tests/
    ├── unit/
    │   ├── build-timeline.test.ts            # N
    │   ├── day-format.test.ts                # N (formatDayLabel y formatTime)
    │   └── movements-read.test.ts            # N: paginación, deduplicación, fallo total
    ├── component/
    │   ├── balance-summary.test.tsx          # N
    │   └── today-control.test.tsx            # N
    └── e2e/
        ├── home-timeline.spec.ts             # N: historias 1 a 4 y estado vacío
        ├── home-balance.spec.ts              # N: historia 5 (saldo y acumulado)
        ├── layout.spec.ts                    # M: revisar `/` a 360 px con 100+ movimientos
        └── session.spec.ts                   # M: la prueba de la pantalla principal "solo tiene el menú"
```

Documentación que cambia junto con el código (constitución, "Flujo de Trabajo"):

- `specs/003-web-screens/contracts/routes.md`: la fila de `/` pasa a apuntar a la spec 004.
- `specs/003-web-screens/spec.md`: nota breve junto a la aclaración de la sesión 2026-12-11 y a FR-007 que diga que la pantalla principal fue reemplazada por la spec 004 (cierra CHK038 de [checklists/timeline.md](checklists/timeline.md)).
- `backend-mi-bolsillo/CLAUDE.md` y `web/README.md`: solo si listan módulos, rutas o pantallas.
- `docs/MER/`: `ingreso` y `gasto` ganan el atributo de fecha de registro (`created_at`); se actualiza en el mismo cambio, como pide la constitución.

**Structure Decision**: se mantiene la estructura por módulo y capas del backend y la de la
spec 003 en la web. La lógica de agrupar va en `lib/timeline/` como función pura, sin
`server-only`, para probarla sin servidor. La web no tiene lógica monetaria: los totales y los
saldos llegan calculados.

## Verificaciones tempranas (spikes)

Comportamientos que la documentación no deja del todo cerrados. Cada uno se hace antes de seguir
y tiene alternativa:

| # | Qué se verifica | Si no se cumple |
|---|---|---|
| B1 | Con `ddl-auto=update`, la columna `created_at` nullable se agrega a `incomes` y `expenses` con filas existentes y las filas antiguas quedan en `null` (se prueba en el esquema `pruebas` con una tabla ya poblada, no solo con `create-drop`). | Si falla: crear las columnas a mano con un `ALTER TABLE` documentado en el quickstart (no se agregan herramientas de migración, por la constitución). |
| B2 | Los índices `idx_incomes_user_date` e `idx_expenses_user_date` (`user_id, transaction_date, id`, ya existentes) cubren las sumas; con 100.000 filas la consulta acumulada tarda menos de 1 s. | Si no los usa o tarda más: un índice más adecuado en la entidad (`@Index`), o una spec propia de saldos mensuales (fuera de alcance). |
| S1 | Con `cacheComponents` la página `/` queda oculta (Activity) al abrir un detalle y se reutiliza al volver. Tras modificar un movimiento, `revalidatePath("/")` hace que al volver los datos sean los nuevos y que el efecto vuelva a situar la vista en hoy. Además, tras cerrar sesión e iniciar con otra cuenta, "atrás" y "adelante" no muestran datos de la cuenta anterior (FR-016). | Si quedaran datos de otra cuenta: cerrar sesión con una navegación completa del documento. Si los datos quedaran viejos: llamar `router.refresh()` desde el efecto al volver a mostrarse. Si el efecto no se repite: usar `useRouter().bfcacheId` como `key` del cliente. |
| S2 | Situar la vista en hoy sin parpadeo molesto, con la barra de totales fija arriba (`scroll-margin-top` suficiente a 360 px, donde la barra ocupa más filas). | Si el parpadeo fuera visible: ocultar la lista con `visibility` hasta que el efecto la ubique, con un respaldo sin JavaScript. |

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Decisión que se aparta de lo ideal | Por qué hace falta | Alternativa más simple descartada porque… |
|---|---|---|
| `created_at` **nullable** en lugar de `NOT NULL` | Las tablas ya tienen filas y `ddl-auto=update` (sin Flyway ni Liquibase, por `CLAUDE.md` del backend) no puede agregar una columna `NOT NULL` sin valor por defecto. | Rellenar las filas antiguas con la fecha del movimiento inventaría un dato falso (FR-023: "sin inventar uno"). Un `DEFAULT now()` haría lo mismo con todas las filas existentes. |
