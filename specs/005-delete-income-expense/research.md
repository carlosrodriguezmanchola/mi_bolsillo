# Research: Eliminar un ingreso o un gasto

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)

Todas las decisiones se tomaron leyendo el código actual (`income/`, `expense/`, `web/src/`) y la
documentación de Next.js instalada en `web/node_modules/next/dist/docs/`. No quedó ningún
`NEEDS CLARIFICATION`.

## R1. Cómo borrar en el backend sin riesgo de error `500` por doble clic

**Decisión**: una consulta de borrado atómica en `persistence/`, con JPQL:
`delete from Expense e where e.id = :id and e.user.id = :userId`, anotada con `@Modifying` y que
devuelve el número de filas borradas (`int`). El servicio, dentro de `@Transactional`, lanza
`ResourceNotFoundException` si borró `0` filas. Lo mismo para `Income`.

**Razón**: el borrado y la comprobación de que el registro es del usuario ocurren en **una sola
sentencia**. Si el registro es ajeno, no existe o ya fue borrado, borra 0 filas y responde `404`,
sin distinguir los tres casos (FR-004, FR-005, FR-006). Con dos peticiones simultáneas, la base de
datos serializa las sentencias: una borra 1 fila y la otra 0 (FR-009, SC-004).

**Alternativas descartadas**:

- `findByIdAndUserId` + `delete(entity)`: ya existe `getOwned`, pero entre buscar y borrar otra
  petición puede borrar la misma fila; el `DELETE` de Hibernate afecta 0 filas y lanza un error de
  estado obsoleto (`StaleStateException` / `ObjectOptimisticLockingFailureException`) que el
  manejador global convierte en `500`. Es justo el fallo que la spec prohíbe.
- `deleteById`: no filtra por usuario (rompe el principio IV) y falla distinto según la versión.
- Método derivado `deleteByIdAndUserId`: Spring Data lo ejecuta cargando la entidad y borrándola,
  con la misma condición de carrera.
- Capturar la excepción de estado obsoleto y traducirla a `404`: arregla el síntoma, pero el
  manejo queda disperso y depende del texto de un error interno de Hibernate.

**Verificación**: una prueba de integración lanza dos `DELETE` simultáneos sobre el mismo
registro y exige exactamente un `204`, un `404` y ningún `500`; otra repite 50 veces "borrar dos
veces seguidas" (SC-004). Tras el borrado masivo no hay entidades cargadas en el contexto de
persistencia (la transacción solo ejecuta esa sentencia), así que no hace falta `clearAutomatically`.

## R2. Código de respuesta y mensaje

