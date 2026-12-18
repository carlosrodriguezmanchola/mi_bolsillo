# Modelo de datos: Eliminar un ingreso o un gasto

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Investigación**: [research.md](research.md)

## Resumen

**No hay cambios de esquema ni de entidades.** Esta funcionalidad solo borra filas de `incomes`
y `expenses`. No se agregan columnas, tablas, índices ni migraciones (el proyecto usa
`ddl-auto=update`, así que tampoco hay nada que aplicar al arrancar).

## Efecto sobre las entidades

| Entidad (tabla) | Efecto de eliminar |
|---|---|
| `Income` (`incomes`) | Se borra la fila. Nada la referencia: no hay llaves foráneas hacia `incomes`. |
| `Expense` (`expenses`) | Se borra la fila. Nada la referencia: no hay llaves foráneas hacia `expenses`. |
| `Category` (`categories`) | **Sin cambios.** El movimiento apunta a la categoría (`category_id`), no al revés, así que borrar el movimiento no toca la categoría ni su `budget_limit`. |
| `Subcategory` (`subcategories`) | **Sin cambios**, por el mismo motivo (`subcategory_id` está en el movimiento). |
| `User` (`users`) | **Sin cambios.** |

Las llaves foráneas de `incomes` y `expenses` salen de ellas (`user_id`, `category_id`,
`subcategory_id`); por eso un borrado no necesita borrado en cascada ni "desvincular" nada
(FR-007).

## Reglas

- **Propiedad**: solo se borra una fila cuyo `user_id` sea el del usuario autenticado. Se
  verifica en la propia sentencia de borrado (`where id = :id and user_id = :userId`), no en una
  comprobación aparte (research R1).
- **Permanencia**: el borrado es físico y definitivo (FR-001). No hay columna de "borrado" ni
  tabla de eliminados.
- **Idempotencia observable**: borrar el mismo registro por segunda vez no cambia datos y responde
  "no encontrado" (FR-006).

## Estado de un registro (ciclo de vida)

```text
        crear (POST)            modificar (PUT / PATCH)
  ──────────────────▶  EXISTE  ◀───────────────────────┐
                          │  └────────────────────────┘
                          │ eliminar (DELETE, 204)
                          ▼
                       NO EXISTE ── eliminar de nuevo (DELETE) ──▶ 404, sin cambios
```

No hay estado intermedio ni vuelta atrás (no hay papelera).

## Datos que se recalculan solos (no se guardan)

Estos valores se calculan con sumas en cada consulta, así que **no se actualizan**: se leen de
nuevo y ya no incluyen el registro.

| Dato | Quién lo calcula | Qué cambia al eliminar |
|---|---|---|
| Historial del mes (lista paginada) | `ExpenseService.history` / `IncomeService.history` | Un registro menos; `totalElements` y `totalPages` bajan si corresponde. |
| Total de ingresos, total de gastos, saldo del mes, saldo acumulado | `BalanceService` (sumas en `persistence/`) | Restan el valor del registro. |
| Consumo del presupuesto de la categoría y alerta de exceso | `BudgetService.statusFor` | Resta el valor del gasto en el mes de su fecha; la alerta desaparece si vuelve a quedar dentro del límite. |
| Línea de tiempo de la página de inicio | La web, con lo anterior | El registro ya no aparece. |

## Modelos de vista (web)

Tipos de interfaz, no de datos persistidos.

**Resumen para la confirmación** (`DeleteTransaction`, props):

| Campo | Origen | Uso |
|---|---|---|
| `kind` | `"income"` o `"expense"` | Elige la acción, los textos y la ruta de la lista. |
| `id` | `number`, de la ruta del detalle | Se enlaza a la Server Action. |
| `description` | `string`, del registro guardado | Se muestra en la confirmación. |
| `amount` | `number`, del registro guardado | Se muestra con `formatMoney`. |
| `transactionDate` | `string` `AAAA-MM-DDTHH:mm:ss`, del registro guardado | Se muestra con `formatDateTime`; su `slice(0, 7)` es el mes al que se vuelve. |

**Resultado de la Server Action** (`DeleteResult`, solo cuando **no** redirige):

| `status` | Cuándo | Qué hace la web |
|---|---|---|
| `"not-found"` | La API respondió `404` | Primer intento: mensaje "este registro ya no existe" + enlace a la lista. Intento posterior: se trata como borrado logrado (research R7). |
| `"error"` | Error de red, tiempo agotado o `5xx` | Mensaje en español y permite reintentar. |
| *(redirección)* | La API respondió `204` | `redirect` a la lista del mes con `deleted=1`. |

**Aviso de eliminado** (`DeletedNotice`): visible solo cuando la URL trae `deleted=1`; quita ese
parámetro del URL al montarse y se oculta solo.
