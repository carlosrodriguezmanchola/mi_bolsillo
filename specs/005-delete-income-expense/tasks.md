---

description: "Lista de tareas de 005-delete-income-expense: eliminar un ingreso o un gasto (contrato, backend y web)"
---

# Tasks: Eliminar un ingreso o un gasto

**Input**: documentos de diseño en `/specs/005-delete-income-expense/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/api-changes.md](contracts/api-changes.md), [contracts/routes.md](contracts/routes.md), [quickstart.md](quickstart.md) y el contrato [`contracts/openapi.yaml`](../../contracts/openapi.yaml) (fuente única de rutas y datos de la API; **esta spec lo amplía**, solo con cambios aditivos).

**Alcance**: contrato → backend (`backend-mi-bolsillo/`) → cliente generado → web (`web/`) → documentación, en ese orden (constitución, principio II). Sin cambios de esquema, sin dependencias nuevas y sin la app móvil.

**Pruebas**: incluidas (constitución, principio V). En cada capa se escriben primero y deben fallar antes de implementar. Los Server Components no se prueban con Vitest: sus escenarios van en Playwright.

**Skills y documentación obligatorias para `/speckit-implement`**:

- **Backend**: invocar la skill `java-springboot` **antes de crear o modificar cualquier archivo `.java`** (también las pruebas), como exige `backend-mi-bolsillo/CLAUDE.md`. No leer ni imprimir `backend-mi-bolsillo/.env` (tiene secretos). Si Maven no encuentra Java, `JAVA_HOME` apunta a `~/.jdks/temurin-25.0.5.1`.
- **Web**: invocar la skill `vercel-react-best-practices` antes de escribir componentes o carga de datos, y leer la guía local de Next.js 16 en `web/node_modules/next/dist/docs/` antes de usar una API de Next (`web/AGENTS.md`: "This is NOT the Next.js you know"). Las que importan aquí: `redirect` (con `RedirectType.replace` en una Server Action), `revalidatePath` y el uso de Server Actions desde un componente de cliente.
- **Base de datos de pruebas**: las pruebas con base de datos usan `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`; **nunca** se apunta `create-drop` al esquema de desarrollo (`public`) ni se crea otra base.

## Formato: `[ID] [P?] [Story] Descripción`

- **[P]**: se puede ejecutar en paralelo (archivos distintos, sin dependencias pendientes).
- **[Story]**: historia de la spec (US1 a US3). Setup, Foundational y Polish no llevan historia.

## Rutas y convenciones (aplican a todas las tareas)

- Rutas relativas a la raíz del monorepo. `web/` = aplicación web (`web/src/`, `web/tests/`); `backend-mi-bolsillo/` = backend (`src/main/java/com/mibolsillo/backend/` y `src/test/java/com/mibolsillo/backend/`). Comandos de npm desde Git Bash, o `npm.cmd` en PowerShell (los scripts `.ps1` están bloqueados).
- Código, rutas, archivos, clases y campos en **inglés**; comentarios, JSDoc/Javadoc, mensajes de commit y **todos los textos visibles y los mensajes de error en español** (principio VI). Commits con Conventional Commits en español, alcance `contracts`, `backend`, `web` o `docs`.
- **Backend por capas** (`controller → service → persistence → model`): JPQL/SQL solo en `persistence/`; controladores sin lógica de negocio; el id del usuario sale del token, nunca de un parámetro. `income` y `expense` no se llaman entre sí.
- Mensaje de "no encontrado" (el mismo que ya usan `GET`, `PUT` y `PATCH`): `"El ingreso no existe."` y `"El gasto no existe."`. Un registro ajeno, inexistente o ya borrado MUST dar exactamente la misma respuesta.
- Tipos de la API en la web solo con `import type { components } from "@api-client/schema"`; las llamadas usan `client.DELETE("/api/v1/...")` del cliente generado. No se escriben rutas ni tipos de la API a mano.
- Módulos de la web que tocan sesión o API llevan `import "server-only"`; las Server Actions llevan `"use server"` y solo exportan funciones `async` (los tipos van en otro archivo). Ningún token ni respuesta completa de la API llega a un componente de cliente ni a `console.*`.
- `transactionDate` es texto de punta a punta en la web: **nunca** `new Date(...)` sobre un valor de la API. El mes de regreso es `transactionDate.slice(0, 7)` (formato `AAAA-MM`).
- Estilos: Tailwind 4, móvil primero (360 px); contraste WCAG 2.2 AA; área táctil mínima `min-h-11`.

---

## Phase 1: Setup

**Propósito**: confirmar la rama y una línea base limpia.

- [X] T001 Comprobar que la rama actual es `feat/005-delete-income-expense` (`git branch --show-current`) y la línea base antes de cambiar nada: en `web/` `npm run lint`, `npm run typecheck` y `npm test`; en `packages/api-client/` `npm run check`; en `backend-mi-bolsillo/` `./mvnw test` con `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`. Todo debe pasar. Si algo falla, anotarlo en `specs/005-delete-income-expense/verification.md` (sección "Línea base"; se completa en T050) y no seguir hasta entenderlo.

---

## Phase 2: Foundational (bloquea todas las historias)

**Propósito**: el contrato y el cliente generado. Las tres historias dependen de ellos.

- [X] T002 Editar `contracts/openapi.yaml` según [contracts/api-changes.md](contracts/api-changes.md): `info.version` de `1.2.0` a `1.3.0`; sumar la spec `005-delete-income-expense` al párrafo de `info.description` que lista las specs cubiertas; añadir `delete` con `operationId: deleteIncome` al final del bloque `/api/v1/incomes/{incomeId}` (después de `patch`) y `delete` con `operationId: deleteExpense` al final de `/api/v1/expenses/{expenseId}`. Cada una con `tags` (`Incomes` / `Expenses`), `summary`, `description` y las respuestas `'204'` (sin cuerpo), `'400'` (`#/components/responses/ValidationError`), `'401'` (`Unauthorized`) y `'404'` (`NotFound`). No tocar ninguna operación, esquema ni respuesta existente.
- [X] T003 Regenerar el cliente: en `packages/api-client/` ejecutar `npm run generate` (actualiza `src/schema.d.ts`) y luego `npm run check`, que debe pasar. Comprobar que `deleteIncome` y `deleteExpense` aparecen en `paths` y en `operations`. Depende de T002.

