# Contratos de 002-categories-transactions

El contrato de esta funcionalidad vive en [`/contracts/openapi.yaml`](../../../contracts/openapi.yaml),
en la raíz del monorepo, porque la constitución (principio II) lo define como la única fuente de
verdad de la API compartida por backend, web y mobile.

Operaciones añadidas por esta spec (versión 1.1.0, cambio aditivo):

| Etiqueta | Operaciones |
|---|---|
| `Categories` | `listCategories`, `createCategory`, `getCategory`, `replaceCategory`, `updateCategory` |
| `Subcategories` | `listSubcategories`, `createSubcategory`, `getSubcategory`, `replaceSubcategory`, `updateSubcategory` |
| `Budget` | `getCategoryBudget` |
| `Incomes` | `listIncomes`, `createIncome`, `getIncome`, `replaceIncome`, `updateIncome` |
| `Expenses` | `listExpenses`, `createExpense`, `getExpense`, `replaceExpense`, `updateExpense` |

No se duplica el archivo aquí para que no existan dos copias que diverjan.
