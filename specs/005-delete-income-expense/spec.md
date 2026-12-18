# Feature Specification: Eliminar un ingreso o un gasto

**Feature Branch**: `feat/005-delete-income-expense`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Eliminar un ingreso o un gasto. El usuario autenticado puede borrar un registro propio, de forma permanente, desde la pantalla de detalle del ingreso o del gasto, donde hoy los consulta y los modifica. Antes de borrar, la web pide una confirmación que dice qué registro se va a eliminar (descripción, valor y fecha) y avisa de que no se puede deshacer; si el usuario cancela, no pasa nada. Al confirmar, el registro desaparece de inmediato del historial del mes, de los totales y, si es un gasto, del consumo del presupuesto de su categoría, que se recalcula sin ese valor. Después de borrar, la web vuelve a la lista del mes con un mensaje de que se eliminó. Reglas: cada usuario solo puede borrar sus propios registros; intentar borrar el de otro usuario o uno que no existe responde como "no encontrado", sin revelar si existe; borrar un registro que ya fue borrado también responde "no encontrado", y la web lo muestra con un mensaje claro en español; borrar el mismo registro dos veces seguidas (doble clic) no puede producir un error del servidor. Borrar un ingreso o un gasto no borra su categoría ni su subcategoría. Alcance: el backend (nuevo endpoint DELETE para ingresos y para gastos, definido primero en contracts/openapi.yaml con su versión actualizada) y la web (botón y confirmación en las pantallas de detalle de ingresos y de gastos). Fuera de alcance: borrar categorías y subcategorías, borrar varios registros a la vez, papelera o recuperación de registros eliminados, y la app móvil."

**Casos de uso de origen**: CU-01 "Registrar ingreso" (`docs/casos_de_uso/CU-01_registrar_ingreso.puml`)
y CU-02 "Registrar gasto" (`docs/casos_de_uso/CU-02_registrar_gasto.puml`). Ninguno de los dos
contempla eliminar un movimiento; esta spec lo añade como una operación nueva sobre los
registros que esos casos de uso crean. Los casos de uso en `docs/` se actualizan en el mismo
cambio (ver FR-018).

**Fuente de rutas y datos**: `contracts/openapi.yaml`. La operación nueva se define primero
en el contrato, con su versión actualizada, y solo después se construyen el backend y la web
(constitución, principio II).

**Relación con otras specs**:

- Spec 002 (`specs/002-categories-transactions/spec.md`): define los ingresos, los gastos y el
  consumo del presupuesto por categoría. Esta spec añade la eliminación sin cambiar lo demás.
- Spec 003 (`specs/003-web-screens/spec.md`): su requisito FR-028 dice que la web no ofrece
  eliminar movimientos. Esta spec **reemplaza** esa parte de FR-028 solo para ingresos y gastos;
  sigue vigente que la web no ofrece eliminar categorías ni subcategorías.
- Spec 004 (`specs/004-web-home-timeline/spec.md`): la página de inicio muestra los totales y
  la línea de tiempo del mes. Un movimiento eliminado debe dejar de aparecer ahí (FR-003).

## Clarifications

### Session 2026-12-11

- Q: ¿La eliminación es permanente o hay papelera? → A: Permanente; no hay papelera ni recuperación.
- Q: ¿Desde dónde se elimina? → A: Desde la pantalla de detalle del ingreso y del gasto, donde hoy se consultan y se modifican.
- Q: ¿Qué dice la confirmación? → A: Cuál registro se va a eliminar (descripción, valor y fecha) y que no se puede deshacer.
- Q: ¿Qué pasa si el usuario cancela la confirmación? → A: Nada: el registro sigue igual y el usuario permanece en el detalle.
- Q: ¿A dónde va el usuario después de eliminar? → A: A la lista del mes, con un mensaje de que el registro se eliminó.
- Q: ¿Qué responde el sistema si el registro es de otro usuario, no existe o ya fue eliminado? → A: Lo mismo en los tres casos, "no encontrado", sin revelar si el registro existe.
- Q: ¿Qué pasa con un doble clic sobre "Eliminar"? → A: Ninguna de las dos peticiones puede producir un error del servidor; la primera elimina y la segunda recibe "no encontrado".
- Q: ¿Se borra la categoría o la subcategoría del registro? → A: No; solo se elimina el ingreso o el gasto.
- Q: Después de eliminar, ¿la web vuelve a la lista del mes del registro o a la del mes actual? → A: A la lista del mes de la fecha del registro eliminado.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Eliminar un gasto con confirmación (Priority: P1)