**Checkpoint**: contrato `1.3.0` y cliente generado. Las historias pueden empezar.

---

## Phase 3: User Story 1 - Eliminar un gasto con confirmación (Priority: P1) 🎯 MVP

**Goal**: el usuario elimina un gasto propio desde su detalle, tras una confirmación con descripción, valor y fecha. El gasto desaparece del historial, de los totales y del consumo del presupuesto, y la web vuelve a la lista del mes del gasto con el aviso "Gasto eliminado.".

**Independent Test** (quickstart, escenarios 1 y 3): con una categoría de gasto con límite y varios gastos, eliminar uno; comprobar que sale del historial, que el total de gastos y el consumo del presupuesto bajan en su valor (y la alerta de exceso desaparece si ya no aplica), que la web llega a la lista del mes del gasto con el aviso, que el aviso no reaparece al recargar y que cancelar (botón, `Escape` y clic fuera) no cambia nada.

### Pruebas de la historia 1 (escribirlas primero; deben fallar)

- [X] T004 [P] [US1] Prueba de repositorio en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/expense/persistence/ExpenseRepositoryTest.java`: el método de borrado atómico (`deleteOwned(id, userId)`) devuelve `1` y borra la fila de un gasto del usuario; devuelve `0` y no borra con el id de otro usuario, con un id inexistente y al repetirse sobre la misma fila; no toca otros gastos del mismo usuario ni la categoría ni la subcategoría del gasto. Usar el esquema `pruebas`.
- [X] T005 [P] [US1] Prueba de servicio en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/expense/service/ExpenseServiceTest.java`: `delete(userId, expenseId)` llama a `deleteOwned` con el id del usuario y no lanza si borra `1`; lanza `ResourceNotFoundException` con el mensaje `"El gasto no existe."` si borra `0`; no usa `budgetService` ni `categoryService`.
- [X] T006 [P] [US1] Prueba de controlador en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/expense/controller/ExpenseControllerTest.java`: `DELETE /api/v1/expenses/{id}` responde `204` sin cuerpo y llama al servicio con el id del token; responde `404` (`application/problem+json`, `detail` "El gasto no existe.") cuando el servicio lanza `ResourceNotFoundException`; responde `401` sin token; responde `400` con un id no numérico.
- [X] T007 [P] [US1] Prueba de integración en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/expense/ExpenseIntegrationTest.java`: crear dos gastos y eliminar uno con `DELETE` → `204`; el historial del mes baja `totalElements` y ya no lo lista; `GET` del gasto eliminado responde `404`; la categoría y la subcategoría del gasto siguen existiendo; el otro gasto no cambia.
- [X] T008 [P] [US1] Prueba de integración en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/expense/BudgetIntegrationTest.java`: una categoría con límite 500.000,00 y gastos del mes por 550.000,00 (uno de 100.000,00) muestra consumo 550.000,00 con alerta de exceso; tras eliminar el de 100.000,00 el consumo del mes es 450.000,00, el porcentaje se recalcula y la alerta desaparece; un gasto de otro mes no cambia el consumo del mes consultado.
- [X] T009 [P] [US1] Prueba de integración en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/balance/BalanceIntegrationTest.java`: tras eliminar un gasto del mes, `GET /api/v1/balance` baja `expenseTotal` en su valor y sube `monthBalance` y `accumulatedBalance` en el mismo valor; si era el único gasto del mes, `expenseTotal` es `0.00`.
- [X] T010 [P] [US1] Prueba de componente en `web/tests/component/confirm-dialog.test.tsx`: `ConfirmDialog` abre con `showModal()`, muestra título y descripción con `aria-labelledby` / `aria-describedby`, "Cancelar" cierra y llama a `onCancel`, `Escape` (evento `cancel`) y el clic en el fondo cancelan, "Eliminar" llama a `onConfirm`, y con `pending` ambos botones quedan deshabilitados, el de confirmar muestra "Eliminando…" y `Escape` / clic en el fondo no cierran. jsdom 31 no implementa `showModal()` ni `close()`: instalar en la propia prueba un stub mínimo de ambos sobre `HTMLDialogElement.prototype`.
- [X] T011 [P] [US1] Prueba de componente en `web/tests/component/delete-transaction.test.tsx` (mismo stub de `<dialog>`): el botón "Eliminar gasto" abre la confirmación con la descripción, el valor (`formatMoney`) y la fecha y hora (`formatDateTime`) pasados por props y el aviso "Esta acción no se puede deshacer."; "Cancelar" cierra sin llamar a la acción; "Eliminar" llama a la acción recibida por props exactamente una vez; con el tipo `expense` se muestra además el aviso del presupuesto.
- [X] T012 [P] [US1] Prueba de componente en `web/tests/component/deleted-notice.test.tsx`: con `message` muestra una alerta `role="status"` con ese texto y botón "Cerrar aviso"; al montarse llama a `window.history.replaceState` quitando solo el parámetro `deleted` y conservando `month` y `page`; se oculta sola tras ~6 s (temporizadores simulados).
- [X] T013 [P] [US1] Prueba unitaria en `web/tests/unit/delete-actions.test.ts` para `deleteExpenseAction` (con `apiCall`, `revalidatePath` y `redirect` simulados, como en las pruebas de `tests/unit/`): llama a `DELETE /api/v1/expenses/{expenseId}` con el id; con `204` hace `revalidatePath` de `/expenses`, `/`, `/expenses/{id}` y `/budget` y `redirect` a `/expenses?month=AAAA-MM&deleted=1` con `RedirectType.replace`; un `month` que no cumple `AAAA-MM` se omite del destino (queda `/expenses?deleted=1`); con `404` devuelve `{ status: "not-found" }` y revalida la lista y el detalle; con error de red o `5xx` devuelve `{ status: "error", message }` con el `detail` del problema y sin datos del registro.

