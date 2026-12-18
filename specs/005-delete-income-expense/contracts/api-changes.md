# Contrato de interfaz: cambios a la API (`contracts/openapi.yaml`)

**Spec**: [../spec.md](../spec.md) | **Plan**: [../plan.md](../plan.md) | **Datos**: [../data-model.md](../data-model.md)

Este documento describe **qué se agrega** a `contracts/openapi.yaml`. El archivo OpenAPI sigue
siendo la fuente de verdad (constitución, principio II): estos cambios se aplican **primero** al
contrato, después al backend y luego se regenera el cliente de la web. Todos los cambios son
**aditivos**: ninguna operación ni esquema existente cambia, así que ningún cliente (la web de las
specs 003 y 004, la app móvil) deja de funcionar.

## 1. Versión y descripción general

- `info.version`: `1.2.0` → `1.3.0` (versión menor: se agregan operaciones).
- `info.description`: en el párrafo que lista las specs cubiertas, agregar la eliminación de
  ingresos y gastos (spec `005-delete-income-expense`). La frase "Un recurso de otro usuario se
  responde igual que uno inexistente" ya cubre el aislamiento y no cambia.

## 2. Operación nueva: `DELETE /api/v1/incomes/{incomeId}`

Va dentro del bloque `/api/v1/incomes/{incomeId}`, que ya declara el parámetro de ruta
`IncomeId`.

| Propiedad | Valor |
|---|---|
| `operationId` | `deleteIncome` |
| Etiqueta | `Incomes` |
| Resumen | Eliminar un ingreso |
| Seguridad | `bearerAuth` (la de todo `/api/v1` salvo `Auth`) |
| Cuerpo | No lleva |

Descripción de la operación: *Elimina de forma permanente un ingreso del usuario autenticado. No
se puede deshacer. El ingreso deja de contar en el historial, en los totales y en los saldos. No
elimina su categoría ni su subcategoría. Un ingreso de otro usuario, inexistente o ya eliminado se
responde igual: `404`.*

| Código | Respuesta |
|---|---|
| `204` | Ingreso eliminado. Sin cuerpo. |
| `400` | `$ref: '#/components/responses/ValidationError'` (el identificador no es un número) |
| `401` | `$ref: '#/components/responses/Unauthorized'` |
| `404` | `$ref: '#/components/responses/NotFound'` (ajeno, inexistente o ya eliminado: la misma respuesta) |

## 3. Operación nueva: `DELETE /api/v1/expenses/{expenseId}`

Va dentro del bloque `/api/v1/expenses/{expenseId}`, que ya declara `ExpenseId`.

| Propiedad | Valor |
|---|---|
| `operationId` | `deleteExpense` |
| Etiqueta | `Expenses` |
| Resumen | Eliminar un gasto |
| Seguridad | `bearerAuth` |
| Cuerpo | No lleva |

Descripción de la operación: *Elimina de forma permanente un gasto del usuario autenticado. No se
puede deshacer. El gasto deja de contar en el historial, en los totales y en los saldos y, si su
categoría tiene límite, en el consumo del presupuesto del mes de su fecha (la alerta de
presupuesto excedido se recalcula sin él). No elimina su categoría ni su subcategoría. Un gasto
de otro usuario, inexistente o ya eliminado se responde igual: `404`.*

| Código | Respuesta |
|---|---|
| `204` | Gasto eliminado. Sin cuerpo. |
| `400` | `$ref: '#/components/responses/ValidationError'` |
| `401` | `$ref: '#/components/responses/Unauthorized'` |
| `404` | `$ref: '#/components/responses/NotFound'` |

## 4. Fragmento de referencia (YAML)

Se inserta al final de cada bloque de ruta, después de `patch`:

```yaml
    delete:
      tags: [Expenses]
      operationId: deleteExpense
      summary: Eliminar un gasto
      description: >-
        Elimina de forma permanente un gasto del usuario autenticado. No se puede deshacer...
      responses:
        '204':
          description: Gasto eliminado.
        '400':
          $ref: '#/components/responses/ValidationError'
        '401':
          $ref: '#/components/responses/Unauthorized'
        '404':
          $ref: '#/components/responses/NotFound'
```

(El de ingresos es igual con `Incomes`, `deleteIncome`, "ingreso" y sin la mención al
presupuesto.)

## 5. Qué no cambia

- `components/schemas`: no se agrega ningún esquema; `204` no tiene cuerpo.
- `components/responses`: se reutilizan `ValidationError`, `Unauthorized` y `NotFound`.
- Ninguna ruta existente, parámetro, respuesta ni versión de esquema.

## 6. Cliente generado

Tras editar el contrato: `npm run generate` en `packages/api-client` actualiza `src/schema.d.ts`
(aparecen `deleteIncome` y `deleteExpense` en `paths` y `operations`); `npm run check` debe
pasar. La web llama a `client.DELETE("/api/v1/expenses/{expenseId}", { params: { path: { expenseId } } })`
y su equivalente de ingresos; no se escriben tipos ni rutas a mano.

## 7. Verificación del contrato

Las pruebas de integración del backend fijan lo que este contrato promete (principio V; hoy no
existe una validación automática de las respuestas contra `openapi.yaml`, y esta spec no la
añade): `DELETE` de un registro propio responde `204` sin cuerpo; uno ajeno, inexistente o ya
borrado responde `404` con `application/problem+json` y el mismo `detail`; una ruta con un
identificador no numérico responde `400`; sin token responde `401`.