Una persona abre el detalle de uno de sus gastos, por ejemplo uno que registró dos veces por
error. Presiona "Eliminar". La web le muestra una confirmación que dice qué gasto va a borrar
(su descripción, su valor y su fecha) y le avisa de que no se puede deshacer. Si confirma, el
gasto desaparece de inmediato del historial del mes, de los totales del mes y del consumo del
presupuesto de su categoría, que se recalcula sin ese valor. La web la devuelve a la lista de
gastos del mes con un mensaje que dice que el gasto se eliminó.

**Why this priority**: es el caso que más se necesita (corregir un gasto duplicado o
equivocado) y el que toca más datos: historial, totales y presupuesto. Si esta historia
funciona, la de ingresos es la misma lógica con menos efectos.

**Independent Test**: con una cuenta que tiene una categoría de gasto con límite de
presupuesto y dos gastos en ella, abrir el detalle de uno, eliminarlo y comprobar que
desaparece del historial del mes, que el total de gastos del mes baja en su valor, que el
consumo del presupuesto de la categoría baja en su valor y que la web muestra la lista del mes
con el mensaje de eliminado.

**Acceptance Scenarios**:

1. **Given** el detalle de un gasto propio, **When** el usuario presiona "Eliminar", **Then** la
   web muestra una confirmación con la descripción, el valor y la fecha de ese gasto y un aviso
   de que la acción no se puede deshacer, y el gasto sigue existiendo mientras no confirme.
2. **Given** la confirmación abierta, **When** el usuario cancela, **Then** la confirmación se
   cierra, el usuario sigue en el detalle del gasto y el gasto no cambia en nada.
3. **Given** la confirmación abierta, **When** el usuario confirma, **Then** el gasto se elimina
   y la web muestra la lista de gastos del mes con un mensaje que dice que el gasto se eliminó.
4. **Given** un gasto eliminado, **When** el usuario mira el historial de gastos del mes de ese
   gasto, **Then** el gasto ya no aparece y el número de registros y de páginas del historial
   refleja que hay uno menos.
5. **Given** una categoría con límite de 500.000,00 y gastos del mes por 450.000,00 (uno de
   de ellos de 100.000,00), **When** el usuario elimina el de 100.000,00, **Then** el consumo del
   presupuesto de esa categoría para ese mes pasa a 350.000,00 y el porcentaje usado se
   recalcula con ese valor.
6. **Given** un gasto que había hecho superar el límite de su categoría, **When** el usuario lo
   elimina y el consumo vuelve a quedar dentro del límite, **Then** la categoría deja de mostrar
   la alerta de presupuesto excedido.
7. **Given** un gasto eliminado, **When** el usuario abre la página de inicio, **Then** el total
   de gastos y el saldo del mes se calculan sin ese gasto y el gasto no aparece en la línea de
   tiempo.

---

### User Story 2 - Eliminar un ingreso con confirmación (Priority: P2)

La persona abre el detalle de uno de sus ingresos, presiona "Eliminar", ve la confirmación con
la descripción, el valor y la fecha del ingreso y el aviso de que no se puede deshacer, y
confirma. El ingreso desaparece del historial de ingresos del mes y de los totales (el total de
ingresos del mes y el saldo se recalculan sin él), y la web la devuelve a la lista de ingresos
del mes con un mensaje de que el ingreso se eliminó.

**Why this priority**: es la misma necesidad que la historia 1 (corregir un registro
equivocado) pero con menos efectos: un ingreso no tiene presupuesto. Se entrega después porque
el comportamiento de confirmar, cancelar y volver a la lista ya queda probado con los gastos.

**Independent Test**: con una cuenta que tiene un ingreso en el mes actual, abrir su detalle,
eliminarlo y comprobar que desaparece del historial de ingresos del mes, que el total de
ingresos del mes baja en su valor y que la web muestra la lista de ingresos con el mensaje de
eliminado.

**Acceptance Scenarios**:

1. **Given** el detalle de un ingreso propio, **When** el usuario presiona "Eliminar", **Then**
   la web muestra una confirmación con la descripción, el valor y la fecha de ese ingreso y un
   aviso de que la acción no se puede deshacer.
2. **Given** la confirmación abierta, **When** el usuario cancela, **Then** la confirmación se
   cierra, el usuario sigue en el detalle del ingreso y el ingreso no cambia en nada.
3. **Given** la confirmación abierta, **When** el usuario confirma, **Then** el ingreso se
   elimina y la web muestra la lista de ingresos del mes con un mensaje que dice que el ingreso
   se eliminó.