### Implementación de la historia 1

- [X] T014 [US1] Añadir en `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/expense/persistence/ExpenseRepository.java` el borrado atómico: `@Modifying` + `@Query("delete from Expense e where e.id = :id and e.user.id = :userId")` en un método `int deleteOwned(@Param("id") Long id, @Param("userId") Long userId)`, con Javadoc en español que explique por qué es una sola sentencia (research R1). Invocar antes la skill `java-springboot`. Hace pasar T004.
- [X] T015 [US1] Añadir `delete(Long userId, Long expenseId)` a `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/expense/service/ExpenseService.java`: `@Transactional`; llama a `expenseRepository.deleteOwned(expenseId, userId)` y, si devuelve `0`, lanza `new ResourceNotFoundException("El gasto no existe.")` (el mismo texto de `getOwned`). Sin tocar `BudgetService`: el consumo se recalcula solo (research R3). Hace pasar T005. Depende de T014.
- [X] T016 [US1] Añadir en `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/expense/controller/ExpenseController.java` `@DeleteMapping("/{expenseId}")` que llama a `expenseService.delete(CurrentUser.id(jwt), expenseId)` y responde `ResponseEntity.noContent().build()` (`204`). Sin lógica de negocio. Hace pasar T006 a T009. Depende de T015.
- [X] T017 [US1] Ejecutar `./mvnw test -Dtest='Expense*Test,BudgetIntegrationTest,BalanceIntegrationTest'` en `backend-mi-bolsillo/` con el esquema `pruebas`; todo debe pasar, incluidas las pruebas anteriores de gastos. Depende de T014 a T016.
- [X] T018 [P] [US1] Crear `web/src/components/ui/confirm-dialog.tsx` (componente de cliente): props `open`, `title`, `children` (descripción), `confirmLabel`, `pendingLabel`, `pending`, `onConfirm`, `onCancel`. Usa el elemento `<dialog>` abierto con `showModal()` desde un `useEffect` ligado a `open`; `aria-labelledby` y `aria-describedby`; el foco inicial va a "Cancelar"; `Escape` (evento `cancel`, con `preventDefault` si `pending`) y el clic en el fondo (`event.target === dialog`) llaman a `onCancel` salvo mientras `pending`; los dos botones usan `Button` de `web/src/components/ui/button.tsx` (confirmar con `variant="danger"`, `pending` y `pendingLabel`, y `min-h-11`). Comentarios en español. Hace pasar T010.
- [X] T019 [P] [US1] Crear `web/src/components/list/deleted-notice.tsx` (componente de cliente): props `message`; muestra `Alert` de `web/src/components/ui/alert.tsx` con `variant="success"` y `dismissible`; en un `useEffect` quita `deleted` del URL con `window.history.replaceState` (conserva el resto de los parámetros) y se oculta a los ~6 s con `setTimeout` limpiado al desmontar. Hace pasar T012.
- [X] T020 [P] [US1] Crear `web/src/lib/api/delete-result.ts` con `export type DeleteResult = { status: "not-found" } | { status: "error"; message: string }` y su Javadoc en español (resultado de una acción de eliminar que **no** redirige; ver [data-model.md](data-model.md), "Resultado de la Server Action"). Solo tipos.
- [X] T021 [US1] Añadir `deleteExpenseAction(expenseId: number, month: string): Promise<DeleteResult>` a `web/src/actions/expenses.ts`: `await requireSession()`; `apiCall((client) => client.DELETE("/api/v1/expenses/{expenseId}", { params: { path: { expenseId } } }), { auth: true })`; con éxito, `revalidatePath("/expenses")`, `revalidatePath("/")`, `revalidatePath(\`/expenses/${expenseId}\`)` y `revalidatePath("/budget")`, y `redirect` (fuera de cualquier `try`) a `/expenses?month=${month}&deleted=1` con `RedirectType.replace`, validando antes `month` con `parseMonth` de `web/src/lib/format/params.ts` y omitiéndolo si no es válido; con `problem.kind === "not-found"` revalida lista y detalle y devuelve `{ status: "not-found" }`; con cualquier otro problema devuelve `{ status: "error", message: problem.detail }`. Nunca devuelve ni registra datos del gasto. Hace pasar T013. Depende de T003 y T020.
- [X] T022 [US1] Crear `web/src/components/forms/delete-transaction.tsx` (componente de cliente): props `kind` (`"income" | "expense"`), `summary` (`{ description: string; amount: number; transactionDate: string }`), `action: () => Promise<DeleteResult>` (la Server Action ya enlazada por la página) y `listHref`. Muestra el botón "Eliminar gasto" / "Eliminar ingreso" (`Button` `variant="danger"`, `type="button"`) y un `ConfirmDialog` con el título "¿Eliminar este gasto?" / "¿Eliminar este ingreso?", la descripción, el valor con `formatMoney`, la fecha con `formatDateTime`, "Esta acción no se puede deshacer." y, en gastos, "El consumo del presupuesto de su categoría se recalculará sin este valor." (textos exactos de [contracts/routes.md](contracts/routes.md)). Al confirmar llama a `action` dentro de `useTransition`; un `useRef` (`attempts`) cuenta los envíos y rechaza uno nuevo mientras hay otro en curso. Esta tarea cubre cancelar y el éxito, y una red de seguridad: si la acción devuelve `not-found` o `error`, muestra dentro del diálogo un `Alert` `variant="error"` genérico ("No pudimos eliminar el gasto. Inténtalo de nuevo." / "…el ingreso…") y vuelve a habilitar los botones, para que el MVP de la historia 1 nunca falle en silencio; los mensajes específicos de "no encontrado" y de error, y la regla del doble clic, van en T043. Hace pasar T011. Depende de T018 y T020.
- [X] T023 [US1] Montar la eliminación en `web/src/app/(private)/expenses/[expenseId]/page.tsx`: debajo de `<TransactionForm …/>`, en una sección propia fuera del `<form>`, renderizar `<DeleteTransaction kind="expense" summary={{ description, amount, transactionDate }} action={deleteExpenseAction.bind(null, expense.id, expense.transactionDate.slice(0, 7))} listHref={\`/expenses?month=${expense.transactionDate.slice(0, 7)}\`} />` con los valores **guardados** del gasto (research R8). Depende de T021 y T022.
- [X] T024 [US1] En `web/src/app/(private)/expenses/page.tsx`: leer `deleted` de `searchParams` y, solo si vale `"1"`, mostrar `<DeletedNotice message="Gasto eliminado." />` encima de la lista (cualquier otro valor se ignora). Depende de T019.
- [X] T025 [US1] Escenario E2E de gastos en `web/tests/e2e/delete-transaction.spec.ts` (nuevo; usa `crearSesion`, `crearCategoria`, `crearSubcategoria` y `registrarMovimientos` de `web/tests/e2e/helpers.ts`): con una categoría de gasto con límite 500.000,00 y tres gastos (100.000,00; 350.000,00; 100.000,00 "Duplicado") más uno del mes anterior: abrir el detalle de "Duplicado", ver la confirmación con descripción, valor y fecha y el aviso de que no se puede deshacer; cancelar con el botón, con `Escape` y con clic fuera (sigue en el detalle y el gasto sigue en `/expenses`); confirmar → llega a `/expenses?month=AAAA-MM`, ve "Gasto eliminado.", el gasto ya no está y el contador baja; recargar y comprobar que el aviso no reaparece y que `deleted` ya no está en el URL; `/budget` muestra consumo 450.000,00 sin alerta de exceso; `/` muestra el total de gastos y el saldo sin ese gasto; el botón "atrás" no vuelve al detalle eliminado; eliminar el gasto del mes anterior lleva a la lista del **mes anterior**. Depende de T023 y T024.
- [X] T026 [US1] Checkpoint de la historia 1: en `web/` `npm run typecheck`, `npm run lint` y `npm test`; con backend y web levantados `npm run e2e -- delete-transaction.spec.ts`. Todo en verde antes de la historia 2.

