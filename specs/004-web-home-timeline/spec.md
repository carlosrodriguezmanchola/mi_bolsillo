# Feature Specification: Página de inicio con la línea de tiempo del mes

**Feature Branch**: `feat/004-web-home-timeline`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Cambiar la página de inicio de la web (web/), la primera que ve el usuario después de iniciar sesión. Hoy muestra el título "¿Qué quieres hacer?" con cuatro tarjetas (Categorías, Ingresos, Gastos y Presupuesto). Esas tarjetas se quitan: para moverse por la aplicación se usa solo la barra de navegación, que ya tiene esos enlaces. En su lugar, la página muestra los ingresos y los gastos del mes actual (zona America/Bogota) en una sola línea de tiempo agrupada por día. Cada día tiene un encabezado con su fecha, y dentro van sus movimientos ordenados por hora. Cada movimiento indica si es ingreso o gasto, y muestra descripción, categoría, valor y hora. Al abrir la página, la vista queda situada en el día de hoy. Si el usuario se desplaza hacia arriba, ve los días anteriores del mes; si se desplaza hacia abajo, ve los días posteriores. El día de hoy siempre aparece, aunque no tenga movimientos, con un mensaje que lo indique. Los demás días sin movimientos no se muestran. Debe haber una forma de volver al día de hoy después de desplazarse. Arriba se muestran el total de ingresos y el total de gastos del mes. Cada movimiento lleva a su pantalla de detalle para consultarlo o modificarlo. Si el mes no tiene movimientos, la página lo dice con un mensaje claro. Reglas: solo con sesión iniciada; cada usuario ve solo sus datos; textos y errores de la API en español; se permiten movimientos con fecha futura dentro del mes. Esta spec reemplaza la decisión de la spec 003 de que la página de inicio no mostrara datos del usuario. Alcance: solo la web, usando los endpoints que ya existen en contracts/openapi.yaml, sin cambios en el backend. Fuera de alcance: los días de otros meses, gráficos, el balance como dato del backend y la app móvil."

**Casos de uso de origen**: CU-01 "Registrar ingreso"
(`docs/casos_de_uso/CU-01_registrar_ingreso.puml`) y CU-02 "Registrar gasto"
(`docs/casos_de_uso/CU-02_registrar_gasto.puml`). Esta spec no crea movimientos: muestra los que
esos casos de uso registran y lleva a su pantalla de detalle para consultarlos o modificarlos.

**Cambio de alcance (2026-12-11)**: la descripción original limitaba esta spec a la web, sin
cambios en el backend, y dejaba fuera "el balance como dato del backend". Esa limitación se
**reemplaza**: la spec incluye el contrato (`contracts/openapi.yaml`), el backend
(`backend-mi-bolsillo/`) y la web (`web/`). El backend pasa a calcular y entregar los totales y
los saldos, y a devolver la fecha y hora de registro de cada ingreso y gasto. Quedan fuera de
alcance los días de otros meses, los gráficos y la app móvil.

**Cambio de alcance (formato de hora)**: la hora se muestra en 12 horas en **toda** la web, no solo
en la página de inicio (FR-025). Eso toca también los historiales de ingresos y gastos y la
confirmación de registro, que la spec 003 mostraba en 24 horas.

**Fuente de rutas y datos**: `contracts/openapi.yaml`. Ni la web ni el backend definen rutas o
formas de datos fuera del contrato; los cambios al contrato son de esta spec (ver FR-022 y FR-023)
y se hacen primero, antes de tocar el backend y la web.

**Relación con la spec 003** (`specs/003-web-screens/spec.md`): esta spec **reemplaza** la
decisión de la 003 de que la página de inicio mostrara solo el menú de navegación, sin datos del
usuario (aclaración de la sesión 2026-12-11 de la 003 y su requisito FR-007). Del requisito
FR-007 de la 003 sigue vigente todo lo demás: sesión obligatoria, menú disponible en todas las
pantallas privadas y llevar a la página de inicio al usuario con sesión que abre registro o
inicio de sesión.

## Clarifications

### Session 2026-12-11