**Decisión**: `204 No Content` en éxito (lo pide `backend-mi-bolsillo/CLAUDE.md`: "`204` al
borrar sin contenido"). Un registro ajeno, inexistente o ya borrado responde `404` con
`ResourceNotFoundException("El gasto no existe.")` / `("El ingreso no existe.")`, el **mismo
texto** que ya devuelven `GET`, `PUT` y `PATCH` para esos casos.

**Razón**: reutiliza la regla de aislamiento ya probada; la respuesta no revela si el registro
existe en otra cuenta. Borrar dos veces responde `404` y no `204` porque la spec lo pide
(FR-006), a diferencia de un `DELETE` idempotente "puro".

**Alternativas descartadas**: `200` con el registro borrado (no hay quien lo use y filtra datos
si se reintenta); `204` también en el segundo borrado (contradice FR-006 y haría que la web no
pudiera avisar que el registro ya no existía).

## R3. Presupuesto, totales y saldos

**Decisión**: no hay código que recalcule nada. `BudgetService.statusFor` suma
`expenseRepository.sumAmount(...)` cada vez que se consulta, y `BalanceService` suma con
`sumAmountInRange` / `sumAmountBefore`. Al desaparecer la fila, las sumas ya la excluyen, también
la alerta de presupuesto excedido.

**Razón**: no existe ningún acumulado guardado que mantener (YAGNI). Se cubre con pruebas de
integración de punta a punta (US1, escenarios 4 a 7).

**Alternativas descartadas**: guardar el consumo en la categoría (riesgo de desfase y migración
sin beneficio).

## R4. Versión y forma del cambio de contrato

**Decisión**: `info.version` pasa de `1.2.0` a `1.3.0`; se agregan `deleteIncome` y
`deleteExpense`, sin tocar ninguna operación existente. Respuestas: `204`, `400`
(`ValidationError`, como `getIncome`: identificador no numérico), `401` y `404` (`NotFound`).
Detalle en [contracts/api-changes.md](contracts/api-changes.md).

**Razón**: es un cambio compatible hacia atrás (versión menor, como las specs 002 y 004);
ningún cliente existente cambia.

**Alternativas descartadas**: dejar la versión (la spec exige actualizarla); `2.0.0` (no hay
cambio incompatible).

## R5. Cómo vuelve la web a la lista y recuerda el aviso

**Decisión**: la Server Action, tras un `DELETE` exitoso, hace `revalidatePath` y
`redirect` a `/expenses?month=AAAA-MM&deleted=1` (o `/incomes`) con `RedirectType.replace`. La lista
renderiza `DeletedNotice` cuando `deleted=1`; ese componente de cliente muestra el aviso, quita
`deleted` del URL con `window.history.replaceState` y lo oculta solo a los ~6 s.

**Razón**: sigue el patrón que ya usa la web (`/categories?created=1`, aviso `Alert` en el
servidor), y añade lo que la spec pide además (FR-013: desaparece con el tiempo y no reaparece
al recargar). `RedirectType.replace` reemplaza el detalle en el historial del navegador: el botón
"atrás" no vuelve a un detalle que ya no existe. El mes sale de la **fecha guardada** del
registro (aclaración de la sesión), no del mes actual.

**Alternativas descartadas**:

- Cookie "flash" que la lista lee y borra: una Server Component no puede borrar cookies al
  renderizar; haría falta un Route Handler o Server Action extra.
- Estado en el cliente (no pasar por URL): se perdería con la redirección de la Server Action.
- Dejar `?deleted=1` en la dirección (como `created=1`): el aviso reaparecería al recargar,
  contra FR-013.

## R6. Confirmación: componente

**Decisión**: un componente `ConfirmDialog` sobre el elemento nativo `<dialog>` abierto con
`showModal()`: foco atrapado, `Escape` lo cancela, el fondo queda inerte y el foco vuelve al botón
que lo abrió, sin dependencias. El clic en el fondo (fuera del cuadro) también cancela (FR-011).
Mientras la eliminación está en curso, los botones se deshabilitan y se anuncia "Eliminando…".

**Razón**: accesible por defecto y sin librerías (principio VII). Es genérico y vive en
`components/ui/` porque lo usan dos pantallas.

**Riesgo conocido**: jsdom 31 trae `HTMLDialogElement` sin `showModal()` ni `close()`. Las
pruebas de componente instalan en la propia prueba un stub mínimo de esos métodos; el
comportamiento real (foco, `Escape`, fondo) se verifica en Playwright.

**Alternativas descartadas**: una librería de modales (dependencia nueva); `window.confirm`
(no puede mostrar descripción, valor y fecha con el estilo de la web, ni se prueba bien, ni
es accesible de forma consistente); un `div role="dialog"` propio con trampa de foco (más código
y más fallos posibles que el nativo).

## R7. Doble clic y "no encontrado" tras un borrado propio (FR-012 y FR-015)

**Decisión**: tres defensas, de la más cercana al usuario a la más lejana:

1. **Botón**: el botón de confirmar se deshabilita mientras la acción corre y un `useRef`
   (`attempts`) rechaza una segunda llamada mientras hay una en curso.
2. **Servidor**: aunque llegaran dos peticiones, la primera borra y la segunda recibe `404`, sin
   `500` (R1).
3. **Interpretación del `404` en la web**: la acción devuelve `{ status: "not-found" }`. El
   componente cuenta los intentos que ya envió desde que se abrió la confirmación: si es el
   primero, muestra "este registro ya no existe" con un enlace a la lista (FR-014); si ya envió
   uno antes (doble envío, o reintento después de un error de red cuya respuesta se perdió pero
   el servidor sí borró), trata el `404` como borrado logrado: navega a la lista con
   `deleted=1` (FR-015).

**Razón**: el único `404` que el usuario causó él mismo es el que llega después de un intento
suyo. Un `404` en el primer intento puede ser de otra pestaña u otra cuenta y se avisa con
claridad. No se usa estado en el servidor ni cookies.

**Alternativas descartadas**: deshabilitar solo el botón (no cubre el reintento tras un
`timeout`); memorizar en una cookie los ids borrados (estado extra para un caso raro).

## R8. Qué datos muestra la confirmación y a qué mes vuelve

**Decisión**: la confirmación usa los datos **guardados** del registro (los que llegan de la
página del servidor: `description`, `amount`, `transactionDate`), no lo que el usuario haya
escrito sin guardar en el formulario de modificar, y el mes de regreso sale de esa misma fecha
guardada (`transactionDate.slice(0, 7)`). El valor se formatea con `formatMoney` y la fecha con
`formatDateTime`, los mismos de la lista (FR-011).

**Razón**: la confirmación debe decir qué registro **existe** y se va a borrar. Si el usuario
cambió la fecha en el formulario sin guardar, el mes del registro sigue siendo el guardado.

**Alternativas descartadas**: leer los campos vivos del formulario (podría mostrar un valor que no
existe en la base).

## R9. Dónde va el botón en la pantalla

**Decisión**: `DeleteTransaction` se monta en la página del servidor del detalle, **debajo** del
formulario de modificar, no dentro de `TransactionForm`. El botón usa la variante `danger` ya
existente en `Button`, tiene `type="button"` y no está dentro del `<form>`.

**Razón**: un `<form>` no puede anidar otra acción de servidor sin riesgo de enviar el formulario
de modificar por accidente; separar los componentes deja `TransactionForm` (ya grande) sin
cambios. La acción "Eliminar" queda lejos del "Guardar cambios" para que no se confundan.

## R10. Pruebas existentes que cambian

**Decisión**: `web/tests/e2e/history-edit.spec.ts` (línea ~93) afirma que **la lista** no ofrece
borrar; sigue siendo cierto (el borrado se hace en el detalle), solo se ajusta el título y el
comentario para no contradecir esta spec. El comentario de `transaction-list.tsx` ("No hay botón
de borrado: la API todavía no lo ofrece") se actualiza. La regla FR-028 de la spec 003 queda
reemplazada solo para ingresos y gastos (nota en la spec 005).

## R11. Rendimiento y observabilidad

**Decisión**: sin objetivos especiales: un `DELETE` indexado por clave primaria y usuario. No se
añade registro (logs) de eliminaciones: la spec no pide auditoría ni historial de eliminados.