**Checkpoint**: eliminar un gasto funciona de punta a punta. Es el MVP.

---

## Phase 4: User Story 2 - Eliminar un ingreso con confirmación (Priority: P2)

**Goal**: lo mismo para un ingreso: sale del historial de ingresos y de los totales y saldos; la web vuelve a la lista de ingresos del mes con "Ingreso eliminado.". La categoría y la subcategoría siguen existiendo.

**Independent Test** (quickstart, escenario 2): con un ingreso en el mes, eliminarlo desde su detalle; la lista de ingresos del mes lo excluye (si era el único, muestra el mensaje de mes sin ingresos), el total de ingresos baja a `0,00` y el saldo baja en su valor, y la categoría "Salario" sigue en `/categories`.

### Pruebas de la historia 2 (escribirlas primero; deben fallar)

- [X] T027 [P] [US2] Prueba de repositorio en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/income/persistence/IncomeRepositoryTest.java`: igual que T004 para `IncomeRepository.deleteOwned(id, userId)` y `Income`.
- [X] T028 [P] [US2] Prueba de servicio en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/income/service/IncomeServiceTest.java`: igual que T005 con el mensaje `"El ingreso no existe."`.
- [X] T029 [P] [US2] Prueba de controlador en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/income/controller/IncomeControllerTest.java`: igual que T006 para `DELETE /api/v1/incomes/{id}`.
- [X] T030 [P] [US2] Prueba de integración en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/income/IncomeIntegrationTest.java`: eliminar un ingreso → `204`; el historial de ingresos del mes baja y no lo lista; `GET` responde `404`; la categoría y la subcategoría siguen existiendo; `GET /api/v1/balance` baja `incomeTotal`, `monthBalance` y `accumulatedBalance` en su valor (y `incomeTotal` queda `0.00` si era el único).
- [X] T031 [US2] Ampliar `web/tests/unit/delete-actions.test.ts` (mismo archivo de T013) con `deleteIncomeAction`: `DELETE /api/v1/incomes/{incomeId}`, `revalidatePath` de `/incomes`, `/` y `/incomes/{id}` (sin `/budget`), `redirect` a `/incomes?month=AAAA-MM&deleted=1` con `RedirectType.replace`, y los resultados `not-found` y `error` como en gastos. Depende de T013.

