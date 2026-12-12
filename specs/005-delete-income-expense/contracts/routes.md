# Contrato de interfaz: pantallas y acciones de la web

**Spec**: [../spec.md](../spec.md) | **Plan**: [../plan.md](../plan.md) | **Contrato de API**: [api-changes.md](api-changes.md)

La web no agrega rutas nuevas. Cambian cuatro pantallas existentes y se agregan dos Server
Actions. Las demás pantallas (categorías, presupuesto, formularios de registro) no cambian.

## Pantallas que cambian

| Ruta | Cambio |
|---|---|
| `/incomes/[incomeId]` | Debajo del formulario "Modificar ingreso" aparece una sección con el botón **Eliminar ingreso**. |
| `/expenses/[expenseId]` | Debajo del formulario "Modificar gasto" aparece una sección con el botón **Eliminar gasto**. |
| `/incomes` | Acepta el parámetro de consulta `deleted=1` y, si viene, muestra el aviso "Ingreso eliminado." |
| `/expenses` | Acepta `deleted=1` y muestra "Gasto eliminado." |

`month` y `page` de las listas siguen como están. `deleted` solo vale `1`; cualquier otro valor se
ignora.

## Sección "Eliminar" del detalle

Texto del botón (variante de peligro, `type="button"`): **Eliminar ingreso** / **Eliminar gasto**.
Va fuera del `<form>` de modificar y separada de "Guardar cambios".

### Confirmación (diálogo modal)

| Elemento | Contenido |
|---|---|
| Título | "¿Eliminar este ingreso?" / "¿Eliminar este gasto?" |
| Qué se elimina | La **descripción**, el **valor** (`formatMoney`) y la **fecha y hora** (`formatDateTime`) del registro guardado. |
| Aviso | "Esta acción no se puede deshacer." (y, en gastos, "El consumo del presupuesto de su categoría se recalculará sin este valor."). |
| Botón de confirmar | "Eliminar" (peligro). En curso: "Eliminando…", deshabilitado. |
| Botón de cancelar | "Cancelar". Deshabilitado mientras se elimina. |
| Cerrar | `Escape` y clic fuera del cuadro equivalen a "Cancelar" (salvo mientras se elimina). |

Accesibilidad: `aria-labelledby` (título) y `aria-describedby` (descripción y aviso); el foco
entra al diálogo (en "Cancelar", la opción segura), queda atrapado dentro y vuelve al botón que lo
abrió al cerrar. Los botones miden al menos 44 × 44 px. Sin desplazamiento horizontal desde 360 px.

### Resultados

| Resultado | Qué ve el usuario |
|---|---|
| `204` | Redirección (reemplaza el detalle en el historial del navegador) a `/expenses?month=AAAA-MM&deleted=1` (o `/incomes`), con `AAAA-MM` el mes de la fecha **guardada** del registro. |
| `404` en el primer intento | El diálogo muestra una alerta: "Este ingreso ya no existe. Puede que lo hayas eliminado en otra pestaña." / "Este gasto ya no existe. …", con el enlace **Volver a la lista de {ingresos\|gastos} de {mes}**. No dice si el registro era de otra cuenta. |
| `404` después de un intento anterior del mismo diálogo (doble envío o reintento tras un error) | Se trata como eliminado: redirección a la lista con `deleted=1`. No se muestra error (FR-015). |
| Error de red, tiempo agotado o `5xx` | Alerta en el diálogo: "No pudimos eliminar el {ingreso\|gasto}. Sigue existiendo. Inténtalo de nuevo." Los botones se habilitan para reintentar. |
| `401` | Igual que el resto de la web: se termina la sesión y se va a `/login?reason=expired`. |

## Aviso "eliminado" en la lista

- Se renderiza solo si `deleted=1`. Es una alerta de éxito con `role="status"` y texto
  ("Gasto eliminado." / "Ingreso eliminado."), con botón "Cerrar aviso".
- Al montarse quita `deleted` del URL (`window.history.replaceState`), de modo que recargar la
  lista **no** vuelve a mostrarlo, y se oculta solo a los ~6 s.
- La lista mostrada es la del mes del registro eliminado y ya no lo incluye; si era el último del
  mes, muestra el mensaje habitual de mes sin registros.

## Server Actions nuevas

| Acción | Argumentos | Qué hace | Devuelve |
|---|---|---|---|
| `deleteIncomeAction` | `incomeId: number`, `month: string` (`AAAA-MM`, ya validado) | `requireSession()`, `DELETE /api/v1/incomes/{incomeId}`; si `204`: `revalidatePath("/incomes")`, `revalidatePath("/")`, `revalidatePath("/incomes/{id}")` y `redirect(..., replace)` a la lista del mes con `deleted=1`. | `DeleteResult` (`not-found` o `error`) cuando no redirige. |
| `deleteExpenseAction` | `expenseId: number`, `month: string` | Igual, con `/expenses` y además `revalidatePath("/budget")`. | Igual. |

Reglas:

- `month` se valida con el formato `AAAA-MM` antes de usarlo en la dirección de destino; si no es
  válido se omite y la lista usa el mes actual. La dirección de destino siempre es una ruta
  interna fija (`/incomes` o `/expenses`), nunca una dirección recibida del cliente.
- El `404` también hace `revalidatePath` de la lista y del detalle para que no queden datos
  viejos en caché.
- La acción nunca devuelve ni registra el contenido del registro.

## Pruebas de pantalla

Ver [../quickstart.md](../quickstart.md) y el plan: componente (`ConfirmDialog`,
`DeleteTransaction`, `DeletedNotice`), unitaria (acciones) y E2E contra el backend real.