- Q: ¿Qué hace la página de inicio con las cuatro tarjetas de acceso (Categorías, Ingresos, Gastos y Presupuesto)? → A: Se quitan; el usuario se mueve por la aplicación solo con la barra de navegación, que ya tiene esos enlaces.
- Q: ¿Qué muestra la página de inicio en lugar de las tarjetas? → A: Los ingresos y los gastos del mes actual en una sola línea de tiempo agrupada por día, con el total de ingresos y el total de gastos del mes arriba.
- Q: ¿Qué días aparecen en la línea de tiempo? → A: Los días del mes con movimientos y siempre el día de hoy, aunque no tenga; los demás días sin movimientos no se muestran.
- Q: ¿Se permiten movimientos con fecha futura? → A: Sí, dentro del mes actual; aparecen en su día, después de hoy.
- Q: Dentro de cada día, ¿qué movimiento queda arriba: el más temprano o el más reciente? → A: El más temprano arriba (orden ascendente por hora).
- Q: Cuando el mes no tiene ningún movimiento, ¿se muestra un solo mensaje de mes vacío o ese mensaje junto con el día de hoy? → A: Ambos: el mensaje de mes vacío y, debajo, el día de hoy con su aviso de "sin movimientos".
- Q: ¿Cuántos movimientos al mes debe soportar la página con buen rendimiento? → A: Hasta 500 por mes (ingresos y gastos juntos); con más sigue siendo correcta pero sin garantía de tiempo.
- Q: ¿El "hoy" se actualiza al volver a la página desde otra pantalla con la página abierta de un día para otro? → A: Solo al recargar la página.
- Q: ¿Se muestra un saldo (ingresos menos gastos) o solo los dos totales? → A: Se muestra el saldo del mes y el usuario puede elegir ver el saldo acumulado.
- Q: ¿Qué suma el saldo acumulado? → A: Todo el historial del usuario: ingresos menos gastos de todos los movimientos hasta el final del mes consultado (sin límite de años; reemplaza el límite de 5 años que se había acordado cuando la web tenía que leer mes por mes).
- Q: ¿Dónde se calculan los totales y los saldos? → A: En el backend (`backend-mi-bolsillo/`), no en la web: la web solo los muestra.
- Q: ¿Cuántos endpoints para los saldos? → A: Uno solo, que devuelve el total de ingresos, el total de gastos, el saldo del mes y el saldo acumulado de un mes.
- Q: ¿El backend debe devolver la fecha y hora de registro de cada ingreso y gasto? → A: Sí: un campo nuevo con el momento en que se registró el movimiento, que se usa para desempatar el orden entre movimientos de la misma fecha y hora.
- Q: ¿Estos cambios del backend van en esta spec o en otra? → A: Se amplía esta spec (004) para que cubra contrato, backend y web.
- Q: ¿El formato de 12 horas debe aplicarse solo a la línea de tiempo de la página de inicio o a todas las horas que muestra la web? → A: A toda la web: la línea de tiempo, los historiales de ingresos y gastos y la confirmación de registro.
- Q: ¿Cómo debe verse exactamente la hora en 12 horas? → A: Sin cero a la izquierda y con a. m. o p. m. en minúsculas y con puntos, como `7:45 p. m.`; mediodía `12:00 p. m.` y medianoche `12:00 a. m.`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver el mes en una línea de tiempo situada en hoy (Priority: P1)

Una persona inicia sesión y, en lugar de un menú de tarjetas, ve en la página de inicio lo que
ha pasado con su dinero este mes: arriba, el total de ingresos, el total de gastos y el saldo del mes; debajo,
una sola línea de tiempo con sus ingresos y sus gastos agrupados por día. Cada día tiene un
encabezado con su fecha y, dentro, sus movimientos ordenados por hora. Cada movimiento dice si es
un ingreso o un gasto y muestra su descripción, su categoría, su valor y su hora. Al abrir la
página, la vista queda situada en el día de hoy, sin que la persona tenga que buscarlo.

**Why this priority**: es la razón del cambio: que lo primero que ve el usuario sea su
actividad del mes y no un menú que la barra de navegación ya ofrece. Sin esta historia la página
de inicio no aporta datos.

**Independent Test**: con una cuenta que tiene ingresos y gastos repartidos en varios días del
mes actual, iniciar sesión y comprobar que aparecen los dos totales del mes, que los movimientos
están agrupados por día con su fecha, que dentro de cada día van por hora, que cada uno indica
tipo, descripción, categoría, valor y hora, y que la vista queda en el día de hoy.

**Acceptance Scenarios**:

1. **Given** un usuario con sesión iniciada y movimientos en el mes actual, **When** abre la
   página de inicio, **Then** no ve el título "¿Qué quieres hacer?" ni las tarjetas de
   Categorías, Ingresos, Gastos y Presupuesto, y sí ve el total de ingresos, el total de gastos y
   el saldo del mes arriba y la línea de tiempo debajo.
2. **Given** un día con tres movimientos (un ingreso y dos gastos) registrados a distintas
   horas, **When** el usuario ve ese día, **Then** el día tiene un encabezado con su fecha y los
   tres movimientos aparecen en orden de hora, mezclando ingresos y gastos en la misma lista.
3. **Given** un movimiento en pantalla, **When** el usuario lo mira, **Then** ve de forma
   inequívoca si es un ingreso o un gasto (con una palabra, no solo con un color) y ve su
   descripción, su categoría, su valor y su hora.