### Implementación de la historia 2

- [X] T032 [US2] Añadir el borrado atómico `int deleteOwned(Long id, Long userId)` (JPQL `delete from Income i where i.id = :id and i.user.id = :userId`, `@Modifying`) a `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/income/persistence/IncomeRepository.java`. Invocar antes la skill `java-springboot`. Hace pasar T027.
- [X] T033 [US2] Añadir `delete(Long userId, Long incomeId)` a `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/income/service/IncomeService.java` (`@Transactional`; `0` filas → `ResourceNotFoundException("El ingreso no existe.")`). Hace pasar T028. Depende de T032.
- [X] T034 [US2] Añadir `@DeleteMapping("/{incomeId}")` → `204` a `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/income/controller/IncomeController.java`. Hace pasar T029 y T030. Depende de T033.
- [X] T035 [US2] Ejecutar `./mvnw test -Dtest='Income*Test,BalanceIntegrationTest'` en `backend-mi-bolsillo/` con el esquema `pruebas`; todo debe pasar. Depende de T032 a T034.
- [X] T036 [US2] Añadir `deleteIncomeAction(incomeId: number, month: string): Promise<DeleteResult>` a `web/src/actions/incomes.ts`, igual que `deleteExpenseAction` (T021) con `client.DELETE("/api/v1/incomes/{incomeId}", …)`, revalidando `/incomes`, `/` y `/incomes/{id}` y redirigiendo a `/incomes?month=…&deleted=1` con `RedirectType.replace`. Hace pasar T031. Depende de T003, T020 y T031.
- [X] T037 [US2] Montar `<DeleteTransaction kind="income" … action={deleteIncomeAction.bind(null, income.id, income.transactionDate.slice(0, 7))} listHref=… />` debajo del formulario en `web/src/app/(private)/incomes/[incomeId]/page.tsx` (igual que T023). Depende de T022 y T036.
- [X] T038 [US2] En `web/src/app/(private)/incomes/page.tsx`: mostrar `<DeletedNotice message="Ingreso eliminado." />` solo cuando `deleted` vale `"1"` (igual que T024). Depende de T019.
- [X] T039 [US2] Añadir el escenario de ingresos a `web/tests/e2e/delete-transaction.spec.ts` (mismo archivo de T025): con una cuenta con un ingreso "Pago mensual" de 3.000.000,00 y una categoría "Salario" con subcategoría, eliminarlo desde su detalle → `/incomes?month=…` con "Ingreso eliminado." y el mensaje de mes sin ingresos; el aviso no reaparece al recargar; `/` muestra el total de ingresos en `0,00` y el saldo sin ese ingreso; `/categories` sigue mostrando "Salario" y su subcategoría. Depende de T025, T037 y T038.
- [X] T040 [US2] Checkpoint de la historia 2: en `web/` `npm run typecheck`, `npm run lint` y `npm test`; con backend y web levantados `npm run e2e -- delete-transaction.spec.ts`. Todo en verde.

