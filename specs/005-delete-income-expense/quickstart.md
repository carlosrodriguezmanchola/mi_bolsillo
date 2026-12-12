# Guía de validación (Fase 1): Eliminar un ingreso o un gasto

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Contratos**: [contracts/api-changes.md](contracts/api-changes.md) y [contracts/routes.md](contracts/routes.md)

Guía para comprobar de punta a punta cada historia contra el backend real. No contiene código de
implementación. Para levantar el backend, generar el cliente y arrancar la web sigue
[../003-web-screens/quickstart.md](../003-web-screens/quickstart.md) (secciones 1 y 2).

> En esta máquina PowerShell tiene los scripts deshabilitados: `npm` puede fallar por
> `npm.ps1`. Usa Git Bash (`npm …`) o PowerShell con `npm.cmd …`.

## Requisitos

- Contrato actualizado (`contracts/openapi.yaml` en `1.3.0`), backend con esta feature aplicada,
  cliente regenerado (`npm run generate` y `npm run check` en `packages/api-client`) y web en
  `http://localhost:3000`.
- Dos cuentas nuevas, **A** y **B**, cada una con una categoría de ingreso ("Salario") y una de
  gasto ("Comida"). La cuenta A con límite de presupuesto de 500.000,00 en "Comida" y una
  subcategoría "Almuerzos".
- Base `mi_bolsillo` con el esquema aparte `pruebas` para las pruebas, como indica
  `backend-mi-bolsillo/CLAUDE.md`; no se crea otra base.

## Datos de partida (cuenta A, mes actual)

| Tipo | Descripción | Valor | Categoría |
|---|---|---|---|
| Gasto | Mercado | 100.000,00 | Comida / Almuerzos |
| Gasto | Cena | 350.000,00 | Comida |
| Gasto | Duplicado | 100.000,00 | Comida |
| Ingreso | Pago mensual | 3.000.000,00 | Salario |
| Gasto | Tiquete (mes anterior) | 20.000,00 | Comida |

Antes de eliminar, el consumo de "Comida" del mes actual es 550.000,00 (110 %, con alerta de
presupuesto excedido).

## Escenarios

### 1. Eliminar un gasto (US1)

1. Abrir el detalle de "Duplicado" (`/expenses/{id}`) y pulsar **Eliminar gasto**.
2. Comprobar que la confirmación muestra "Duplicado", "100.000,00" y su fecha y hora, y el aviso
   "Esta acción no se puede deshacer.".
3. Pulsar **Cancelar** (y repetir con `Escape` y con clic fuera): el diálogo se cierra, sigue el
   detalle y `/expenses` todavía lista "Duplicado".
4. Volver a abrir la confirmación y pulsar **Eliminar**.
5. Esperado: la web va a `/expenses?month=AAAA-MM` (mes del gasto) con el aviso "Gasto
   eliminado."; "Duplicado" ya no está en la lista; el contador baja de 3 a 2 registros.
6. Recargar la lista: el aviso **no** reaparece y la dirección ya no lleva `deleted`.
7. Presupuesto (`/budget`): consumo de "Comida" = 450.000,00 (90 %), sin alerta de exceso.
8. Inicio (`/`): total de gastos y saldo del mes sin los 100.000,00; "Duplicado" no está en la
   línea de tiempo.
9. Botón **atrás** del navegador: no vuelve al detalle eliminado.

### 2. Eliminar un ingreso (US2)

1. Abrir el detalle de "Pago mensual", **Eliminar ingreso**, confirmar.
2. Esperado: `/incomes?month=…` con "Ingreso eliminado."; el mes muestra el mensaje de que no hay
   ingresos; en `/` el total de ingresos del mes es 0,00 y el saldo baja en 3.000.000,00.
3. La categoría "Salario" y sus subcategorías siguen en `/categories`.

### 3. Mes del registro (aclaración)

1. Eliminar "Tiquete (mes anterior)" desde su detalle.
2. Esperado: la lista que se abre es la del **mes anterior** (no la del mes actual).

### 4. Registro que ya no existe o es ajeno (US3)

1. Abrir el detalle de un gasto en dos pestañas; eliminarlo en la primera.
2. En la segunda, pulsar **Eliminar gasto** y confirmar: el diálogo muestra "Este gasto ya no
   existe…" con el enlace a la lista, sin pantalla de error técnico.
3. Con la sesión de **B**, abrir `/expenses/{id de un gasto de A}`: pantalla "No encontrado". Con
   la API, `DELETE /api/v1/expenses/{id de A}` con el token de B responde `404` con el mismo
   `detail` que un id inexistente; el gasto de A sigue existiendo.
4. Doble clic rápido sobre **Eliminar** en la confirmación: termina en la lista con "Gasto
   eliminado." (no con un error) y no hay respuesta `500` en el backend.

### 5. Con la API (contrato)

| Petición | Esperado |
|---|---|
| `DELETE /api/v1/expenses/{id propio}` | `204`, sin cuerpo |
| La misma, otra vez | `404`, `application/problem+json`, `detail` "El gasto no existe." |
| `DELETE /api/v1/expenses/{id de otra cuenta}` | `404`, **el mismo** cuerpo que el anterior |
| `DELETE /api/v1/expenses/999999` | `404`, el mismo cuerpo |
| `DELETE /api/v1/expenses/abc` | `400` |
| `DELETE /api/v1/expenses/{id}` sin token | `401` |
| Los mismos para `/api/v1/incomes/{id}` | Igual, con "El ingreso no existe." |
| Dos `DELETE` simultáneos del mismo id | Un `204` y un `404`; ninguno `500` |

## Pruebas automáticas

Backend (`backend-mi-bolsillo`, con `JAVA_HOME` de un JDK 25 y el esquema `pruebas`):

```text
./mvnw test
```

Debe incluir en verde las pruebas nuevas de eliminación de `income` y `expense` (servicio,
repositorio, controlador e integración, incluida la de dos peticiones simultáneas y la de 50
repeticiones de "borrar dos veces") y que el eliminado deja de contar en saldos y presupuesto.

Contrato y cliente (`packages/api-client`):

```text
npm run check
```

Web (`web/`):

```text
npm run typecheck
npm run lint
npm test
npm run build
npm run e2e -- delete-transaction.spec.ts
```

El E2E exige backend y web levantados. Debe cubrir: cancelar con botón, `Escape` y clic fuera;
confirmar un gasto y un ingreso; aviso que no reaparece al recargar; consumo del presupuesto y
totales recalculados; "no encontrado" desde otra pestaña; aislamiento entre dos cuentas; doble
clic; y que `history-edit.spec.ts` sigue en verde (la lista no ofrece borrar).

## Criterios de éxito que se verifican

| Criterio | Cómo |
|---|---|
| SC-001 (≤ 3 pasos, < 20 s) | Escenarios 1 y 2: abrir "Eliminar", leer, confirmar. |
| SC-002 (desaparece de todo) | Escenario 1, pasos 5 a 8, sin recargar a mano. |
| SC-003 (ajeno = inexistente = ya borrado) | Escenario 5: cuerpos de `404` idénticos. |
| SC-004 (50 repeticiones sin `500`) | Prueba de integración de borrar dos veces + escenario 4.4. |
| SC-005 (nada más cambia) | Escenario 2.3 y las pruebas de integración (categoría, subcategoría y demás registros intactos). |
| SC-006 (español y datos completos) | Revisión de textos de la confirmación, del aviso y de los errores. |
