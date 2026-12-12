# Contrato de interfaz: rutas de la web

**Spec**: [../spec.md](../spec.md) | **Acciones**: [actions.md](actions.md) | **API**: `contracts/openapi.yaml`

Este documento es el contrato de la web con sus usuarios: qué rutas existen, cuáles son
públicas, qué parámetros leen y qué operaciones del contrato de la API usa cada una (por
`operationId`). No define rutas ni formas de datos de la API: esas viven solo en
`contracts/openapi.yaml`. Todas las rutas y archivos están en inglés (principio VI); los textos
visibles están en español.

**Regla general (principio IV)**: toda ruta es **privada por defecto**. Solo `/login` y
`/register` son públicas, y ambas redirigen a `/` si ya hay sesión. El menú de navegación
(Categorías, Ingresos, Gastos, Presupuesto, Cerrar sesión) está en el layout privado y por tanto
en todas las pantallas privadas (FR-007).

## Pantallas

| Ruta | Acceso | Parámetros de URL | Operaciones de la API | Acciones (ver actions.md) |
|---|---|---|---|---|
| `/login` | pública | `next`, `reason=expired`, `registered=1` | — | `loginAction` |
| `/register` | pública | — | — | `registerAction` |
| `/` | privada | — | los ingresos, gastos y saldos del mes: ver la spec 004, [`../../004-web-home-timeline/contracts/routes.md`](../../004-web-home-timeline/contracts/routes.md) (antes: solo el menú, sin datos propios) | `logoutAction` (en el menú) |
| `/categories` | privada | `type` (`INCOME`/`EXPENSE`) | `listCategories` | — |
| `/categories/new` | privada | — | — | `createCategoryAction` |
| `/categories/[categoryId]` | privada | — | `getCategory`, `listSubcategories` | `updateCategoryAction` |
| `/categories/[categoryId]/subcategories/new` | privada | — | `getCategory` | `createSubcategoryAction` |
| `/categories/[categoryId]/subcategories/[subcategoryId]` | privada | — | `getCategory`, `getSubcategory` | `updateSubcategoryAction` |
| `/incomes` | privada | `month`, `page` | `listIncomes` | — |
| `/incomes/new` | privada | — | `listCategories(type=INCOME)` | `createIncomeAction` |
| `/incomes/[incomeId]` | privada | — | `getIncome`, `listCategories(type=INCOME)`, `listSubcategories` | `updateIncomeAction` |
| `/expenses` | privada | `month`, `page` | `listExpenses` | — |
| `/expenses/new` | privada | — | `listCategories(type=EXPENSE)` | `createExpenseAction` |
| `/expenses/[expenseId]` | privada | — | `getExpense`, `listCategories(type=EXPENSE)`, `listSubcategories` | `updateExpenseAction` |
| `/budget` | privada | `month` | `listCategories(type=EXPENSE)`, `getCategoryBudget` (una por categoría) | — |

Notas:

- **Detalle y edición son la misma pantalla** (`/incomes/[id]`, `/expenses/[id]`,
  `/categories/[id]`, subcategoría): muestra todos los campos en un formulario ya rellenado y
  guarda con `PUT`. Un identificador inexistente o ajeno muestra la pantalla "No encontrado"
  (`404` de la API, igual en ambos casos, FR-027).
- **Subcategorías**: la lista vive dentro del detalle de la categoría, ordenada como la entrega
  la API (nombre, sin distinguir mayúsculas), con enlaces a su creación y edición.
- **Historiales** (`/incomes`, `/expenses`): del más reciente al más antiguo según la API; mes
  actual por defecto; el selector de mes y la paginación cambian `month`/`page` en la URL
  (`research.md` R8). Cada elemento enlaza a su pantalla de detalle.
- **Resumen de presupuesto** (`/budget`): una fila por categoría de gasto con lo gastado del
  mes; con límite añade límite, porcentaje y, si `exceeded`, el texto de `alert`.
  Una consulta fallida se muestra en su fila con "Reintentar" sin tumbar la página.
- **Después de crear** un ingreso o gasto el usuario permanece en `/…/new`: ve el panel de
  confirmación (con el mes donde quedó y un enlace a `/…?month=<ese mes>`) y, en gastos con
  límite, el consumo y la alerta de `ExpenseResponse.budget`. Después de **crear** una categoría o
  subcategoría, vuelve a su lista con un aviso de confirmación.
- **Orden en los selectores** (CHK008): categorías y subcategorías van por nombre, sin
  distinguir mayúsculas, que es el orden en que las entrega la API; no se reordenan en la web.
- **Cambio de categoría en un formulario de movimiento**: la subcategoría elegida se vacía y se
  muestra el aviso "La subcategoría se quitó porque pertenece a otra categoría". Solo se ofrecen
  categorías del tipo del formulario (US3-4).
- **Sin sesión no hay datos**: ninguna ruta privada devuelve contenido de datos antes de
  comprobar la sesión (SC-005).
- **Fuera de alcance**: no existe ninguna ruta, botón ni acción para borrar, para consultar el
  balance ni para cambiar el tipo de una categoría o la categoría padre de una subcategoría
  (FR-028).

## Route Handler (punto de entrada público, protegido por sesión)

| Método y ruta | Uso | Respuestas |
|---|---|---|
| `GET /api/categories/[categoryId]/subcategories` | Cargar las subcategorías al cambiar la categoría en un formulario de movimiento (`listSubcategories`) | `200` con `[{ "id": number, "name": string }]`; `400` si `categoryId` no es un entero positivo; `401` `{ "detail": string }` sin sesión; `404`/`unavailable` con el mensaje de la API o el genérico |

- Verifica la sesión por su cuenta (`requireSession()`), no se apoya en el proxy.
- Nunca expone el token ni la respuesta completa de la API: solo `id` y `name`.
- Envía `Cache-Control: no-store`.
- Es el único Route Handler. La renovación del acceso no tiene ruta propia: la hace el proxy
  (`research.md` R3).

## Proxy (`src/proxy.ts`)

| Condición | Resultado |
|---|---|
| Archivos estáticos (`/_next/*`, favicon, archivos con extensión) | no se procesan (`matcher`) |
| `GET /login?reason=expired` (sin `next-action`) | borra `mb_access` y `mb_refresh` y deja pasar |
| Ruta pública con `mb_refresh` (sin `next-action`) | redirige (303) a `/` |
| Ruta pública con `next-action` (envío de `loginAction` o `registerAction`) | deja pasar sin tocar cookies ni redirigir |
| Ruta privada sin `mb_refresh` | redirige (303) a `/login?next=<ruta y consulta>`; si es una Server Action, deja pasar; si es `/api/*`, responde `401` JSON |
| Ruta privada con `mb_refresh` y sin `mb_access` | llama `refreshToken`; `200` → guarda el nuevo `mb_access` y sigue; `401` → redirige a `/login?reason=expired&next=…`; red/`5xx` → sigue sin sesión renovada |
| Ruta privada con `mb_access` | deja pasar |
| Toda ruta privada que pasa | sobrescribe la cabecera de petición `x-mb-path` con la ruta y la consulta actuales (la usa `requireSession()` para armar `next`) |
