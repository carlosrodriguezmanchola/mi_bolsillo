# Modelo de datos (Fase 1): Página de inicio con la línea de tiempo del mes

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Investigación**: [research.md](research.md)

**Revisión 2026-12-11**: la feature ahora **sí cambia datos guardados**: `incomes` y `expenses`
ganan una columna de fecha y hora de registro. Además hay un resultado calculado de saldos (no se
guarda) y los modelos de vista de la web. Los nombres están en inglés (principio VI); los
comentarios y textos visibles, en español.

## 1. Cambios en los datos guardados (backend)

### `incomes` e `expenses`: columna `created_at`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `created_at` | `TIMESTAMP(0)` (precisión de segundos) | **Sí** | Se fija **una sola vez**, al crear el movimiento, con la hora de "ahora" en la zona de la aplicación (`America/Bogota` por defecto) truncada a segundos. No se modifica nunca (`updatable = false`). |

- **Nullable a propósito**: `ddl-auto=update` agrega la columna a tablas con filas y no puede
  hacerla `NOT NULL` sin valor por defecto. Las filas que ya existen quedan con `null` y **no se
  rellenan** (inventarían un dato, FR-023).
- **No entra en `IncomeRequest`/`ExpenseRequest`/`Patch`**: el cliente no la puede enviar ni
  cambiar (un campo desconocido en `PATCH` se rechaza con 400, como hoy).
- **Índices**: no se agrega ninguno por esta columna (no se filtra por ella). Para las sumas se
  confirman los índices `(user_id, transaction_date, id)` que ya existen en ambas tablas
  (`idx_incomes_user_date` e `idx_expenses_user_date`, spike B2).
- **Entidades**: `Income.createdAt` y `Expense.createdAt` (`LocalDateTime`, `@Column(name =
  "created_at", nullable = true, updatable = false, secondPrecision = 0)`), con su getter. El
  constructor recibe el valor; `update(...)` no lo toca.

### Qué no cambia

Usuarios, categorías, subcategorías, relaciones, restricciones y el resto de columnas de ingresos
y gastos. `docs/MER/` se actualiza con el atributo nuevo.

## 2. Resultado calculado: `BalanceResponse` (no se guarda)

Lo arma `BalanceService` con cuatro sumas y lo entrega `GET /api/v1/balance`. Es un `record` de
Java; el contrato lo describe en [contracts/api-changes.md](contracts/api-changes.md).

| Campo | Tipo | Regla |
|---|---|---|
| `month` | texto `AAAA-MM` | El mes calculado (el pedido, o el actual en la zona de la aplicación). |
| `incomeTotal` | `BigDecimal` escala 2 | Suma de ingresos del usuario con `transactionDate` en `[inicio del mes, inicio del mes siguiente)`; `0.00` si no hay. |
| `expenseTotal` | `BigDecimal` escala 2 | Igual, de gastos. |
| `monthBalance` | `BigDecimal` escala 2 | `incomeTotal − expenseTotal`; puede ser negativo. |
| `accumulatedBalance` | `BigDecimal` escala 2 | `(ingresos antes del mes − gastos antes del mes) + monthBalance`; es decir, ingresos menos gastos de todo el historial hasta el final del mes. Puede ser negativo. |

Reglas:

- **Sin tope de años**; los movimientos de meses posteriores al calculado no cuentan.
- **Coherencia**: `accumulatedBalance − monthBalance` es siempre el saldo de todo lo anterior al
  mes. Por construcción, el acumulado nunca contradice al saldo del mes.
- **Usuario**: solo se suman los movimientos del usuario del token. Un usuario sin movimientos
  recibe cuatro valores `0.00`.
- **Escala**: cada valor sale con exactamente dos decimales, sin pérdida de exactitud (JSON
  `number`, igual que `amount`).

## 3. Datos de entrada en la web (ya definidos en `contracts/openapi.yaml`)

| Esquema del contrato | Campos que usa esta feature |
|---|---|
| `IncomeResponse` | `id`, `category { id, name }`, `description`, `amount`, `transactionDate`, **`createdAt`** (nuevo) |
| `ExpenseResponse` | `id`, `category { id, name }`, `description`, `amount`, `transactionDate`, **`createdAt`** (nuevo) |
| `IncomePage` / `ExpensePage` | `content`, `totalPages`, `totalElements` |
| `CategoryResponse` | `id`, `icon` (solo para el ícono de la fila) |
| `BalanceResponse` (nuevo) | los cinco campos de la sección 2 |