4. **Given** un mes con movimientos en días anteriores y posteriores a hoy, **When** el usuario
   abre la página, **Then** la vista queda situada en el día de hoy, con ese día visible al
   cargar, sin pasos adicionales.
5. **Given** ingresos que suman 3.000.000,00 y gastos que suman 1.250.500,00 en el mes actual,
   **When** el usuario abre la página, **Then** el total de ingresos muestra 3.000.000,00 y el
   total de gastos muestra 1.250.500,00, y el saldo del mes muestra 1.749.500,00, aunque parte de
   esos movimientos no estén visibles aún en pantalla.
6. **Given** un usuario que cambia de cuenta (cierra sesión e inicia con otra), **When** abre la
   página de inicio, **Then** solo ve los movimientos y los totales de su propia cuenta.

---

### User Story 2 - Recorrer los días del mes y volver a hoy (Priority: P2)

Desde el día de hoy, la persona se desplaza hacia arriba para ver los días anteriores del mes o
hacia abajo para ver los días posteriores (donde hay movimientos con fecha futura). Los días del
mes que no tienen movimientos no aparecen, así que el recorrido no tiene huecos vacíos. Después
de desplazarse lejos, un control le permite volver al día de hoy de un solo paso.

**Why this priority**: sin poder recorrer el resto del mes, la línea de tiempo solo serviría para
hoy; y sin volver a hoy, una persona que subió al día 1 de un mes con muchos movimientos tendría
que desplazarse a mano para regresar.

**Independent Test**: con un mes que tenga movimientos en los días 3, 10, hoy, 25 y 28, y ninguno
en los demás, desplazarse hacia arriba y comprobar que se llega a los días 10 y 3 (y no a días
intermedios vacíos), desplazarse hacia abajo y comprobar que se llega al 25 y al 28, y usar el
control de volver a hoy y comprobar que la vista regresa al día de hoy.

**Acceptance Scenarios**:

1. **Given** la página abierta en el día de hoy y días anteriores del mes con movimientos,
   **When** el usuario se desplaza hacia arriba, **Then** ve esos días anteriores, del más
   reciente al más antiguo a medida que sube.
2. **Given** la página abierta en el día de hoy y días posteriores del mes con movimientos de
   fecha futura, **When** el usuario se desplaza hacia abajo, **Then** ve esos días, del más
   cercano al más lejano a medida que baja.
3. **Given** un mes sin movimientos entre el día 10 y el día 25, **When** el usuario recorre la
   línea de tiempo, **Then** esos días intermedios no aparecen y entre el día 10 y el 25 no hay
   encabezados vacíos.
4. **Given** el usuario desplazado lejos del día de hoy, **When** usa el control para volver a
   hoy, **Then** la vista regresa al día de hoy.
5. **Given** el usuario con el día de hoy ya a la vista, **When** mira la página, **Then** el
   control de volver a hoy no estorba ni induce a error (no se muestra, o no tiene efecto visible).
6. **Given** un movimiento de fecha futura dentro del mes, **When** el usuario recorre la línea
   de tiempo, **Then** el movimiento aparece en el día de su fecha, después del día de hoy.
7. **Given** el primer día del mes y el último día del mes con movimientos, **When** el usuario
   llega al principio o al final de la línea de tiempo, **Then** no se le ofrece ni se le carga
   ningún día de otro mes.

---

### User Story 3 - Entender los días y los meses sin movimientos (Priority: P3)

Si hoy no ha pasado nada, la persona igual ve el día de hoy en la línea de tiempo, con un mensaje
que dice que ese día no tiene movimientos, y puede ubicarse desde ahí. Si el mes entero no tiene
movimientos, la página lo dice con un mensaje claro en lugar de quedar en blanco.

**Why this priority**: son los estados vacíos de una cuenta nueva o de un inicio de mes; no
aportan datos, pero sin ellos la página parecería rota.

**Independent Test**: con una cuenta sin movimientos, abrir la página y comprobar el mensaje del
mes vacío, los totales en cero y el día de hoy con su mensaje; con una cuenta que tenga
movimientos en el mes pero ninguno hoy, comprobar que hoy aparece con su mensaje entre los días
vecinos con movimientos.

**Acceptance Scenarios**:

1. **Given** un usuario con movimientos en el mes pero ninguno hoy, **When** abre la página,
   **Then** el día de hoy aparece en la línea de tiempo con su encabezado de fecha y un mensaje
   que indica que no tiene movimientos, ubicado entre los días anteriores y posteriores que sí
   los tienen.
2. **Given** un usuario sin ningún movimiento en el mes actual, **When** abre la página,
   **Then** ve un mensaje claro de que este mes no tiene movimientos, ambos totales en 0,00 y el
   día de hoy con su mensaje de que no tiene movimientos.
