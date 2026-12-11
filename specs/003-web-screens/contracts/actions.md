# Contrato de interfaz: acciones del servidor y estado de formularios

**Spec**: [../spec.md](../spec.md) | **Rutas**: [routes.md](routes.md) | **API**: `contracts/openapi.yaml`

Todas las escrituras de la web son **Server Actions** (`"use server"`, `src/actions/`).
Cada acción es un punto de entrada público, así que **empieza por `requireSession()`** (salvo
`loginAction` y `registerAction`, que son públicas) y valida sus datos de nuevo aunque el
cliente ya lo haya hecho (`server-auth-actions`).

## Forma común del resultado

```text
FormState<TValues> {
  status:      "idle" | "success" | "error"
  values:      TValues
  fieldErrors: { [campo: string]: string }
  formError:   string | null
  result:      recurso guardado | null
  budget:      BudgetStatus | null          // solo gastos con límite
}
```

Las acciones se usan con `useActionState(action, initialState)`. Los parámetros de la ruta
(`categoryId`, `incomeId`, …) llegan con `action.bind(null, id)`, no en campos ocultos.

## Acciones

| Acción | Operación de la API | Éxito | Refresca (`revalidatePath`) |
|---|---|---|---|
| `registerAction` | `register` | redirige a `/login?registered=1` | — |
| `loginAction` | `login` | escribe `mb_access` y `mb_refresh` y redirige a `next` (seguro) o `/` | — |
| `logoutAction` | — (no existe en el contrato) | borra ambas cookies y redirige a `/login` | — |
| `createCategoryAction` | `createCategory` | redirige a `/categories?created=1` | `/categories` |
| `updateCategoryAction(categoryId)` | `replaceCategory` (`PUT`) | `status: "success"` en la misma pantalla | `/categories`, `/categories/[id]`, `/budget` |
| `createSubcategoryAction(categoryId)` | `createSubcategory` | redirige a `/categories/[id]?created=1` | `/categories/[id]` |
| `updateSubcategoryAction(categoryId, subcategoryId)` | `replaceSubcategory` (`PUT`) | `status: "success"` | `/categories/[id]` |
| `createIncomeAction` | `createIncome` | `status: "success"`, `result` con el ingreso | `/incomes` |
| `updateIncomeAction(incomeId)` | `replaceIncome` (`PUT`) | `status: "success"` | `/incomes` |
| `createExpenseAction` | `createExpense` | `status: "success"`, `result` y `budget` | `/expenses`, `/budget` |
| `updateExpenseAction(expenseId)` | `replaceExpense` (`PUT`) | `status: "success"`, `budget` | `/expenses`, `/budget` |

### Cuerpos enviados (siempre completos, `PUT` reemplaza)

El contrato dice que `PUT` deja vacío un campo opcional omitido. Por eso las acciones de edición
**siempre** construyen el cuerpo completo:

| Cuerpo | Campos obligatorios | Campos opcionales: se envían siempre |
|---|---|---|
| `CategoryUpdateRequest` | `name`, `icon` | `budgetLimit` (número o `null`; para categorías de ingreso siempre `null`/ausente y el campo no se muestra) |
| `SubcategoryRequest` | `name` | `icon` (identificador o `null`) |
| `IncomeRequest` | `categoryId`, `description`, `amount`, `receiptMethod`, `transactionDate` | `subcategoryId` (número o `null`) |
| `ExpenseRequest` | `categoryId`, `description`, `amount`, `paymentMethod`, `transactionDate` | `subcategoryId` (número o `null`) |

`transactionDate` se envía como `AAAA-MM-DDTHH:mm:ss` (el valor del campo más `:00`), sin zona
ni milisegundos. `amount` se envía como número JSON.

## Orden de trabajo de cada acción

1. `requireSession()` (acciones privadas). Sin sesión: `redirect("/login?next=…")`.
2. Validar con el validador compartido (`lib/validation`). Si hay errores: `status: "error"`,
   `fieldErrors` y `values`, **sin llamar a la API**.
3. Llamar al backend con el cliente generado (`Authorization: Bearer <mb_access>`, tiempo
   máximo de 10 s).
4. `2xx`: construir `success`/`result`/`budget`, `revalidatePath` y redirigir si la tabla lo indica.
5. Error: normalizar a `ApiProblem` y devolver `status: "error"`:
   - `400`/`422` con `errors[]`: cada `{field, message}` va a `fieldErrors[field]` si el campo
     existe en el formulario; si no, a `formError`. El `detail` se usa como `formError` cuando no
     hay `errors`.
   - `409`: `formError`/`fieldErrors.name` con el `detail` de la API.
   - `401` con acceso presente: termina la sesión (`redirect("/login?reason=expired&next=…")`).
   - `404`: `formError` con el `detail` de la API (para recurso ajeno o inexistente).
   - Red caída, tiempo agotado, `5xx` o cuerpo ilegible: `formError` = "No pudimos comunicarnos
     con el servidor. Inténtalo de nuevo." Para una **creación** que agotó el tiempo se añade
     "Antes de reintentar, revisa el historial: es posible que se haya guardado."

Los mensajes de la API (`detail`, `errors[].message`) se devuelven **sin traducir ni
reemplazar** (FR-031). Los textos propios de la web (genéricos, etiquetas, confirmaciones) están
en español.

## Cómo se arma `next` desde dentro de la aplicación

`requireSession()` y la capa de datos (cuando la API responde `401` con acceso presente) no
conocen la URL actual por sí solos. Leen la cabecera de petición `x-mb-path` (ruta y consulta)
que `src/proxy.ts` escribe en cada petición privada y reenvía (`research.md` R3), y redirigen a
`/login?next=<esa ruta>` (o `/login?reason=expired&next=…` si la causa es un `401`). En un
Server Action la cabecera lleva la URL de la página que contiene el formulario. Si falta, `next`
queda en `/`. Todo valor pasa por `safeNext` antes de usarse.

## `next` seguro (redirección posterior al inicio de sesión)

`safeNext(value)` devuelve `value` solo si cumple todo lo siguiente; si no, devuelve `/`:

- es una cadena que empieza por exactamente una `/`;
- no empieza por `//` ni por `/\`;
- no contiene esquema ni host (`:`, antes de la primera `/` después de la raíz) ni caracteres de
  control;
- no empieza por `/login` ni `/register`.

## Cookies de sesión (`lib/session/`)

| Función | Qué hace |
|---|---|
| `setSessionCookies(login: LoginResponse)` | Escribe `mb_access` (`Max-Age = accessTokenExpiresIn − 60`) y `mb_refresh` (`Max-Age = refreshTokenExpiresIn`) |
| `clearSessionCookies()` | Borra ambas |
| `getAccessToken()` | Lee `mb_access` (con `React.cache`); solo importable desde el servidor (`import "server-only"`) |
| `requireSession()` | Devuelve el token de acceso o redirige a `/login?next=<ruta actual>` (acciones y páginas) / responde `401` (Route Handler). La ruta actual sale de la cabecera `x-mb-path` que escribe el proxy (siempre sobrescrita) y pasa por `safeNext` |

Los tokens nunca se pasan como props a componentes de cliente, nunca se escriben en registros ni
en URLs, y ningún módulo del servidor los guarda en variables globales.
