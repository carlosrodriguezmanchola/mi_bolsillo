# Data Model: Categorías, ingresos y gastos

**Feature**: `002-categories-transactions` | **Fecha**: 2026-12-02

Equivale a `categoria`, `subcategoria`, `ingreso` y `gasto` del MER. Todas las llaves primarias
son `id BIGINT` autogeneradas (`IDENTITY`). El esquema lo crean las entidades JPA. La forma de
las peticiones y respuestas está en [`/contracts/openapi.yaml`](../../contracts/openapi.yaml).

## Relaciones

```text
users 1 ──< categories 1 ──< subcategories
users 1 ──< incomes  >── 1 categories (INCOME)
users 1 ──< expenses >── 1 categories (EXPENSE)
subcategories 0..1 ──< incomes | expenses
```

## `categories` → entidad `Category` (módulo `category`)

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `id` | BIGINT | no | |
| `user_id` | BIGINT FK `users` | no | dueño; nunca llega en la petición |
| `name` | VARCHAR(80) | no | sin espacios extremos |
| `name_key` | VARCHAR(160) | no | técnica: `name` en minúsculas (research R10) |
| `type` | VARCHAR, enum `CategoryType` | no | `INCOME` o `EXPENSE`; inmutable |
| `icon` | VARCHAR(255) | no | referencia en texto del logo |
| `budget_limit` | NUMERIC(12,2) | sí | solo si `type = EXPENSE` |

- Única `uk_categories_user_type_name (user_id, type, name_key)`.

## `subcategories` → entidad `Subcategory` (módulo `category`)

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `id` | BIGINT | no | |
| `category_id` | BIGINT FK `categories` | no | inmutable; de ella hereda dueño y tipo |
| `name` | VARCHAR(80) | no | |
| `name_key` | VARCHAR(160) | no | técnica |
| `icon` | VARCHAR(255) | sí | en blanco se guarda como nulo |

- Única `uk_subcategories_category_name (category_id, name_key)`.
- No tiene `user_id`: toda consulta filtra por `category.user.id`.

## `incomes` → `Income` (módulo `income`) y `expenses` → `Expense` (módulo `expense`)

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `id` | BIGINT | no | desempata el orden del historial |
| `user_id` | BIGINT FK `users` | no | |
| `category_id` | BIGINT FK `categories` | no | del mismo usuario y del tipo correcto |
| `subcategory_id` | BIGINT FK `subcategories` | sí | de esa categoría |
| `description` | VARCHAR(150) | no | sin espacios extremos |
| `amount` | NUMERIC(12,2) | no | `BigDecimal`, > 0 |
| `transaction_date` | TIMESTAMP(0) | no | `LocalDateTime`, truncada a segundos |
| `receipt_method` (`incomes`) / `payment_method` (`expenses`) | VARCHAR(50) | no | texto libre |

- `idx_incomes_user_date` e `idx_expenses_user_date`: `(user_id, transaction_date, id)`.
- `idx_expenses_category_date`: `(category_id, transaction_date)`.

## Validaciones de entrada

| Campo | Regla | Código si falla |
|---|---|---|
| `name` (categoría, subcategoría) | obligatorio tras `strip`, ≤ 80 | 400 |
| `type` | `INCOME` o `EXPENSE` (texto) | 400 |
| `icon` de categoría | obligatorio tras `strip`, ≤ 255 | 400 |
| `icon` de subcategoría | opcional, ≤ 255; en blanco → nulo | 400 |
| `budgetLimit` | opcional, > 0, `@Digits(10, 2)` | 400 |
| `budgetLimit` en categoría `INCOME` | no permitido | 422 |
| `categoryId` | obligatorio, entero | 400 |
| `categoryId` inexistente o ajena | mismo mensaje en ambos casos | 422 |
| tipo de la categoría ≠ tipo del movimiento | | 422 |
| `subcategoryId` que no está en la categoría (o no existe, o es ajena) | un solo mensaje | 422 |
| `description` | obligatoria tras `strip`, ≤ 150 | 400 |
| `paymentMethod`, `receiptMethod` | obligatorio tras `strip`, ≤ 50 | 400 |
| `amount` | obligatorio, > 0, `@Digits(10, 2)` | 400 |
| `transactionDate` | obligatoria, formato estricto sin zona | 400 |
| `month` | `AAAA-MM`, año ≠ `0000` | 400 |
| `page`, `size` | 0–21 474 836; 1–100 | 400 |

## Valores calculados (no se guardan)

**Consumo del presupuesto** (`BudgetStatus`) de una categoría `EXPENSE` en un mes:

- `spent` = suma de `amount` de los gastos del usuario en la categoría con
  `from <= transaction_date < to` (0 si no hay).
- `usedPercentage` = `spent × 100 / budget_limit`, 2 decimales, `HALF_UP`; nulo sin límite.
- `exceeded` = hay límite y `spent > budget_limit`.
- `alert` = mensaje en español si `exceeded`; si no, nulo.

## Reglas de propiedad

Toda consulta y escritura filtra por el id del usuario autenticado (claim `sub` del token), que
viaja como argumento desde el controlador hasta el repositorio. Nunca se busca solo por `id`.

## Transiciones

No hay estados ni borrado. Inmutables: `categories.type`, `subcategories.category_id` y el
dueño de todo registro. Modificaciones simultáneas: prevalece la última (research R13).