3. **Given** un día distinto de hoy sin movimientos, **When** el usuario recorre la línea de
   tiempo, **Then** ese día no aparece.

---

### User Story 4 - Abrir un movimiento para consultarlo o modificarlo (Priority: P4)

La persona toca un movimiento de la línea de tiempo y llega a su pantalla de detalle, la misma
que ya existe para ingresos y para gastos, donde lo consulta y, si quiere, lo modifica. Al volver
a la página de inicio, ve la línea de tiempo, los totales y los saldos con el cambio ya reflejado.

**Why this priority**: convierte la línea de tiempo en un punto de partida para corregir datos
sin pasar por el historial; las pantallas de detalle ya existen, así que solo hace falta llegar
a ellas.

**Independent Test**: abrir un ingreso y un gasto desde la línea de tiempo, comprobar que cada
uno lleva a su propio detalle, modificar el valor de uno y volver a la página de inicio y
comprobar el valor nuevo y los totales actualizados.

**Acceptance Scenarios**:

1. **Given** un ingreso en la línea de tiempo, **When** el usuario lo elige, **Then** se abre la
   pantalla de detalle de ese ingreso.
2. **Given** un gasto en la línea de tiempo, **When** el usuario lo elige, **Then** se abre la
   pantalla de detalle de ese gasto.
3. **Given** un movimiento cuyo valor se modificó en su pantalla de detalle, **When** el usuario
   vuelve a la página de inicio, **Then** el movimiento muestra el valor nuevo y el total del
   mes correspondiente (ingresos o gastos) y el saldo reflejan la diferencia.
4. **Given** un movimiento cuya fecha se cambió a un día de otro mes, **When** el usuario vuelve
   a la página de inicio, **Then** ese movimiento ya no aparece y los totales y el saldo del
   mes se recalculan sin él.
5. **Given** un movimiento nuevo registrado con fecha de hoy, **When** el usuario vuelve a la
   página de inicio, **Then** aparece en el día de hoy y sus totales lo incluyen.

---

---

### User Story 5 - Ver el saldo del mes y el saldo acumulado (Priority: P5)

Junto a los totales, la persona ve el saldo del mes (lo que ingresó menos lo que gastó en el mes
actual). Si quiere saber cuánto lleva en total, elige ver el saldo acumulado: ingresos menos
gastos de todo su historial, hasta el final del mes. Puede volver al saldo del mes con la misma
opción. Los valores los calcula el backend; la web solo los muestra.

**Why this priority**: el saldo resume la situación del mes de un vistazo y el acumulado responde
cuánto dinero ha quedado en total, pero la línea de tiempo y los totales ya aportan valor sin
él.

**Independent Test**: con una cuenta con movimientos en el mes actual y en meses y años
anteriores, comprobar que el saldo del mes es ingresos menos gastos del mes, elegir el acumulado
y comprobar que suma todo el historial hasta el final del mes actual, y volver al saldo del mes.

**Acceptance Scenarios**:

1. **Given** ingresos de 3.000.000,00 y gastos de 1.250.500,00 en el mes actual, **When** el
   usuario abre la página, **Then** ve el saldo del mes 1.749.500,00 junto a los dos totales, con
   la etiqueta que indica que es el saldo **del mes**.
2. **Given** gastos mayores que los ingresos del mes, **When** el usuario ve el saldo del mes,
   **Then** el saldo se muestra como negativo, con signo menos y no solo con color.
3. **Given** un usuario con movimientos en meses y años anteriores y en el mes actual, **When**
   elige ver el saldo acumulado, **Then** ve el resultado de sumar todos sus ingresos y restar
   todos sus gastos hasta el final del mes actual, con la etiqueta que indica que es el saldo
   **acumulado**.
4. **Given** movimientos de hace más de 5 años, **When** el usuario ve el saldo acumulado,
   **Then** esos movimientos también se cuentan (el acumulado no tiene límite de años).
5. **Given** el saldo acumulado a la vista, **When** el usuario vuelve a la otra opción,
   **Then** ve de nuevo el saldo del mes, sin esperas: los dos saldos ya llegaron con la página.
6. **Given** movimientos con fecha de un mes posterior al actual, **When** el usuario ve el saldo
   acumulado, **Then** esos movimientos no se cuentan.
7. **Given** que el backend no pudo calcular los saldos, **When** el usuario abre la página,
   **Then** ve el mensaje de error en español con la opción de reintentar y ningún total ni saldo
   parcial (FR-019).

### Edge Cases

- **Movimientos antiguos sin fecha y hora de registro**: los ingresos y gastos que ya existían
  antes de este cambio no tienen ese dato; se tratan como los más antiguos al desempatar y la
  página los muestra igual (FR-023).