El resto de campos (subcategoría, método de pago o de recepción, `budget`, `alert`) no se usan:
se consultan en el detalle.

## 4. Modelos de vista (web)

Se arman en memoria a partir de las respuestas y desaparecen al terminar la petición.

### Movement (movimiento)

| Campo | Tipo | Regla |
|---|---|---|
| `kind` | `"income" \| "expense"` | Según de qué lista viene. |
| `id` | entero | Identificador **dentro de su tipo**; no es único entre tipos. |
| `description` | texto | Tal como lo entrega la API. |
| `categoryId`, `categoryName` | entero, texto | De `category`. |
| `amount` | número | Valor de la API, solo para mostrarlo con `formatMoney`; **no se suma**. |
| `transactionDate` | texto `AAAA-MM-DDTHH:mm:ss` | Sin zona; **nunca pasa por `Date`**. |
| `createdAt` | texto `AAAA-MM-DDTHH:mm:ss` o `null` | Solo para desempatar el orden. |
| `day` | texto `AAAA-MM-DD` | `transactionDate.slice(0, 10)`. |
| `time` | texto, hora de 12 horas (`7:45 p. m.`) | `formatTime(transactionDate)` (FR-025). Solo para mostrar: el orden sale de `transactionDate`. |
| `href` | texto | `/incomes/{id}` o `/expenses/{id}`. |

Identidad dentro de la lista: `kind + id`. Una lectura de varias páginas deduplica por `kind + id`.

**Orden total de dos movimientos** (FR-024; de menor a mayor): `transactionDate` (comparación de
texto), luego `createdAt` (comparación de texto; `null` va antes que cualquier valor), luego
`kind` (ingreso antes que gasto) y luego `id` (menor primero).

### TimelineDay (día de la línea de tiempo)

| Campo | Tipo | Regla |
|---|---|---|
| `day` | `AAAA-MM-DD` | Un día del mes actual. |
| `isToday` | booleano | `day === today`, con `today` = parte de fecha de `getNowInBogota().dateTime`. |
| `movements` | `Movement[]` | Ordenados con el orden total de arriba; vacío solo si `isToday`. |

Reglas:

- Existe un `TimelineDay` por cada día del mes que tenga al menos un movimiento, **más** el día de
  hoy aunque no tenga (FR-008). Los demás días sin movimientos no existen.
- Los días van en orden cronológico ascendente; hoy queda en su lugar natural entre los
  anteriores y los posteriores.
- Un movimiento cuyo `day` no empiece con el mes pedido se descarta; **nunca** aparece un día de
  otro mes (FR-007).
- Un movimiento con fecha futura dentro del mes es un movimiento normal de un día posterior a hoy
  (FR-011). Un movimiento de hoy con hora posterior a la actual pertenece al día de hoy.
- `isEmpty` del mes = no hay ningún movimiento en la lista (FR-012); se calcula de la lista del
  mes, no de los totales.

### Estado del resumen (componente de cliente)

Dos estados, sin carga ni error propios, porque ambos saldos ya llegaron con la página:

```text
        elegir "Acumulado"
 month ───────────────────► accumulated
   ▲                              │
   └── elegir "Saldo del mes" ◄───┘
```

| Estado | Qué muestra |
|---|---|
| `month` | Ingresos, Gastos y **Saldo del mes** (`monthBalance`). Es el inicial y el que se restablece al ocultarse la página (research R7). |
| `accumulated` | Ingresos y Gastos del mes y **Saldo acumulado** (`accumulatedBalance`). |

## 5. Validaciones y reglas transversales

- **`month` del endpoint de saldos**: `^(?!0000)\d{4}-(0[1-9]|1[0-2])$` (el mismo patrón del
  contrato y de los historiales); si es inválido, 400 en español.
- **Fechas**: ninguna se convierte con `Date`, salvo para dar formato de etiqueta a un día o un
  mes ya construidos con `Date.UTC` y mostrados en UTC (mismo método que `formatMonthLabel`).
- **Dinero**: solo el backend suma y resta (`BigDecimal`); la web da formato.
- **Aislamiento**: toda consulta del backend filtra por el id del usuario del token; la web no
  guarda datos del usuario fuera de la petición.
