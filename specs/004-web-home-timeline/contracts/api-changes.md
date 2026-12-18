# Contrato de interfaz: cambios a la API (`contracts/openapi.yaml`)

**Spec**: [../spec.md](../spec.md) | **Plan**: [../plan.md](../plan.md) | **Datos**: [../data-model.md](../data-model.md)

Este documento describe **qué se agrega** a `contracts/openapi.yaml`. El archivo OpenAPI sigue
siendo la fuente de verdad (constitución, principio II): estos cambios se aplican **primero** al
contrato, después al backend y luego se regenera el cliente de la web. Todos los cambios son
**aditivos**: ningún cliente existente (la web de la spec 003, la app móvil) deja de funcionar.

La versión del contrato pasa de `1.1.0` a `1.2.0`, y la descripción general suma esta spec
(`004-web-home-timeline`).

## 1. Etiqueta nueva

```yaml
tags:
  - name: Balance
    description: Totales y saldos de un mes (spec 004-web-home-timeline)
```

## 2. Operación nueva: `GET /api/v1/balance`

| Propiedad | Valor |
|---|---|
| `operationId` | `getBalance` |
| Etiqueta | `Balance` |
| Resumen | Totales y saldos de un mes |
| Seguridad | `bearerAuth` (como el resto de `/api/v1`, excepto `Auth`) |
| Parámetros | `month` (consulta, opcional): `$ref: '#/components/parameters/Month'` |

Descripción de la operación: *Total de ingresos, total de gastos y saldo del mes, y saldo
acumulado de todo el historial hasta el final de ese mes. Solo cuenta los movimientos del usuario
autenticado. Si se omite `month`, el mes actual en la zona de la aplicación.*

| Código | Respuesta |
|---|---|
| `200` | `BalanceResponse` (`application/json`) |
| `400` | `$ref: '#/components/responses/ValidationError'` (mes con formato inválido; mensaje en español) |
| `401` | `$ref: '#/components/responses/Unauthorized'` |

## 3. Esquema nuevo: `BalanceResponse`

```yaml
BalanceResponse:
  type: object
  required: [month, incomeTotal, expenseTotal, monthBalance, accumulatedBalance]
  properties:
    month:
      $ref: '#/components/schemas/Month'
    incomeTotal:
      type: number
      minimum: 0
      description: Suma de los ingresos con fecha dentro del mes. `0` si no hay.
      example: 3000000.00
    expenseTotal:
      type: number
      minimum: 0
      description: Suma de los gastos con fecha dentro del mes. `0` si no hay.
      example: 1250500.00
    monthBalance:
      type: number
      description: '`incomeTotal` menos `expenseTotal`. Puede ser negativo.'
      example: 1749500.00
    accumulatedBalance:
      type: number
      description: |
        Ingresos menos gastos de todos los movimientos del usuario hasta el final del mes
        indicado, sin límite de años. No cuenta los de meses posteriores. Puede ser negativo.
      example: 8200000.50
```

Notas:

- Los valores son dinero con exactamente dos decimales (`BigDecimal` de escala 2 en el backend),
  igual que `amount`. No se usa `Money` porque ese esquema exige un valor mayor que cero.
- `monthBalance = incomeTotal − expenseTotal` y `accumulatedBalance − monthBalance` es el saldo
  de todo lo anterior al mes; el acumulado no contradice nunca al saldo del mes.

## 4. Campo nuevo en `IncomeResponse` y `ExpenseResponse`

```yaml
createdAt:
  description: |
    Fecha y hora local (sin zona horaria) en que se registró el movimiento. Nunca cambia al
    modificarlo. Los movimientos registrados antes de que existiera este dato vienen en `null`.
  oneOf:
    - $ref: '#/components/schemas/TransactionDate'
    - type: 'null'
```

- **No se agrega a `required`**: es opcional y anulable, para que los clientes ya generados y las
  respuestas de versiones anteriores sigan siendo válidas.
- **No se agrega a `IncomeRequest`, `ExpenseRequest`, `IncomePatch` ni `ExpensePatch`**: no se
  puede enviar ni modificar. Como los `Patch` ya declaran `additionalProperties: false`, enviar
  `createdAt` se rechaza con 400, igual que cualquier campo no modificable.
- **Orden de los historiales**: no cambia (del más reciente al más antiguo, y a igual fecha y
  hora, el último registrado primero, por `id`).

## 5. Cliente generado

Tras editar el contrato se ejecuta `npm run generate` en `packages/api-client`, que regenera
`src/schema.d.ts` (no se edita a mano), y `npm run check`. La web usa los tipos nuevos
(`BalanceResponse`, `createdAt: string | null`) desde ese archivo.

## 6. Validación del cambio

- El contrato debe seguir siendo OpenAPI 3.1 válido (la comprobación que ya usa el repositorio).
- Una prueba de integración del backend comprueba que `GET /api/v1/balance`, y las respuestas de
  ingresos y gastos con `createdAt`, cumplen este contrato (principio V).
- `docs/`: se actualiza el MER con el atributo de fecha de registro de `ingreso` y `gasto`.