- **Usuario sin meses anteriores**: el saldo acumulado es igual al saldo del mes.
- **Movimientos de meses posteriores al actual**: no cuentan en el saldo acumulado, que llega
  hasta el final del mes actual.
- **Mes consultado distinto del actual**: el saldo acumulado llega hasta el final del mes
  consultado, no hasta hoy.
- **Mes con hasta 500 movimientos**: la página sigue mostrando los totales correctos del mes
  completo (los entrega el backend, no se suman en pantalla) y la línea de tiempo se puede
  recorrer completa sin dejar días fuera.
- **Falla al cargar los datos**: si la API no responde o rechaza la consulta, la página muestra
  un mensaje de error en español con una forma de reintentar; nunca muestra totales ni días
  parciales como si fueran los del mes completo.
- **Un tipo de movimiento falla y el otro no**: se trata como falla de la página completa (no se
  muestran los ingresos sin los gastos ni al revés), porque los totales y el orden del día
  dependerían de datos incompletos.
- **Día con ingresos y gastos a la misma hora**: ambos aparecen en ese día y siguen un orden
  estable (el de la fecha y hora de registro); el orden entre ellos no cambia entre una carga y
  otra.
- **Movimiento a las 23:59 o a las 00:00**: aparece en el día que indica su fecha y hora,
  exactamente como la escribió el usuario, sin desplazarse a otro día por la zona horaria del
  navegador.
- **Primer o último día del mes**: un movimiento de ese día aparece en el mes actual; un
  movimiento del día siguiente al último o anterior al primero pertenece a otro mes y no
  aparece.
- **Cambio de día con la página abierta**: si la página queda abierta al pasar la medianoche, el
  "hoy" y el mes siguen siendo los de la última carga hasta que el usuario recargue la página.
  Volver a la página desde otra pantalla no garantiza actualizarlos.
- **Movimiento sin subcategoría o con descripción larga**: se muestra completo sin romper el
  diseño (el texto largo se ajusta o se recorta de forma que siga siendo legible y se pueda
  consultar entero en el detalle).
- **Sesión vencida**: se comporta como en las demás pantallas privadas (renovación transparente
  o llevar a iniciar sesión con un aviso en español, y devolver a la página de inicio al volver).
- **Anchos de ventana angostos (desde 360 px)**: la línea de tiempo, los totales y el control de
  volver a hoy se usan sin desplazamiento horizontal.
- **Día de hoy sin movimientos y sin otros días**: es el estado de la cuenta nueva (ver
  Historia 3, escenario 2).

## Requirements *(mandatory)*

### Functional Requirements

**Contenido de la página de inicio**

- **FR-001**: La página de inicio MUST dejar de mostrar el título "¿Qué quieres hacer?" y las
  cuatro tarjetas de acceso a Categorías, Ingresos, Gastos y Presupuesto. El usuario MUST
  moverse por la aplicación solo con la barra de navegación existente; esta spec no cambia sus
  enlaces.
- **FR-002**: La página de inicio MUST mostrar los ingresos y los gastos del **mes actual**,
  calculado en la zona `America/Bogota` (no en la del navegador), mezclados en una sola línea de
  tiempo, no en dos listas separadas.
- **FR-003**: La línea de tiempo MUST agrupar los movimientos por día. Cada día MUST tener un
  encabezado con su fecha, legible en español (con el día de la semana, el día del mes y el mes),
  y sus movimientos MUST ir ordenados por hora de forma que el más temprano quede arriba.
- **FR-004**: Cada movimiento MUST indicar si es un **ingreso** o un **gasto** con un texto
  visible (no solo con color o ícono) y MUST mostrar su descripción, el nombre de su categoría,
  su valor y su hora (horas y minutos) en formato de 12 horas, con a. m. o p. m. (FR-025). Los valores MUST mostrarse como en las demás pantallas:
  con separador de miles y dos decimales, sin conversión de moneda.
- **FR-005**: Los días MUST ordenarse de forma cronológica: los anteriores arriba y los
  posteriores abajo, con el día de hoy entre ambos grupos.
- **FR-006**: Al abrir la página, la vista MUST quedar situada en el día de hoy, con ese día
  visible sin que el usuario se desplace.
- **FR-007**: El usuario MUST poder desplazarse hacia arriba para ver los días anteriores del mes
  actual y hacia abajo para ver los días posteriores del mes actual. La línea de tiempo MUST
  llegar hasta el primer y el último día del mes que tengan movimientos, y MUST NOT mostrar días
  de otros meses.