4. **Given** un ingreso eliminado, **When** el usuario mira el historial de ingresos del mes de
   ese ingreso y la página de inicio, **Then** el ingreso no aparece en ninguno, el total de
   ingresos del mes y el saldo se calculan sin él.
5. **Given** un ingreso con categoría y subcategoría, **When** el usuario lo elimina, **Then**
   la categoría y la subcategoría siguen existiendo con todos sus datos.

---

### User Story 3 - Respuesta clara cuando el registro ya no existe o no es del usuario (Priority: P2)

Una persona intenta eliminar un registro que ya no está: porque lo borró hace un momento desde
otra pestaña, porque hizo doble clic, o porque la dirección corresponde a un registro de otra
cuenta o que nunca existió. En todos esos casos el sistema responde igual, "no encontrado", sin
revelar si el registro existe en la cuenta de otra persona, y la web muestra un mensaje claro en
español, sin pantallas rotas ni errores técnicos.

**Why this priority**: protege los datos entre usuarios (principio de seguridad de la
constitución) y evita errores de servidor por un doble clic, que es muy común en un botón que
elimina. Es obligatoria, pero depende de que ya exista la acción de eliminar.

**Independent Test**: con dos cuentas A y B, intentar eliminar con la cuenta B un ingreso y un
gasto de la cuenta A, comprobar que la respuesta es "no encontrado" y que los registros de A
siguen intactos; luego eliminar un registro propio dos veces seguidas y comprobar que la primera
lo elimina, la segunda responde "no encontrado" y ninguna produce un error del servidor.

**Acceptance Scenarios**:

1. **Given** un ingreso o un gasto de la cuenta A, **When** la cuenta B intenta eliminarlo,
   **Then** recibe "no encontrado", el registro de A sigue existiendo y la respuesta no permite
   saber si el registro existe.
2. **Given** un identificador de ingreso o de gasto que no existe, **When** el usuario intenta
   eliminarlo, **Then** recibe "no encontrado", con la misma respuesta que en el caso anterior.
3. **Given** un registro propio que ya fue eliminado, **When** el usuario intenta eliminarlo de
   nuevo, **Then** recibe "no encontrado".
4. **Given** el botón "Eliminar" de la confirmación, **When** el usuario hace doble clic sobre
   él, **Then** el registro se elimina una sola vez y ninguna de las dos peticiones produce un
   error del servidor.
5. **Given** que la eliminación responde "no encontrado", **When** la web recibe esa respuesta,
   **Then** muestra un mensaje claro en español que dice que el registro ya no existe y ofrece
   volver a la lista del mes.
6. **Given** que el registro se eliminó correctamente con el primer clic de un doble clic,
   **When** la web recibe después el "no encontrado" de la segunda petición, **Then** el usuario
   termina en la lista del mes viendo el mensaje de que se eliminó, y no un mensaje de error.
7. **Given** una cuenta sin sesión iniciada o con sesión vencida, **When** se intenta eliminar
   un registro, **Then** la operación se rechaza como cualquier otra operación privada y el
   registro no cambia.

---

### Edge Cases

- **Registro eliminado desde otra pestaña**: el usuario tiene abierto el detalle de un registro
  que ya borró en otra pestaña. Al confirmar la eliminación recibe "no encontrado" y la web le
  muestra el mensaje de que el registro ya no existe (FR-014).
- **Doble clic en "Eliminar"**: se elimina una sola vez y el usuario termina en la lista del
  mes sin ver un error (FR-009, FR-015).
- **Gasto de una categoría sin límite de presupuesto**: se elimina igual; solo cambian el
  historial y los totales (FR-003).
- **Ingreso o gasto con subcategoría**: la categoría y la subcategoría no se eliminan ni se
  modifican (FR-007).
- **Registro de un mes anterior o con fecha futura**: se elimina igual; el mes que cambia es el
  de la fecha del registro, no el mes actual (FR-003).
- **Último registro del mes**: si se elimina el único movimiento del mes, el historial muestra
  su mensaje de mes sin registros y los totales del mes quedan en cero.
- **Cancelar la confirmación con la tecla de escape o tocando fuera**: cuenta como cancelar y
  no elimina nada (FR-011).
- **Falla de conexión o error del servidor al eliminar**: el registro no se da por eliminado; la
  web avisa del problema y permite intentarlo de nuevo sin perder la pantalla de detalle
  (FR-016).
- **Conservación de los demás datos**: eliminar un registro no cambia ningún otro ingreso ni
  gasto, ni las categorías, subcategorías ni los límites de presupuesto (FR-007).

## Requirements *(mandatory)*

### Functional Requirements

