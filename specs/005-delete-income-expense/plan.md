# Implementation Plan: Eliminar un ingreso o un gasto

**Branch**: `feat/005-delete-income-expense` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/005-delete-income-expense/spec.md`

## Summary

El usuario elimina de forma permanente un ingreso o un gasto propio desde su pantalla de detalle,
tras una confirmación que muestra descripción, valor y fecha. El registro deja de contar de
inmediato en historial, totales, saldos y consumo del presupuesto, y la web vuelve a la lista del
mes del registro con un aviso de que se eliminó.

Enfoque técnico (decisiones y alternativas en [research.md](research.md)):

- **Orden de trabajo de la constitución**: contrato → backend → regenerar el cliente → web →
  documentación. El contrato solo **agrega** dos operaciones y sube de `1.2.0` a `1.3.0`
  ([contracts/api-changes.md](contracts/api-changes.md)).
- **Backend, sin módulos ni tablas nuevos**: `DELETE /api/v1/incomes/{incomeId}` y
  `DELETE /api/v1/expenses/{expenseId}`, cada uno en el controlador, servicio y repositorio de su
  módulo. Responden `204`; un registro ajeno, inexistente o ya eliminado responde `404` con el
  mismo mensaje que ya usan `GET`, `PUT` y `PATCH`.
- **La eliminación es una sola sentencia atómica** (`delete ... where id = :id and user_id = :userId`
  en `persistence/`) que devuelve cuántas filas borró. Si borró `0` → `404`. Así, dos peticiones
  simultáneas sobre el mismo registro (doble clic) no pueden terminar en un error `500` por
  conflicto de filas (FR-009).
- **Presupuesto, totales y saldos no necesitan código**: el consumo de la categoría, los totales y
  los saldos se calculan con sumas cada vez que se piden (`BudgetService`, `BalanceService`), no
  se guardan. Quitar la fila basta; las pruebas lo verifican.
- **Web**: un componente de cliente `DeleteTransaction` (botón "Eliminar" + confirmación) en la
  pantalla de detalle de ingresos y de gastos, y una Server Action de eliminar por tipo. La
  confirmación es un `<dialog>` nativo dentro de un componente reutilizable `ConfirmDialog`. Al
  éxito la acción redirige a `/{incomes|expenses}?month=AAAA-MM&deleted=1`; la lista muestra un
  aviso que se quita solo y no reaparece al recargar.
- **Sin dependencias nuevas**, sin migraciones, sin cambios al modelo de datos.

## Technical Context

**Language/Version**:
- Backend: Java 25, Spring Boot 4.2, Maven (`mvnw`), paquete base `com.mibolsillo.backend` (`backend-mi-bolsillo/CLAUDE.md`).
- Web: TypeScript 5 (strict), Node.js 24, React 19.3, Next.js 16.5 (App Router, `src/`; `web/AGENTS.md` obliga a leer `node_modules/next/dist/docs/` antes de tocar APIs de Next).

**Primary Dependencies**: las ya instaladas (Spring Web MVC, Spring Data JPA, Spring Security; Next.js, React, Tailwind CSS 4.3, `openapi-fetch`, `server-only`). **Ninguna dependencia nueva.** El cliente se regenera con `openapi-typescript` (ya instalado en `packages/api-client`).

**Storage**: PostgreSQL 18, esquema por `ddl-auto=update`. **Sin cambios de esquema**: se borran filas de `incomes` y `expenses`; ninguna otra tabla las referencia.

**Testing**: backend con JUnit 5 y Spring Boot test (unitarias del servicio, de repositorio y del controlador; integración contra PostgreSQL real en el esquema `pruebas`, nunca el de desarrollo). Web con Vitest + Testing Library y Playwright contra el backend real; `tsc --noEmit`, `eslint`, `next build` y `npm run check` de `packages/api-client`.

**Target Platform**: servidor Spring Boot y navegadores web actuales (escritorio y desde 360 px).

**Project Type**: monorepo con API REST (backend), contrato OpenAPI, cliente generado y aplicación web Next.js.

**Performance Goals**: eliminar y volver a la lista en menos de 2 s con la red local (una llamada `DELETE` y la carga de la lista); SC-001 mide 20 s de interacción humana, no de sistema.

**Constraints**: backend por capas por módulo, sin SQL/JPQL fuera de `persistence/`; el `controller` no usa repositorios; toda operación filtra por el usuario del token; dinero y fechas sin cambios; textos y errores en español; el contrato se cambia primero; antes de tocar cualquier `.java` se invoca la skill `java-springboot` (`backend-mi-bolsillo/CLAUDE.md`).

**Scale/Scope**: backend: 2 endpoints, 2 métodos de servicio, 2 consultas de borrado. Web: 1 componente de cliente, 1 componente de interfaz reutilizable, 1 aviso, 2 Server Actions y 2 pantallas de detalle y 2 de lista tocadas. Sin límites de volumen: el borrado es de una fila.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Evaluación | Estado |
|---|---|---|
| I. Monorepo y Spec-Driven | La spec cita CU-01 y CU-02, pasó por `/speckit-specify` y `/speckit-clarify`, y sus tareas cubrirán contrato, backend, web y `docs/`. Una sola instalación de Spec Kit. | ✅ |
| II. Contrato como fuente de verdad | Orden contrato → backend → regenerar cliente → web. Cambio **aditivo** (dos operaciones nuevas), versión `1.3.0`, declarado en [contracts/api-changes.md](contracts/api-changes.md). La web usa los tipos generados (`client.DELETE(...)`); no se escriben rutas ni tipos a mano. | ✅ |
| III. Backend por capas | `controller` (recibe el id, llama al servicio y responde `204`), `service` (transacción y regla de "no encontrado"), `persistence` (única capa con la consulta de borrado en JPQL). Sin módulos nuevos ni entidades nuevas. Un módulo no usa al otro: `income` y `expense` se eliminan cada uno con lo suyo. | ✅ |
| IV. Seguridad y aislamiento (NON-NEGOTIABLE) | El borrado filtra por `id` **y** `user_id` (el id sale del token). Registro ajeno, inexistente o ya borrado devuelven la misma respuesta `404` con el mismo mensaje, sin revelar si existe. El endpoint es privado como el resto de `/api/v1`. En la web la acción exige sesión. | ✅ |
| V. Pruebas y verificación | Unitarias del servicio y del repositorio, del controlador y de integración (incluida una prueba de dos peticiones simultáneas); las pruebas de integración fijan el estado, el tipo de contenido y el cuerpo de error de cada respuesta del contrato (no existe en el repositorio una validación automática contra `contracts/openapi.yaml`; es una deuda del proyecto, fuera de esta spec); web con pruebas de componente y E2E; cliente regenerado y verificado con `npm run check`. | ✅ |
| VI. Idioma y nombres (NON-NEGOTIABLE) | Código, rutas y nombres en inglés (`DELETE /api/v1/expenses/{expenseId}`, `deleteExpenseAction`, `ConfirmDialog`); comentarios y commits en español; mensajes visibles en español. | ✅ |
| VII. Simplicidad | Sin dependencias, sin tabla de borrados, sin "papelera", sin borrado lógico, sin caché. Un componente reutilizable (`ConfirmDialog`) se justifica porque lo usan dos pantallas y no existe uno. | ✅ |

Flujo de trabajo: rama `feat/005-delete-income-expense` creada desde `dev`; commits en español con
Conventional Commits (alcances `contracts`, `backend`, `web`, `docs`); antes de integrar: pruebas
del backend en verde, contrato validado, cliente regenerado (`npm run check`) y web compilando;
un único `.gitignore` en la raíz.

**Re-evaluación tras el diseño (Fase 1)**: sin cambios ni violaciones. El único punto delicado es
técnico, no de la constitución: un borrado cargando la entidad y llamando a `delete(entity)` puede
devolver `500` si dos peticiones compiten; por eso el diseño usa un borrado atómico (R1 en
research.md).

## Cambios por capa

| Capa | Cambio |
|---|---|
| `contracts/openapi.yaml` | `info.version` `1.2.0` → `1.3.0`; descripción general suma la spec 005; operaciones `deleteIncome` (`DELETE /api/v1/incomes/{incomeId}`) y `deleteExpense` (`DELETE /api/v1/expenses/{expenseId}`) con respuestas `204`, `400`, `401`, `404`. No toca nada existente. |
| `packages/api-client/src/schema.d.ts` | Regenerado con `npm run generate`; `npm run check` debe pasar. |
| `income/persistence/IncomeRepository.java`, `expense/persistence/ExpenseRepository.java` | Consulta `@Modifying` de borrado por `id` y `user.id` que devuelve el número de filas borradas. |
| `income/service/IncomeService.java`, `expense/service/ExpenseService.java` | `delete(userId, id)` transaccional: si borra `0` filas lanza `ResourceNotFoundException` con el mismo mensaje de `getOwned` ("El ingreso no existe." / "El gasto no existe."). |
| `income/controller/IncomeController.java`, `expense/controller/ExpenseController.java` | `@DeleteMapping("/{id}")` → `204 No Content`. |
| `web/src/actions/incomes.ts`, `web/src/actions/expenses.ts` | `deleteIncomeAction` y `deleteExpenseAction`: sesión, `DELETE`, `revalidatePath` (lista, inicio, detalle y, en gastos, presupuesto) y `redirect` a la lista del mes con `deleted=1`; devuelven el estado de error o de "no encontrado". |
| `web/src/components/ui/confirm-dialog.tsx` (nuevo) | Diálogo modal de confirmación sobre `<dialog>`: título, descripción, botón de cancelar y de confirmar con estado "en curso". |
| `web/src/components/forms/delete-transaction.tsx` (nuevo) | Botón "Eliminar" + confirmación con descripción, valor y fecha guardados; control de doble envío; mensajes de "no encontrado" y de error. |
| `web/src/components/list/deleted-notice.tsx` (nuevo) | Aviso de "eliminado" que se quita del URL, se oculta solo y no reaparece al recargar. |
| `web/src/app/(private)/{incomes/[incomeId],expenses/[expenseId]}/page.tsx` | Montan `DeleteTransaction` bajo el formulario de modificar. |
| `web/src/app/(private)/{incomes,expenses}/page.tsx` | Muestran `DeletedNotice` cuando `deleted=1`. |
| `web/src/components/list/transaction-list.tsx` | Solo el comentario ("No hay botón de borrado: la API todavía no lo ofrece" deja de ser cierto en el detalle). |
| `docs/casos_de_uso/CU-01_registrar_ingreso.puml`, `CU-02_registrar_gasto.puml` | Se añade la eliminación de un ingreso y de un gasto (FR-018). |

## Project Structure

### Documentation (this feature)

```text
specs/005-delete-income-expense/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones, alternativas y riesgos
├── data-model.md        # Fase 1: efecto sobre los datos y modelos de vista
├── quickstart.md        # Fase 1: guía de validación de punta a punta
├── contracts/
│   ├── api-changes.md   # Fase 1: cambios al contrato OpenAPI
│   └── routes.md        # Fase 1: pantallas y rutas de la web
├── checklists/
│   └── requirements.md  # Calidad de la spec (/speckit-specify, /speckit-clarify)
└── tasks.md             # Fase 2 (/speckit-tasks; NO lo crea /speckit-plan)
```

### Source Code (repository root)

```text
contracts/
└── openapi.yaml                                    # + DELETE de ingresos y de gastos, versión 1.3.0