- **FR-008**: El día de hoy MUST aparecer siempre en la línea de tiempo, aunque no tenga
  movimientos; en ese caso MUST mostrar un mensaje en español que indique que ese día no tiene
  movimientos. Los demás días sin movimientos MUST NOT mostrarse.
- **FR-009**: Cuando el día de hoy no esté a la vista, la página MUST ofrecer un control visible
  y alcanzable con teclado para volver al día de hoy desde cualquier punto de la línea de tiempo; al usarlo, la vista MUST quedar
  situada en el día de hoy.
- **FR-010**: Arriba de la línea de tiempo, la página MUST mostrar el **total de ingresos** y el
  **total de gastos** del mes actual. Cada total MUST ser la suma de todos los movimientos de su
  tipo en el mes, incluidos los que aún no estén visibles en pantalla y los de fecha futura
  dentro del mes. Los totales y los saldos MUST calcularlos el backend y la web solo los muestra.
- **FR-010a**: Junto a los totales, la página MUST mostrar el **saldo del mes**: total de
  ingresos menos total de gastos del mes actual, con una etiqueta que diga que es el saldo del
  mes. Un saldo negativo MUST mostrarse con signo menos, no solo con color.
- **FR-010b**: La página MUST ofrecer una opción, alcanzable con teclado, para ver el **saldo
  acumulado** en lugar del saldo del mes, y para volver al saldo del mes. El saldo acumulado es
  el total de todos los ingresos menos el total de todos los gastos del usuario, de todos los
  meses hasta el final del mes consultado, incluidos los movimientos de fecha futura dentro de
  ese mes y sin contar los de meses posteriores. La opción MUST llevar una etiqueta que diga que
  es el acumulado. Por defecto la página MUST mostrar el saldo del mes. El total de ingresos y el
  total de gastos siguen siendo los del mes en ambas opciones. Los dos saldos MUST llegar con la
  página: alternar entre ellos no hace una consulta nueva.
- **FR-011**: Un movimiento con fecha futura dentro del mes actual MUST aparecer en el día de su
  fecha y contarse en el total de su tipo.
- **FR-012**: Cuando el mes actual no tiene ningún movimiento, la página MUST mostrar un mensaje
  claro en español que lo diga, los dos totales y el saldo del mes en 0,00 y el día de hoy con
  su mensaje de que no tiene movimientos (FR-008).

**Detalle de un movimiento**

- **FR-013**: Cada movimiento MUST ser un enlace (alcanzable con teclado) a su pantalla de
  detalle: el ingreso, a la pantalla de detalle de ingresos, y el gasto, a la de gastos, donde el
  usuario lo consulta y lo modifica. Esta spec no cambia esas pantallas.
- **FR-014**: Al volver a la página de inicio tras modificar o registrar un movimiento, la línea
  de tiempo, los totales y los saldos MUST reflejar el dato actual (incluido que un movimiento cambie de día
  o salga del mes actual); la página MUST NOT mostrar datos de una consulta anterior al cambio.

**Reglas generales**

- **FR-015**: La página de inicio MUST abrirse solo con sesión iniciada; sin sesión MUST llevar a
  iniciar sesión, como las demás pantallas privadas. Un usuario con sesión que abra registro o
  inicio de sesión MUST llegar a la página de inicio.
- **FR-016**: La página MUST mostrar únicamente los datos del usuario con sesión iniciada. Al
  cerrar sesión e iniciar con otra cuenta, MUST NOT quedar ningún movimiento, total ni día de la
  cuenta anterior, tampoco al usar los botones "atrás" y "adelante" del navegador.
- **FR-017**: Todos los textos de la página (encabezados, etiquetas, mensajes de estado vacío y
  mensajes de error) MUST estar en español. Cuando la API devuelva un error, la página MUST
  mostrar su mensaje en español y MUST NOT mostrar mensajes técnicos ni sin traducir.
- **FR-018**: La fecha y la hora de los movimientos MUST mostrarse tal como están guardadas
  (fecha y hora local, sin zona horaria ni milisegundos), de modo que un movimiento nunca cambie
  de día ni de mes por la zona horaria del navegador. El "hoy" y el "mes actual" MUST calcularse
  en la zona `America/Bogota`.
- **FR-019**: Mientras se cargan los datos, la página MUST mostrar un estado de carga; ante una
  falla de carga MUST mostrar un mensaje de error con la opción de reintentar y MUST NOT mostrar
  totales, saldos ni días incompletos como si fueran los del mes entero.
- **FR-020**: La página MUST poder usarse completa solo con teclado (recorrer los movimientos,
  abrir uno y usar el control de volver a hoy) y sin desplazamiento horizontal desde 360 px de
  ancho.