**Eliminación en el backend y el contrato**

- **FR-001**: El sistema MUST permitir eliminar de forma permanente un ingreso propio y un
  gasto propio, cada uno por su identificador. La eliminación no se puede deshacer y no hay
  papelera ni forma de recuperar el registro.
- **FR-002**: La operación de eliminar ingresos y la de eliminar gastos MUST definirse primero
  en `contracts/openapi.yaml` con sus respuestas (éxito, sin sesión, "no encontrado"), y la
  versión del contrato MUST actualizarse. Es un cambio compatible: añade operaciones y no
  modifica las existentes. Backend y web MUST ajustarse al contrato, y el cliente de la web se
  regenera desde él.
- **FR-003**: Al eliminar un registro, MUST dejar de contar de inmediato en todo lo que lo
  usa, sin pasos adicionales: el historial de ingresos o de gastos del mes de su fecha, el
  total de ingresos, el total de gastos, el saldo del mes y el saldo acumulado, la línea de
  tiempo de la página de inicio y, si es un gasto, el consumo del presupuesto de su categoría
  en el mes de su fecha, que se recalcula sin ese valor (incluida la alerta de presupuesto
  excedido, que deja de mostrarse si el consumo vuelve a quedar dentro del límite).
- **FR-004**: Cada usuario MUST poder eliminar solo sus propios registros. Intentar eliminar el
  registro de otro usuario MUST responder "no encontrado" y MUST NOT modificar ni revelar
  información del registro.
- **FR-005**: Intentar eliminar un ingreso o un gasto que no existe MUST responder "no
  encontrado", con la misma forma de respuesta que en el caso de un registro de otro usuario,
  de modo que no se pueda saber si el registro existe.
- **FR-006**: Intentar eliminar un registro que ya fue eliminado MUST responder "no encontrado".
- **FR-007**: Eliminar un ingreso o un gasto MUST NOT eliminar ni modificar su categoría ni su
  subcategoría, ni ningún otro ingreso o gasto, ni el límite de presupuesto de la categoría.
- **FR-008**: Eliminar un registro MUST requerir sesión iniciada, como el resto de las
  operaciones privadas.
- **FR-009**: Dos peticiones seguidas para eliminar el mismo registro (por ejemplo, por un
  doble clic) MUST NOT producir un error del servidor: la primera elimina el registro y la
  segunda responde "no encontrado".

**Eliminación en la web**

- **FR-010**: Las pantallas de detalle de un ingreso y de un gasto MUST ofrecer una acción
  "Eliminar" junto a las acciones que ya tienen para consultar y modificar. Esta spec
  reemplaza, solo para ingresos y gastos, la regla de la spec 003 de que la web no ofrece
  eliminar movimientos.
- **FR-011**: Antes de eliminar, la web MUST pedir una confirmación que indique qué registro se
  va a eliminar (su descripción, su valor y su fecha) y avise de que la acción no se puede
  deshacer. Mientras el usuario no confirme, no se elimina nada. Si cancela (con el botón
  de cancelar, con la tecla de escape o tocando fuera de la confirmación), la confirmación se
  cierra, el usuario permanece en el detalle y el registro no cambia. El valor y la fecha de
  la confirmación MUST usar el mismo formato que el resto de la web.
- **FR-012**: Al confirmar, la web MUST evitar que un doble clic envíe la eliminación más de una
  vez (por ejemplo, deshabilitando la acción mientras se procesa), y MUST mostrar que la
  eliminación está en curso.
- **FR-013**: Después de eliminar correctamente, la web MUST llevar al usuario a la lista de
  ingresos o de gastos, según el tipo de registro, en el mes de la fecha del registro eliminado
  (no en el mes actual), y MUST mostrar un mensaje en español que diga que el registro se
  eliminó. El mensaje desaparece al pasar un tiempo o al cambiar de pantalla, y no reaparece al
  recargar la lista. La lista MUST NOT incluir el registro eliminado.
- **FR-014**: Si la eliminación responde "no encontrado", la web MUST mostrar un mensaje claro
  en español que diga que el registro ya no existe y MUST ofrecer volver a la lista del tipo de
  registro (ingresos o gastos), en el mes del registro si se conoce. El mensaje no revela si el registro pertenece a otra cuenta ni muestra un error técnico.
- **FR-015**: Si el "no encontrado" llega como consecuencia de una eliminación que el mismo
  usuario acaba de hacer con éxito (doble clic), la web MUST tratarlo como la eliminación ya
  lograda y llevar al usuario a la lista del mes con el mensaje de que se eliminó, no con el
  mensaje de error.