packages/api-client/src/
└── schema.d.ts                                     # regenerado

backend-mi-bolsillo/src/
├── main/java/com/mibolsillo/backend/
│   ├── income/
│   │   ├── controller/IncomeController.java        # + DELETE /{incomeId}
│   │   ├── service/IncomeService.java              # + delete
│   │   └── persistence/IncomeRepository.java       # + borrado atómico por id y usuario
│   └── expense/
│       ├── controller/ExpenseController.java      # + DELETE /{expenseId}
│       ├── service/ExpenseService.java             # + delete
│       └── persistence/ExpenseRepository.java      # + borrado atómico por id y usuario
└── test/java/com/mibolsillo/backend/
    ├── income/{controller/IncomeControllerTest, service/IncomeServiceTest,
    │          persistence/IncomeRepositoryTest, IncomeIntegrationTest}.java
    ├── expense/{controller/ExpenseControllerTest, service/ExpenseServiceTest,
    │           persistence/ExpenseRepositoryTest, ExpenseIntegrationTest, BudgetIntegrationTest}.java
    └── balance/BalanceIntegrationTest.java         # el eliminado deja de contar

web/
├── src/
│   ├── actions/{incomes,expenses}.ts               # + deleteIncomeAction / deleteExpenseAction
│   ├── components/
│   │   ├── ui/confirm-dialog.tsx                   # nuevo
│   │   ├── forms/delete-transaction.tsx            # nuevo
│   │   └── list/{deleted-notice.tsx (nuevo), transaction-list.tsx (comentario)}
│   └── app/(private)/
│       ├── incomes/{page.tsx, [incomeId]/page.tsx}
│       └── expenses/{page.tsx, [expenseId]/page.tsx}
└── tests/
    ├── component/{confirm-dialog, delete-transaction, deleted-notice}.test.tsx
    ├── unit/delete-actions.test.ts
    └── e2e/delete-transaction.spec.ts              # nuevo; history-edit.spec.ts ajusta un comentario

docs/casos_de_uso/
├── CU-01_registrar_ingreso.puml                    # + eliminar ingreso
└── CU-02_registrar_gasto.puml                      # + eliminar gasto
```

**Structure Decision**: se reutiliza la estructura existente (módulos `income` y `expense` en el
backend; `actions/`, `components/` y `app/(private)/` en la web). No hay módulo, entidad ni
carpeta de primer nivel nuevos. Los componentes nuevos de la web van donde ya viven los de su
tipo (`ui/` lo genérico, `forms/` lo del detalle del movimiento, `list/` lo de las listas).

## Complexity Tracking

Sin violaciones de la constitución: no hay nada que justificar.
