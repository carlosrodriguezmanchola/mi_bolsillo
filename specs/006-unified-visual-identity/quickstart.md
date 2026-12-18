# Guía de validación (Fase 1): Identidad visual unificada

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Contratos**: [contracts/design-tokens.md](contracts/design-tokens.md) y [contracts/api-changes.md](contracts/api-changes.md)

Guía para comprobar de punta a punta cada historia. No contiene código de implementación. Para
levantar el backend y la web sigue [../003-web-screens/quickstart.md](../003-web-screens/quickstart.md)
(secciones 1 y 2).

> En esta máquina PowerShell tiene los scripts deshabilitados: `npm` puede fallar por
> `npm.ps1`. Usa Git Bash (`npm …`) o PowerShell con `npm.cmd …`.

## Requisitos

- Backend y base como indica `backend-mi-bolsillo/CLAUDE.md` (base `mi_bolsillo`, esquema `pruebas`
  para pruebas) y web en `http://localhost:3000`. No hay cambios de contrato: no hay que regenerar el
  cliente.
- Una cuenta con estas categorías de gasto y un gasto en el mes actual en cada una:

| Categoría | Límite | Gastado | Porcentaje | Estado esperado |
|-----------|--------|---------|------------|-----------------|
| Comida | 500.000,00 | 200.000,00 | 40 % | Dentro del límite |
| Transporte | 500.000,00 | 400.000,00 | 80 % | Por superarse |
| Servicios | 500.000,00 | 500.000,00 | 100 % | Por superarse (100 % no es superado) |
| Ocio | 500.000,00 | 550.000,00 | 110 % | Superado |
| Otros | sin límite | 30.000,00 | n/a | Sin estado |

  Más un ingreso del mes (por ejemplo "Pago mensual", 3.000.000,00).

## Comprobaciones automáticas

Desde `web/` (Git Bash):

1. `npm run typecheck`, `npm run lint` y `npm run build`: sin errores.
2. `npm test`: pasan las pruebas nuevas (`budget-state`, `palette`, `budget-state-badge`) y las
   existentes sin cambiar su resultado funcional (SC-008).
3. `npm run e2e` con la web y el backend levantados: pasan `identity.spec.ts` y `budget.spec.ts`.

`palette.test.ts` es la prueba de SC-001, SC-002 y SC-004: falla si un archivo de `web/src` escribe un
color suelto, si cambia uno de los seis valores base o si algún par texto/fondo baja de su contraste
mínimo.

## Escenarios manuales

### 1. Estado de presupuesto de un vistazo (US1, SC-003, SC-005)

1. Abrir `/budget`.
2. Esperado por categoría: Comida con insignia "Dentro del límite" en verde con ícono de visto;
   Transporte y Servicios con "Por superarse" en naranja, contorno y ícono de triángulo; Ocio con
   "Superado" en naranja, relleno, negrita y ícono de exclamación; Otros sin insignia ni barra.
3. Comprobar que "Superado" y "Por superarse" se distinguen a simple vista (relleno contra
   contorno) y que ningún valor de gasto está en naranja ni en verde.
4. **Prueba de los 5 segundos (SC-003)**: pedir a 5 personas que no conozcan la aplicación que señalen
   las categorías superadas; todas deben acertar en menos de 5 segundos.
5. **Escala de grises (SC-005)**: poner el navegador en escala de grises (herramientas de desarrollo →
   Rendering → Emulate vision deficiencies → Achromatopsia). El estado de cada categoría se sigue
   leyendo por el ícono, el texto y el énfasis.
6. En `/expenses/new`, registrar un gasto de Transporte que la deje en 80 % o más: tras guardar, el
   formulario muestra el mismo estado y diseño que `/budget` (escenario 7 de la historia 1).

### 2. Una sola identidad (US2, SC-001)

Recorrer, en este orden, y comprobar fondo `#F4F4F0`, tarjetas y diálogos blancos, botones y enlaces
en teal y texto en carbón: `/login`, `/register`, `/`, `/expenses`, `/expenses/new`,
`/expenses/{id}`, `/incomes` (y sus equivalentes), `/categories`, una categoría, una subcategoría,
`/budget`, la página de "no encontrado" (cualquier ruta inexistente) y las pantallas de carga
(recargar con la red lenta).

Esperado:

- Los gastos de la lista del mes y los totales "Gastos" y los saldos están en color de texto normal.
  Los ingresos, con insignia "Ingreso" en verde.
- Un saldo negativo se ve en color de texto con signo menos.
- El diálogo de eliminar un gasto: botón "Eliminar" en alerta oscura con texto blanco, "Cancelar"
  neutro y telón gris carbón detrás.

### 3. Formularios (US3, SC-006)

1. En cada formulario (login, registro, gasto, ingreso, categoría, subcategoría) recorrer los campos
   con `Tab`: el anillo de foco es teal en todos, también sobre botones teal.
2. Enviar el formulario vacío: cada campo inválido tiene borde naranja oscuro, ícono y mensaje de
   texto; el resumen de errores sale en naranja oscuro sobre fondo tenue.
3. Guardar un registro: el aviso de éxito va en verde oscuro con ícono y texto.

### 4. Un solo lugar (US4, SC-002)

1. Cambiar el valor de `--color-primary` en `globals.css` (por ejemplo a `#7A1E8C`) y recargar:
   botones, enlaces, foco, hover y selección cambian en todas las pantallas, y `palette.test.ts`
   falla por el valor base y por los contrastes que dejen de cumplirse.
2. Revertir el cambio.

### 5. Sin modo oscuro (FR-021)

1. Poner el sistema o el navegador en modo oscuro (o emular `prefers-color-scheme: dark`).
2. Recargar cualquier pantalla: se ve igual que en modo claro, incluidos los controles nativos
   (selector de fecha, barras de desplazamiento).
3. `grep -rn "prefers-color-scheme" web/src` no devuelve nada.

### 6. Barras y visualizaciones (US5)

En `/budget`, la barra de cada categoría usa pista gris carbón claro y relleno verde oscuro (dentro del
límite) o naranja oscuro (por superarse y superado), con el porcentaje y el estado en texto al lado.
No hay gráficas por categoría todavía; los tokens `--color-chart-1` a `--color-chart-4` quedan
definidos para la primera que se agregue.

## Criterio de terminado

Todas las comprobaciones automáticas en verde, los seis escenarios manuales cumplidos, y sin ningún
resultado de las pruebas existentes cambiado.
