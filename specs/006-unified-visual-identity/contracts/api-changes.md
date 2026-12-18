# Cambios al contrato de la API: ninguno

Esta funcionalidad es de presentación. **No cambia `contracts/openapi.yaml`** (la versión sigue en
`1.3.0`), ni `packages/api-client/`, ni el backend.

La web solo lee campos que ya existen en `BudgetStatus`:

| Campo | Uso en esta funcionalidad |
|-------|---------------------------|
| `limit` | `null` → estado "sin límite" |
| `usedPercentage` | `>= 80` y no superado → "por superarse"; menor → "dentro del límite" |
| `exceeded` | `true` → "superado" (manda sobre el porcentaje) |
| `alert` | texto exacto de la API; se sigue mostrando en el aviso "Presupuesto superado" |
| `spent` | se sigue mostrando como "Gastado en el mes" |

El umbral del 80 % se calcula en la web (FR-009, spec; Assumptions). No se añade ningún campo ni
regla de negocio al backend.

Como no hay cambio de contrato, no hay nada que versionar ni que regenerar (constitución, principio
II): el orden "contrato → backend → cliente → web" se reduce a "web".
