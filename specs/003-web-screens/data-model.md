# Modelo de datos (Fase 1): Pantallas de la web

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Investigación**: [research.md](research.md)

La web **no define entidades de la API**. Categoría, subcategoría, ingreso, gasto, consumo de
presupuesto y página de historial se usan con los tipos generados desde
`contracts/openapi.yaml` (`packages/api-client/src/schema.d.ts`) y no se redeclaran a mano. Este
documento solo modela lo que existe en la web: la sesión, el estado de la URL, el estado de los
formularios, el catálogo de íconos y el error normalizado.

## 1. Tipos de la API que se usan (referencia, no redefinición)

Se importan con `import type { components } from "@api-client/schema"`.

| Uso en la web | Tipo generado (`components["schemas"][...]`) |
|---|---|
| Lista y detalle de categoría | `CategoryResponse` |
| Alta / reemplazo de categoría | `CategoryCreateRequest` / `CategoryUpdateRequest` |
| Lista y detalle de subcategoría | `SubcategoryResponse` |
| Alta / reemplazo de subcategoría | `SubcategoryRequest` |
| Ingreso | `IncomeResponse`, `IncomeRequest`, `IncomePage` |
| Gasto | `ExpenseResponse`, `ExpenseRequest`, `ExpensePage` |
| Consumo del presupuesto | `BudgetStatus` |
| Referencia a categoría/subcategoría dentro de un movimiento | `NamedReference` |
| Inicio de sesión, renovación, registro | `LoginRequest`/`LoginResponse`, `RefreshResponse`, `RegisterRequest`/`UserResponse` |
| Errores | `ProblemDetail`, `ValidationProblemDetail`, `FieldError` |
| Mes y tipo | `Month`, `CategoryType` |

`PATCH` y sus tipos (`*Patch`) no se usan: toda edición es `PUT` (ver `research.md` R6).

## 2. Sesión (cookies del servidor)

| Campo | Tipo | Origen | Reglas |
|---|---|---|---|
| `mb_access` | texto (JWT) | `LoginResponse.accessToken` o `RefreshResponse.accessToken` | `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en producción, `Max-Age = accessTokenExpiresIn − 60` |
| `mb_refresh` | texto (JWT) | `LoginResponse.refreshToken` | mismos atributos; `Max-Age = refreshTokenExpiresIn`, fijado solo al iniciar sesión y nunca reescrito |

Ningún dato de sesión se guarda en el navegador fuera de estas cookies, ni en variables de
módulo del servidor.

### Estados de la sesión y transiciones

```text
Anónima ──(login correcto)──────────────▶ Activa (mb_access + mb_refresh)
Activa  ──(mb_access vence)─────────────▶ Acceso vencido (solo mb_refresh)
Acceso vencido ──(renovación 200)───────▶ Activa (nuevo mb_access; mb_refresh intacta)
Acceso vencido ──(renovación 401)───────▶ Anónima  (reason=expired)
Acceso vencido ──(red caída / 5xx)──────▶ Acceso vencido (estado de error + Reintentar)
Activa ──(API responde 401 con acceso)──▶ Anónima  (reason=expired)
Activa / Acceso vencido ──(cerrar sesión)▶ Anónima
Activa ──(mb_refresh vence, 1 semana)───▶ Anónima  (la cookie desaparece)
```

El proxy y la capa de datos solo observan estos estados; no hay otro lugar donde se decida si
hay sesión.

## 3. Estado en la URL

| Parámetro | Pantallas | Regla de validación | Valor por defecto |
|---|---|---|---|
| `month` | `/incomes`, `/expenses`, `/budget` | Expresión del contrato `^(?!0000)\d{4}-(0[1-9]|1[0-2])$` | Mes actual en America/Bogota; si es inválido se ignora |
| `page` | `/incomes`, `/expenses` | Entero ≥ 0 y ≤ 21474836 (límites de `Page`) | `0`; si es inválido se ignora |
| `type` | `/categories` | `INCOME` o `EXPENSE`; otro valor equivale a "todas" | todas |
| `next` | `/login` | Ruta interna: empieza por `/`, no por `//` ni `/\`, sin esquema ni host | `/` |
| `reason` | `/login` | Solo `expired` | ninguno |
| `registered` | `/login` | Solo `1` | ninguno |
| `created` | `/categories`, `/categories/[categoryId]` | Solo `1`; muestra el aviso "Guardado" y no cambia datos | ninguno |

`size` no se expone: se usa el predeterminado de la API (20).

## 4. Estado de formularios