- **FR-021**: Esta spec MUST resolverse en tres capas, en este orden: el contrato
  (`contracts/openapi.yaml`), el backend (`backend-mi-bolsillo/`) y la web (`web/`), regenerando
  el cliente de la API entre el backend y la web. Los cambios al contrato solo agregan datos (no
  rompen a quienes ya lo usan).

**Servicio de saldos y fecha de registro (backend)**

- **FR-022**: El backend MUST ofrecer una consulta de saldos de un mes (`AAAA-MM`; si se omite,
  el mes actual en la zona de la aplicación) que devuelva, para el usuario con sesión: el mes
  consultado, el **total de ingresos** del mes, el **total de gastos** del mes, el **saldo del
  mes** (ingresos menos gastos) y el **saldo acumulado** (ingresos menos gastos de todo el
  historial hasta el final de ese mes). Los valores son dinero con dos decimales, sin pérdida de
  exactitud. La consulta MUST rechazar un mes con formato inválido con un error en español, MUST
  exigir sesión y MUST considerar únicamente los datos del usuario autenticado.
- **FR-023**: Cada ingreso y cada gasto que entrega el backend MUST incluir la **fecha y hora de
  registro**: el momento, en la zona de la aplicación, sin zona horaria en el texto y sin
  milisegundos, en que el usuario lo registró. El dato se guarda al registrar y no cambia al
  modificar el movimiento. Los movimientos que ya existían no lo tienen: la respuesta MUST
  indicar que no hay valor, sin inventar uno.
- **FR-024**: Dos movimientos con la misma fecha y hora MUST ordenarse así: primero el de menor
  fecha y hora de registro (los que no la tienen, como los más antiguos); si siguen empatados,
  primero el ingreso y después el gasto; y entre dos del mismo tipo, el de identificador menor.
- **FR-025**: Toda hora que muestre la web MUST estar en formato de 12 horas, con a. m. o p. m.,
  sin segundos y sin cero a la izquierda en la hora (`8:00 a. m.`, `12:30 p. m.`, `7:45 p. m.`,
  `11:59 p. m.`; el mediodía es `12:00 p. m.` y la medianoche `12:00 a. m.`): la línea de tiempo de la página de inicio, los historiales de ingresos y gastos y
  la confirmación de registro. Solo cambia cómo se muestra: la hora se sigue guardando y
  ordenando como fecha y hora local (FR-018), así que ningún movimiento cambia de día ni de
  orden. El campo de fecha y hora de los formularios lo dibuja el navegador y queda como está.

### Key Entities *(include if feature involves data)*

- **Movimiento**: un ingreso o un gasto del usuario. Tiene un tipo (ingreso o gasto), una
  descripción, una categoría, un valor, una fecha y hora local del movimiento y, desde esta spec,
  la fecha y hora en que se registró. Es la unidad que se muestra en la línea de tiempo y lleva a
  su detalle. Ya existe en el contrato (`IncomeResponse` y `ExpenseResponse`); esta spec agrega
  el campo de fecha y hora de registro.
- **Día de la línea de tiempo**: una fecha del mes actual con su encabezado y la lista de
  movimientos de ese día ordenados por hora. Existe en pantalla solo si tiene movimientos o si es
  el día de hoy; no es un dato guardado.
- **Saldos de un mes**: lo que entrega el backend para un mes y un usuario: total de ingresos del
  mes, total de gastos del mes, saldo del mes (ingresos menos gastos, puede ser negativo) y saldo
  acumulado (ingresos menos gastos de todo el historial hasta el final de ese mes). Es un dato
  calculado, no guardado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de las veces que un usuario con sesión abre la página de inicio, ve su
  actividad del mes (o el mensaje de mes vacío) en lugar de las tarjetas de acceso, sin dar
  ningún paso adicional.
- **SC-002**: El día de hoy está a la vista al terminar de cargar la página en el 100 % de las
  aperturas, sin que el usuario se desplace, aunque el mes tenga hasta 500 movimientos.
- **SC-003**: Desde cualquier punto de la línea de tiempo, el usuario vuelve al día de hoy en 1
  interacción.
- **SC-004**: Un usuario encuentra cualquier movimiento del mes actual desplazándose por la
  línea de tiempo, sin pasar de página ni cambiar de pantalla, y llega a su detalle en 1
  interacción más.
- **SC-005**: Los dos totales del mes coinciden en el 100 % de los casos, al centavo, con la suma
  de los valores de los movimientos del mes del usuario, incluidos los de fecha futura, y el
  saldo del mes es exactamente su diferencia.
- **SC-006**: Un movimiento registrado a cualquier hora del día, incluidas las 23:59 y las
  00:00, aparece siempre en el día y con la hora que indica su fecha, sin importar la zona
  horaria del navegador.
- **SC-007**: Ningún día distinto de hoy y sin movimientos aparece en la línea de tiempo, y
  ningún día de otro mes aparece nunca (0 apariciones en las pruebas).
