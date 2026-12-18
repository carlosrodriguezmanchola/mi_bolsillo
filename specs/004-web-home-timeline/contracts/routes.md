# Contrato de interfaz: pantalla de inicio (`/`)

**Spec**: [../spec.md](../spec.md) | **Plan**: [../plan.md](../plan.md) | **Rutas generales**: [../../003-web-screens/contracts/routes.md](../../003-web-screens/contracts/routes.md) | **API**: `contracts/openapi.yaml`

Este documento es el contrato de la web con sus usuarios para esta feature. **No define ninguna
ruta ni forma de datos de la API**: los cambios a la API (`GET /api/v1/balance` y `createdAt`) están
en [api-changes.md](api-changes.md) y viven en `contracts/openapi.yaml`. Define solo la pantalla
`/`; la web ya no tiene ninguna ruta interna nueva (los saldos los calcula el backend). Los
nombres de rutas y archivos están en inglés (principio VI); los textos visibles, en español.

La fila de `/` en `specs/003-web-screens/contracts/routes.md` queda **reemplazada por este
documento**.

## Pantalla `/` (inicio)

| Propiedad | Valor |
|---|---|
| Acceso | privada (sin sesión lleva a `/login`; con sesión, `/login` y `/register` llevan aquí) |
| Parámetros de URL | ninguno (el mes es siempre el actual en America/Bogota) |
| Operaciones de la API | `listIncomes` (`month`, `page`, `size=100`), `listExpenses` (igual), `listCategories` (sin `type`, solo para el ícono) y `getBalance` (`month`) |
| Acciones | `logoutAction` (en el menú, de la spec 003) |
| Cambios a otras pantallas | ninguno; los enlaces de cada fila abren `/incomes/[incomeId]` y `/expenses/[expenseId]`, ya existentes |

### Estructura de la página

De arriba abajo (cada bloque con un nombre accesible en español):

1. **Encabezado de la página** (`h1`): `Movimientos de {mes de año}`, por ejemplo
   `Movimientos de diciembre de 2026`.
2. **Resumen** (barra fija arriba, `sticky`): **Ingresos**, **Gastos** y el saldo. Los cuatro
   valores vienen de `getBalance`; la web solo les da formato.
   - Grupo de dos botones con `aria-pressed`: **Saldo del mes** (por defecto) y **Acumulado**.
   - Con **Acumulado** activo, el rótulo del saldo dice **Saldo acumulado**. Alternar es
     instantáneo: no hay consulta, carga ni error propio.
   - Un saldo negativo lleva signo menos. Los totales de Ingresos y Gastos son siempre los del mes.
3. **Aviso de mes vacío** (solo si no hay ningún movimiento): `Este mes aún no tienes movimientos.`
4. **Línea de tiempo**: una `section` por día, en orden cronológico ascendente.
   - Encabezado del día (`h2`): `Viernes, 11 de diciembre`; el de hoy lleva el prefijo `Hoy · ` y el
     identificador `today` en su `section`.
   - Lista (`ul`) de movimientos del día ordenados por hora.
   - Día de hoy sin movimientos: `Hoy no tienes movimientos.`
5. **Botón "Ir a hoy"** (flotante): solo visible cuando el día de hoy no está a la vista.

### Movimiento (fila)

Un solo enlace (`a`) que cubre toda la fila:

| Parte | Contenido |
|---|---|
| Etiqueta | `Ingreso` o `Gasto` (texto; además color de los tokens `success` y `danger`) |
| Descripción | texto completo, con ajuste de línea |
| Categoría | nombre, con su ícono |
| Valor | `formatMoney`, sin signo |
| Hora | 12 horas, `7:45 p. m.` (FR-025) |
| Destino | `/incomes/{id}` para ingresos, `/expenses/{id}` para gastos |

### Comportamiento

- Al abrir la página, y cada vez que se vuelve a mostrar, la vista se sitúa en el encabezado de
  hoy (desplazamiento instantáneo). Los encabezados de día tienen margen de desplazamiento
  superior para no quedar tapados por el resumen fijo.
- "Ir a hoy" desplaza a hoy (suave solo si el usuario no pidió reducir el movimiento) y lleva el
  foco al encabezado de hoy.
- La página carga el mes completo y los saldos en una sola pasada; si cualquier lectura falla
  (incluida la de saldos), se muestra la pantalla de error con **Reintentar** y no se muestran
  datos parciales.
- Teclado: Tab recorre el resumen, las filas en orden de la línea de tiempo y el botón "Ir a hoy".
  Sin desplazamiento horizontal desde 360 px.

## Acciones existentes que cambian

Solo una línea cada una; su contrato (parámetros, validación, errores) no cambia. Ver
[../../003-web-screens/contracts/actions.md](../../003-web-screens/contracts/actions.md).

| Acción | Cambio |
|---|---|
| `createIncomeAction`, `updateIncomeAction` | además invalidan `/` |
| `createExpenseAction`, `updateExpenseAction` | además invalidan `/` |