- **FR-016**: Si la eliminación falla por un error del servidor o por falta de conexión, la web
  MUST avisar en español que no se pudo eliminar y que el registro sigue existiendo, y MUST
  permitir intentarlo de nuevo sin salir del detalle.
- **FR-017**: Los textos visibles de la confirmación, del mensaje de eliminado y de los errores
  MUST estar en español, como el resto de la interfaz.

**Documentación**

- **FR-018**: Los casos de uso CU-01 y CU-02 en `docs/casos_de_uso/` MUST actualizarse para
  incluir la eliminación de un ingreso y de un gasto, en el mismo cambio que implementa esta
  spec (constitución, flujo de trabajo).

### Key Entities *(include if feature involves data)*

- **Ingreso**: movimiento de dinero que entra, de un usuario, con descripción, valor, fecha y
  hora, método de recepción, categoría y subcategoría opcional. Esta spec añade la forma de
  eliminarlo de forma permanente.
- **Gasto**: movimiento de dinero que sale, de un usuario, con descripción, valor, fecha y
  hora, método de pago, categoría y subcategoría opcional. Al eliminarlo deja de contar en el
  consumo del presupuesto de su categoría.
- **Categoría y subcategoría**: agrupan los ingresos y los gastos. No se eliminan ni cambian
  cuando se elimina uno de sus registros.
- **Consumo del presupuesto**: lo gastado en una categoría de gasto en un mes, frente a su
  límite. Se recalcula cada vez que cambia un gasto, también cuando se elimina.
- **Totales y saldos del mes**: total de ingresos, total de gastos, saldo del mes y saldo
  acumulado que muestra la página de inicio (spec 004). Se recalculan sin el registro eliminado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona puede eliminar un ingreso o un gasto desde su detalle, incluida la
  confirmación, en menos de 20 segundos y en tres pasos o menos (abrir "Eliminar", leer la
  confirmación y confirmar).
- **SC-002**: El 100 % de los registros eliminados deja de aparecer en el historial del mes, en
  los totales, en la línea de tiempo de la página de inicio y, si es un gasto, en el consumo del
  presupuesto de su categoría, desde la primera vez que el usuario vuelve a mirar esas
  pantallas, sin recargar manualmente ni esperar.
- **SC-003**: En las pruebas, ningún intento de eliminar el registro de otra cuenta, un registro
  inexistente o uno ya eliminado lo modifica, y las tres respuestas son idénticas entre sí, de
  modo que no se puede deducir si el registro existe.
- **SC-004**: En las pruebas de doble clic y de dos peticiones seguidas sobre el mismo registro
  (50 repeticiones), ninguna produce un error del servidor, el registro se elimina una sola vez
  y el usuario nunca ve un mensaje de error cuando la primera eliminación tuvo éxito.
- **SC-005**: Tras eliminar un registro, la categoría, la subcategoría y todos los demás ingresos
  y gastos del usuario quedan exactamente como estaban (0 cambios en datos ajenos al registro).
- **SC-006**: Todos los mensajes que ve el usuario en la confirmación, el éxito y los errores
  están en español, y el 100 % de las confirmaciones muestra la descripción, el valor y la fecha
  del registro que se va a eliminar.

## Assumptions

- La eliminación es física y definitiva: no hay papelera, ni "deshacer", ni recuperación de
  registros eliminados, ni historial de eliminaciones.
- La confirmación es una ventana o aviso dentro de la web (no una página aparte) y se puede
  cancelar con su botón, con la tecla de escape o tocando fuera de ella.
- "Sin contenido" es la respuesta de éxito natural para una eliminación, y "no encontrado" usa
  la misma forma de error que ya tienen las demás operaciones sobre ingresos y gastos; el
  detalle lo define el plan al actualizar el contrato.
- Las demás pantallas de la web (historiales, página de inicio y seguimiento del presupuesto)
  ya leen sus datos del backend, así que reflejan la eliminación al volver a consultarlos; esta
  spec no añade actualizaciones en vivo entre pestañas.
- La lista a la que se vuelve es la de ingresos o la de gastos, según el registro eliminado,
  siempre en el mes de la fecha del registro (decisión de la sesión de aclaraciones), no en el
  mes actual ni en el último mes que el usuario tenía seleccionado.
- El cambio del contrato es compatible hacia atrás (añade operaciones), por lo que sube la
  versión menor del contrato actual.
- Quedan fuera de alcance: eliminar categorías y subcategorías, eliminar varios registros a la
  vez, la papelera o la recuperación de registros eliminados, y la app móvil.