```text
FormState<TValues> {
  status:      "idle" | "success" | "error"
  values:      TValues            // lo enviado, para rellenar de nuevo (React 19 reinicia el form)
  fieldErrors: { [campo]: string } // de la validación local o de ValidationProblemDetail.errors
  formError:   string | null       // ProblemDetail.detail sin campo, o el mensaje genérico
  result:      objeto de la API | null   // recurso guardado (para el panel de confirmación)
  budget:      BudgetStatus | null       // solo gastos con límite (ExpenseResponse.budget)
}
```

- Los mensajes de `fieldErrors`/`formError` vienen de la API tal cual cuando existen (FR-031).
- `status: "success"` abre el panel de confirmación con enlace al mes donde quedó el registro.

### Reglas de validación local (espejo del contrato)

| Formulario | Campo | Regla (origen en el contrato) |
|---|---|---|
| Registro | `name` | 1 a 100 caracteres (`RegisterRequest`) |
| | `email` | formato de email, hasta 150 caracteres |
| | `password` | 8 a 72 caracteres y como máximo 72 bytes en UTF-8 |
| Inicio de sesión | `email`, `password` | `email` válido hasta 150; `password` no vacía |
| Categoría | `name` | 1 a 80 caracteres, sin espacios extremos |
| | `type` | `INCOME` o `EXPENSE` (solo al crear; después es de solo lectura) |
| | `icon` | obligatorio, identificador del catálogo |
| | `budgetLimit` | solo si `type = EXPENSE`; vacío = sin límite (`null`); valor > 0 con 10 enteros y 2 decimales |
| Subcategoría | `name` | 1 a 80 caracteres |
| | `icon` | opcional: identificador del catálogo o `null` |
| Ingreso / gasto | `categoryId` | obligatorio; categoría propia del tipo del formulario |
| | `subcategoryId` | opcional (`null`); debe ser de la categoría elegida |
| | `description` | 1 a 150 caracteres |
| | `amount` | > 0, hasta 10 dígitos enteros y 2 decimales (`Money`) |
| | `receiptMethod` / `paymentMethod` | 1 a 50 caracteres |
| | `transactionDate` | `AAAA-MM-DDTHH:mm` o `…:ss`, sin zona ni milisegundos; se envía con segundos |

## 5. Entrada del catálogo de íconos

```text
IconEntry {
  id:         string   // ^[a-z0-9-]{1,64}$, único; es el valor que se guarda en `icon`
  label:      string   // nombre en español para el selector y su búsqueda ("Comida", "Transporte")
  definition: { width: number, height: number, path: string }  // datos del trazo SVG
}
```

- Un `icon` recibido de la API que no esté en el catálogo se muestra con el ícono de reemplazo
  (`circle-question`); el valor no se altera ni se rechaza.
- El catálogo es un módulo estático: no depende de la sesión ni de la petición.

## 6. Error normalizado

```text
ApiProblem {
  kind:   "validation" | "business" | "conflict" | "not-found" | "unauthorized" | "unavailable" | "unknown"
  status: number | null
  detail: string                              // ProblemDetail.detail, o texto genérico en español
  fields: { field: string, message: string }[] // ValidationProblemDetail.errors, o []
}
```

| Respuesta | `kind` |
|---|---|
| `400` | `validation` |
| `401` | `unauthorized` |
| `404` | `not-found` |
| `409` | `conflict` |
| `422` | `business` |
| Red caída, tiempo agotado (10 s), `5xx`, cuerpo que no es `ProblemDetail` | `unavailable` / `unknown` con el mensaje "No pudimos comunicarnos con el servidor. Inténtalo de nuevo." |

Una respuesta `401` con acceso vigente termina la sesión (sección 2); `404` se muestra como la
pantalla "No encontrado", igual para un recurso ajeno que para uno inexistente (FR-027).

## 7. Fecha, mes y dinero

| Concepto | Representación | Reglas |
|---|---|---|
| Fecha y hora de un movimiento | texto `AAAA-MM-DDTHH:mm:ss` | Nunca se convierte a `Date`; se formatea cortando la cadena a `DD/MM/AAAA` más la hora; la spec 004 (FR-025) la muestra en 12 horas, `2:30 p. m.` |
| Ahora en Bogotá | texto `AAAA-MM-DDTHH:mm` | Calculado en el servidor con `Intl.DateTimeFormat` y zona `America/Bogota`, tras `connection()` |
| Mes | texto `AAAA-MM` | Coincide con el `month` de la API |
| Valor | número JSON (de la API) | Mostrado con `Intl.NumberFormat("es-CO")`, 2 decimales; escrito por el usuario como texto con `.` o `,` decimal |
| Porcentaje de presupuesto | número de la API (`usedPercentage`) | Se muestra tal cual, con 2 decimales; la web **no** lo calcula (FR-030) |