- **SC-008**: Tras cerrar sesión e iniciar con otra cuenta, el usuario ve el 0 % de los datos
  de la cuenta anterior en la página de inicio.
- **SC-009**: En un mes con 500 movimientos (ingresos y gastos juntos), la parte inicial de la página (totales y día
  de hoy) se muestra en menos de 3 segundos en una conexión doméstica normal.
- **SC-010**: El 100 % de los mensajes de error y de estado vacío de la página se muestran en
  español, y tras una falla de carga el usuario puede reintentar sin recargar la aplicación.
- **SC-011**: La página se puede recorrer completa solo con teclado y se usa sin desplazamiento
  horizontal en anchos de ventana desde 360 px.
- **SC-012**: El saldo acumulado coincide en el 100 % de los casos, al centavo, con ingresos menos
  gastos de todos los movimientos del usuario hasta el final del mes consultado, y alternar entre
  el saldo del mes y el acumulado toma 1 interacción y ninguna espera.
- **SC-013**: El orden de dos movimientos con la misma fecha y hora es el mismo en el 100 % de las
  cargas (determinista) y respeta el orden de registro cuando existe la fecha y hora de registro.

## Assumptions

- **Dependencia del backend**: el contrato ya ofrece el historial de ingresos y el de gastos de
  un mes, paginados, y las pantallas de detalle de cada uno (specs `002-categories-transactions`
  y `003-web-screens`). Esta spec agrega a ese backend la consulta de saldos y el campo de fecha
  y hora de registro; el plan define cómo.
- **Totales y saldos en el backend**: el backend los calcula con una suma sobre los datos del
  usuario, no la web, así que no hace falta leer todo el historial desde el navegador y el
  acumulado no tiene límite de años. La web sigue leyendo los movimientos del mes completo (todas
  las páginas) para dibujar la línea de tiempo, pero no suma nada.
- **Fecha y hora de registro de los movimientos antiguos**: los ingresos y gastos que ya existen
  no tienen ese dato y no se rellena de forma retroactiva: el valor queda vacío.
- **Formato de hora y de valores**: la hora se muestra en 12 horas, con a. m. o p. m. y sin
  segundos y sin cero a la izquierda (`7:45 p. m.`), en toda la web (FR-025; antes la spec 003 la
  mostraba en 24 horas), y los valores con
  el formato colombiano (punto para los miles, coma para los decimales), igual que en el resto
  de la web (spec 003).
- **Opción de acumulado**: la página abre siempre con el saldo del mes; la elección del
  acumulado no se conserva entre visitas. Ambos saldos llegan en la misma consulta de la página.
- **Zona horaria**: la zona de la aplicación es `America/Bogota`; el "hoy" y el "mes actual" se
  calculan en esa zona, no en la del navegador, igual que en la spec 003.
- **Orden dentro del día**: por hora ascendente (el más temprano arriba), coherente con una línea
  de tiempo que avanza hacia abajo (confirmado en la sesión de aclaraciones). Los desempates
  siguen FR-024 (fecha y hora de registro, después el ingreso antes que el gasto, después el
  identificador menor).
- **Mes vacío y día de hoy**: cuando el mes no tiene movimientos, se muestran a la vez el mensaje
  del mes vacío y el día de hoy con su propio mensaje, para cumplir las dos reglas por igual
  (confirmado en la sesión de aclaraciones).
- **Control de volver a hoy**: se ofrece cuando el día de hoy no está a la vista; el plan define
  su ubicación y su aspecto. Si el día de hoy ya se ve, no hace falta mostrarlo.
- **Qué se muestra de cada movimiento**: tipo, descripción, categoría, valor y hora. La
  subcategoría, el método de pago o de recepción y el resto de datos se consultan en el detalle.
- **Barra de navegación**: ya contiene los enlaces a Categorías, Ingresos, Gastos y Presupuesto
  y un enlace a la página de inicio (spec 003, FR-007); esta spec no la modifica.
- **Posición al volver**: al regresar a la página de inicio desde un detalle, la vista queda de
  nuevo en el día de hoy (no se conserva la posición de desplazamiento anterior).
- **Los demás meses**: para ver otro mes el usuario sigue usando los historiales de ingresos y
  de gastos, que tienen selector de mes; la línea de tiempo es solo del mes actual.
- **Moneda y navegadores**: igual que en la spec 003: cifras con separador de miles y dos
  decimales sin divisa; navegadores web actuales con conexión estable; responsive pero sin
  funciones específicas de teléfono.
- **Fuera de alcance**: los días de otros meses (la línea de tiempo), los gráficos y la app
  móvil. El saldo como dato del backend **sí** está en alcance (cambio del 2026-12-11).