**Checkpoint**: se pueden eliminar ingresos y gastos.

---

## Phase 5: User Story 3 - Respuesta clara cuando el registro ya no existe o no es del usuario (Priority: P2)

**Goal**: ajeno, inexistente y ya eliminado responden lo mismo (`404`, sin revelar si existe); la web muestra un mensaje claro en español; un doble clic no produce un error del servidor y el usuario termina en la lista con el aviso de eliminado.

**Independent Test** (quickstart, escenarios 4 y 5): con dos cuentas, la cuenta B intenta eliminar un ingreso y un gasto de A y recibe `404` con el mismo cuerpo que un id inexistente, y los registros de A siguen intactos; eliminar un registro propio dos veces seguidas da `204` y luego `404`, sin ningún `500`; dos `DELETE` simultáneos dan un `204` y un `404`; en la web, "no encontrado" muestra el mensaje con el enlace a la lista y un doble clic termina en la lista con "eliminado".

### Pruebas de la historia 3

**T041 es una prueba de verificación**: los endpoints ya existen por las historias 1 y 2, así que pasa desde el principio y demuestra el aislamiento, la idempotencia y la concurrencia. **T042 se escribe primero y debe fallar** hasta que se implemente T043.

- [X] T041 [P] [US3] Prueba de integración nueva en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/shared/DeleteTransactionIntegrationTest.java`, parametrizada para `/api/v1/incomes` y `/api/v1/expenses` (esquema `pruebas`; usar `ApiClient` y `DatabaseCleaner` de `support/`): (a) la cuenta B recibe `404` al eliminar el registro de A y el registro de A sigue existiendo; (b) el cuerpo del `404` de un registro ajeno, de uno inexistente y de uno ya eliminado es **idéntico** (mismo `detail`, `status` y tipo); (c) un id no numérico responde `400`; (d) sin token responde `401` y el registro no cambia; (e) eliminar dos veces seguidas el mismo registro, repetido 50 veces con registros nuevos, da siempre `204` y luego `404`, nunca `500`; (f) dos `DELETE` simultáneos del mismo registro (dos hilos con una barrera de arranque) dan exactamente un `204` y un `404`, ningún `500`; (g) eliminar un registro no modifica ningún otro ingreso o gasto, categoría ni límite de presupuesto del usuario.
- [X] T042 [US3] Ampliar `web/tests/component/delete-transaction.test.tsx` (mismo archivo de T011): si la acción devuelve `{ status: "not-found" }` en el primer intento, el diálogo muestra la alerta "Este gasto ya no existe. Puede que lo hayas eliminado en otra pestaña." (o "Este ingreso …") con el enlace "Volver a la lista de gastos de {mes}" a `listHref`, y no revela nada de otra cuenta; si devuelve `{ status: "error", message }`, muestra "No pudimos eliminar el gasto. Sigue existiendo. Inténtalo de nuevo." y los botones se habilitan para reintentar; un `404` en un intento **posterior** al primero (dos llamadas) se trata como eliminado y navega a `listHref` con `deleted=1` (`useRouter().replace` simulado) sin mostrar error; dos clics seguidos en "Eliminar" llaman a la acción una sola vez. Depende de T011.

### Implementación de la historia 3

- [X] T043 [US3] Completar `web/src/components/forms/delete-transaction.tsx` (tarea T022): manejar el `DeleteResult` devuelto por la acción: `not-found` en el primer intento → alerta `Alert` `variant="warning"` dentro del diálogo, con el texto de [contracts/routes.md](contracts/routes.md) y un `Link` a `listHref` cuya etiqueta del mes es `formatMonthLabel(summary.transactionDate.slice(0, 7))` (de `web/src/lib/format/month.ts`), sin botón de reintentar; `not-found` cuando `attempts` ya es mayor que 1 → `useRouter().replace(\`${listHref}&deleted=1\`)` (research R7, FR-015); `error` → `Alert` `variant="error"` con el mensaje en español y los botones habilitados; el `useRef` impide enviar mientras hay un envío en curso (FR-012). Textos en español. Reemplaza la alerta genérica de T022 y hace pasar T042. Depende de T022 y T042.
- [X] T044 [US3] Ejecutar `./mvnw test -Dtest=DeleteTransactionIntegrationTest` en `backend-mi-bolsillo/`; debe pasar sin cambios de producción adicionales (el diseño de T014 y T032 ya lo garantiza). Si la prueba concurrente de (f) falla con un `500`, revisar que el borrado siga siendo una sola sentencia y no `findBy…` + `delete(entity)` (research R1). Depende de T041, T014 y T032.
- [X] T045 [US3] Añadir los escenarios de la historia 3 a `web/tests/e2e/delete-transaction.spec.ts` (mismo archivo de T025 y T039): dos pestañas con el mismo detalle de gasto: eliminar en la primera, y en la segunda confirmar y ver "Este gasto ya no existe." con el enlace a la lista; con una segunda cuenta, `/expenses/{id de la cuenta A}` muestra "No encontrado" y la acción tampoco puede borrarlo; doble clic rápido sobre "Eliminar" en la confirmación termina en la lista con "Gasto eliminado." y sin mensaje de error. Depende de T043 y T039.
- [X] T046 [US3] Checkpoint de la historia 3: en `web/` `npm run typecheck`, `npm run lint` y `npm test`; en `backend-mi-bolsillo/` `./mvnw test`; con backend y web levantados `npm run e2e -- delete-transaction.spec.ts`. Todo en verde.

**Checkpoint**: las tres historias funcionan de forma independiente.

---

## Phase 6: Polish y verificación final

**Propósito**: documentación, ajustes de comentarios y la verificación completa antes de integrar.

- [X] T047 [P] Actualizar `docs/casos_de_uso/CU-01_registrar_ingreso.puml` para incluir la eliminación de un ingreso (nuevo caso de uso "Eliminar ingreso" con su confirmación y el efecto en los totales; una nota con el flujo: abrir el detalle, "Eliminar", confirmar o cancelar, volver a "Mis ingresos" con el mensaje), respetando el estilo del archivo. Verificar que el PlantUML sigue siendo sintácticamente válido.
- [X] T048 [P] Actualizar `docs/casos_de_uso/CU-02_registrar_gasto.puml` igual para "Eliminar gasto", incluyendo la actualización del consumo del presupuesto y de la alerta de exceso.
- [X] T049 Ajustar los textos que dejaron de ser ciertos: el comentario de `web/src/components/list/transaction-list.tsx` ("No hay botón de borrado: la API todavía no lo ofrece") → "La lista no ofrece borrar; el borrado está en el detalle del movimiento", y en `web/tests/e2e/history-edit.spec.ts` el título del escenario ("…y sin borrado") y el comentario del paso 10, para que digan que **la lista** no ofrece borrar (la aserción sigue siendo válida y no cambia).
- [ ] T050 Verificación completa y registro: en `backend-mi-bolsillo/` `./mvnw test` (todo el backend, esquema `pruebas`); en `packages/api-client/` `npm run check`; en `web/` `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y, con backend y web levantados, `npm run e2e` completo. Recorrer a mano los escenarios 1 a 5 de [quickstart.md](quickstart.md) (incluido el aviso que no reaparece al recargar y el botón "atrás"). Escribir `specs/005-delete-income-expense/verification.md` con la línea base de T001, los resultados de cada comando, los criterios SC-001 a SC-006 comprobados (SC-001 con los tres pasos y el tiempo) y cualquier hallazgo. Depende de todas las tareas anteriores.

---

## Dependencias y orden de ejecución

### Entre fases

```text
Phase 1 (T001) → Phase 2 (T002 → T003) → Phase 3 (US1, MVP) → Phase 4 (US2) → Phase 5 (US3) → Phase 6
```

- **Foundational (T002, T003)** bloquea todo: sin el contrato y el cliente generado no compila la web ni se define el endpoint.
- **US1** introduce lo que comparten las historias: `ConfirmDialog` (T018), `DeletedNotice` (T019), `DeleteResult` (T020) y `DeleteTransaction` (T022). **US2** los reutiliza y solo agrega lo propio de ingresos.
- **US3** completa `DeleteTransaction` (T043) y ejercita el borrado de ambos tipos, así que va después de US1 y US2.
- **Polish** va al final; T047 y T048 no dependen del código y se pueden hacer en cualquier momento después de T003.

### Dentro de cada historia

1. Pruebas primero (deben fallar) → repositorio → servicio → controlador → comprobación del backend → web (acción → componente → páginas) → E2E → checkpoint.
2. Cada tarea de backend depende de la anterior (misma capa de módulo); las pruebas de backend y de web son de archivos distintos y van en paralelo.

### Oportunidades de paralelismo

- **US1**: T004 a T013 (diez pruebas, archivos distintos); T018, T019 y T020 (tres archivos nuevos y distintos).
- **US2**: T027 a T030 (cuatro pruebas de backend, archivos distintos). La parte web de US2 (T036 a T038) puede avanzar a la vez que el backend de US2 (T032 a T034) porque solo depende del cliente generado.
- **US1 y US2 entre sí**: tras T003, el backend de gastos (T014 a T016) y el de ingresos (T032 a T034) son archivos distintos y pueden ir en paralelo.
- **US3**: T041 es independiente de T042.
- **Polish**: T047 y T048.

Ejemplo de ejecución en paralelo de la historia 1:

```text
T004 ExpenseRepositoryTest      T005 ExpenseServiceTest        T006 ExpenseControllerTest
T007 ExpenseIntegrationTest     T008 BudgetIntegrationTest     T009 BalanceIntegrationTest
T010 confirm-dialog.test.tsx    T011 delete-transaction.test   T012 deleted-notice.test
T013 delete-actions.test.ts     →  luego T014 → T015 → T016    ||   T018 + T019 + T020
```

## Estrategia de implementación

1. **MVP primero**: Phase 1 + Phase 2 + Phase 3 (US1). Con eso el usuario ya puede eliminar un gasto con confirmación y ve el efecto en historial, totales y presupuesto. Detenerse y validar con el escenario 1 del quickstart.
2. **Entrega incremental**: US2 (ingresos) reutiliza todo lo de la web y solo agrega backend y dos páginas; después US3 endurece los casos de "no encontrado" y doble clic, y por último Polish.
3. **Orden de la constitución** en cada capa: contrato → backend → cliente → web → documentación; un commit por tarea o grupo coherente, con Conventional Commits en español (`feat(contracts): …`, `feat(backend): …`, `feat(web): …`, `docs: …`, `test: …`).
4. **No avanzar** a la siguiente historia con una prueba en rojo; si algo contradice el diseño, volver a [research.md](research.md) y no improvisar (en particular, no sustituir el borrado atómico de R1).

## Notas

- Total: 50 tareas. Por fase: Setup 1, Foundational 2, US1 23 (T004–T026), US2 14 (T027–T040), US3 6 (T041–T046), Polish 4 (T047–T050).
- Cobertura de la spec: FR-001 a FR-009 → T002, T014–T016, T032–T034, T041; FR-010 a FR-017 → T018–T024, T036–T038, T043; FR-018 → T047 y T048; SC-001 a SC-006 → T025, T039, T041, T045 y T050.
