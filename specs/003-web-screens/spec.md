# Feature Specification: Pantallas de la web

**Feature Branch**: `feat/003-web-screens`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Pantallas de la web (carpeta web/) para usar la API que ya expone el backend. Se basan en los casos de uso CU-01 a CU-05 de docs/casos_de_uso/, y contracts/openapi.yaml es la única fuente de las rutas y los datos. El usuario puede: registrarse (CU-05), iniciar sesión (CU-04) y mantener la sesión abierta mientras usa la aplicación; gestionar sus categorías de ingreso y de gasto con su logo, sus subcategorías y el límite de presupuesto opcional de las de gasto (CU-03); registrar, consultar y modificar sus ingresos (CU-01) y gastos (CU-02) con descripción, valor, fecha y hora, categoría, subcategoría opcional y método de pago o de recepción; ver el historial de ingresos y el de gastos de un mes, paginado y del más reciente al más antiguo, con el mes actual por defecto y la opción de cambiar de mes; y ver cuánto lleva gastado de cada categoría en un mes, con una alerta cuando supera su límite, incluida la que devuelve la API al registrar un gasto. Reglas: las pantallas privadas solo se abren con sesión iniciada; cada usuario solo ve sus propios datos; los textos están en español y se muestran los mensajes de error que devuelve la API; la fecha y hora se manejan sin zona horaria ni milisegundos (America/Bogota). Alcance: solo la web. Si hace falta un cambio mínimo en el backend para que la web pueda llamarlo, se declara en el plan. Fuera de alcance: la app móvil, la consulta del balance y el borrado de registros, porque la API todavía no los ofrece."

**Casos de uso de origen**: CU-01 "Registrar ingreso"
(`docs/casos_de_uso/CU-01_registrar_ingreso.puml`), CU-02 "Registrar gasto"
(`docs/casos_de_uso/CU-02_registrar_gasto.puml`), CU-03 "Registrar categoría"
(`docs/casos_de_uso/CU-03_registrar_categoria.puml`), CU-04 "Iniciar sesión"
(`docs/casos_de_uso/CU-04_iniciar_sesion.puml`) y CU-05 "Registrarse"
(`docs/casos_de_uso/CU-05_registrarse.puml`).

**Fuente de rutas y datos**: `contracts/openapi.yaml`. La web no define ninguna ruta ni forma
de datos propia; si algo no está en el contrato, esta spec no lo pide.

## Clarifications

### Session 2026-12-11

- Q: ¿Qué debe mostrar la "pantalla principal" a la que llega el usuario después de iniciar sesión? → A: Solo un menú de navegación a Categorías, Ingresos, Gastos y Presupuesto, sin datos propios. *(Reemplazado por la spec [004-web-home-timeline](../004-web-home-timeline/spec.md): la pantalla principal ahora muestra la línea de tiempo del mes.)*
- Q: ¿Cómo debe indicar el usuario el logo de una categoría o subcategoría en el formulario? → A: Eligiéndolo de un conjunto de íconos predefinidos de una biblioteca de íconos (React Icons o Font Awesome, a decidir en el plan); el usuario asigna el ícono a cada categoría o subcategoría y no escribe texto libre.
- Q: ¿La web debe adaptarse a distintos anchos de pantalla? → A: Sí, de forma responsive, pero sin programar para teléfonos: no hay versión ni funciones específicas de teléfono; eso corresponde a la app móvil, fuera de alcance.
- Q: ¿Qué debe pasar con la sesión cuando el usuario cierra la pestaña o el navegador y vuelve a abrir la aplicación antes de que pase la semana de vigencia? → A: La sesión se conserva hasta que venza la renovación (1 semana) o el usuario cierre sesión.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Entrar a la aplicación y mantener la sesión (Priority: P1)

Una persona nueva se registra con su nombre, email y clave; luego inicia sesión con su email y
su clave y llega a la pantalla principal. Mientras usa la aplicación su sesión se mantiene
abierta sin pedirle la clave a cada rato. Las pantallas privadas no se pueden abrir sin una
sesión iniciada: quien intenta abrirlas es llevado a iniciar sesión. Puede cerrar su sesión
desde la aplicación.

**Why this priority**: todas las demás pantallas son privadas; sin registro, inicio de sesión
y una sesión que se sostiene, ninguna otra historia se puede usar ni probar.

**Independent Test**: registrar una cuenta nueva, iniciar sesión con ella, comprobar que se
llega a la pantalla principal, que una pantalla privada abierta sin sesión lleva a iniciar
sesión y que, tras cerrar la sesión, ya no se puede volver a una pantalla privada.

**Acceptance Scenarios**:

1. **Given** una persona sin cuenta en la pantalla de registro, **When** escribe nombre, email
   y clave válidos y confirma, **Then** la cuenta se crea, se le informa que ya puede iniciar
   sesión y se le lleva a la pantalla de inicio de sesión.
2. **Given** un email que ya pertenece a otra cuenta, **When** intenta registrarse con él,
   **Then** la pantalla muestra el mensaje que devuelve la API ("El email ya está registrado.")
   y no se crea otra cuenta.
3. **Given** un usuario con cuenta en la pantalla de inicio de sesión, **When** escribe su
   email y su clave correctos, **Then** la sesión queda iniciada y llega a la pantalla
   principal, que solo muestra el menú de navegación a Categorías, Ingresos, Gastos y
   Presupuesto, sin datos propios.
4. **Given** un usuario en la pantalla de inicio de sesión, **When** escribe credenciales
   incorrectas, **Then** ve el mensaje que devuelve la API ("Email o clave incorrectos.") y
   sigue en la pantalla sin sesión.
5. **Given** un usuario con sesión iniciada que lleva más de una hora usando la aplicación,
   **When** sigue consultando o registrando datos, **Then** la sesión se renueva sin que tenga
   que volver a escribir su clave y no pierde lo que estaba haciendo.
6. **Given** un usuario con sesión iniciada que cierra el navegador, **When** vuelve a abrir la
   aplicación antes de que pase una semana desde que inició sesión, **Then** entra directo a
   sus pantallas privadas sin escribir de nuevo su clave.
7. **Given** un usuario cuya sesión ya no se puede renovar (pasó una semana desde que inició
   sesión), **When** intenta usar una pantalla privada, **Then** se le lleva a iniciar sesión
   con un aviso en español de que debe volver a hacerlo.
8. **Given** una persona sin sesión, **When** intenta abrir directamente una pantalla privada,
   **Then** se le lleva a iniciar sesión y, al lograrlo, llega a la pantalla que quería abrir.
9. **Given** un usuario con sesión iniciada, **When** cierra su sesión, **Then** vuelve a la
   pantalla de inicio de sesión y las pantallas privadas dejan de abrirse.
10. **Given** un usuario con sesión iniciada, **When** abre la pantalla de registro o la de
   inicio de sesión, **Then** se le lleva a la pantalla principal.

---

### User Story 2 - Organizar categorías y subcategorías (Priority: P2)

Un usuario con sesión abre el apartado "Categorías" y ve sus categorías de ingreso y de gasto,
cada una con su logo. Crea una categoría indicando nombre, tipo y logo y, si es de gasto,
opcionalmente un límite de presupuesto mensual. Modifica el nombre, el logo y el límite de una
categoría existente (el tipo no se puede cambiar). Dentro de una categoría crea subcategorías
con nombre y logo opcional, y las modifica.

**Why this priority**: todo ingreso y todo gasto se clasifica en una categoría; sin categorías
no se puede registrar ningún movimiento (CU-03 es precondición de CU-01 y CU-02).

**Independent Test**: con una sesión iniciada, crear una categoría de ingreso y una de gasto
con límite, crear una subcategoría en una de ellas, modificar la categoría y la subcategoría,
y comprobar que la lista refleja los cambios y que un nombre repetido es rechazado.

**Acceptance Scenarios**:

1. **Given** un usuario sin categorías, **When** abre "Categorías", **Then** ve un estado vacío
   que lo invita a crear la primera.
2. **Given** el formulario de nueva categoría, **When** escribe nombre, elige el tipo y elige
   un ícono para el logo y presiona "Guardar", **Then** la categoría aparece en su lista con su logo y su tipo.
3. **Given** el formulario de nueva categoría de tipo gasto, **When** indica además un límite
   de presupuesto, **Then** la categoría queda guardada con ese límite y la lista lo muestra.
4. **Given** el formulario de nueva categoría con el tipo "ingreso" elegido, **When** el
   usuario mira los campos, **Then** no se le ofrece el límite de presupuesto.
5. **Given** el formulario de nueva categoría, **When** deja vacío el nombre o no elige un ícono, **Then**
   ve un mensaje de error en español junto al campo y no se guarda nada.
6. **Given** una categoría de gasto "Comida" ya existente, **When** intenta crear otra de gasto
   con el mismo nombre (sin distinguir mayúsculas ni espacios extremos), **Then** ve el mensaje
   que devuelve la API y no se duplica.
7. **Given** una categoría existente, **When** modifica su nombre, su logo o su límite (o quita
   el límite) y guarda, **Then** la lista muestra los nuevos valores; el tipo se muestra pero no
   se puede editar.
8. **Given** una categoría propia, **When** abre su detalle, **Then** ve sus subcategorías por
   orden alfabético y puede crear una con nombre y logo opcional, o modificar una existente,
   incluido quitarle el logo.
9. **Given** una categoría con una subcategoría "Almuerzos", **When** intenta crear otra con el
   mismo nombre en esa categoría, **Then** ve el mensaje que devuelve la API y no se duplica.
10. **Given** la lista de categorías, **When** filtra por tipo (todas, ingreso o gasto),
    **Then** solo ve las del tipo elegido.

---

### User Story 3 - Registrar ingresos y gastos (Priority: P3)

Un usuario con sesión abre el apartado "Ingresos" o "Gastos" y registra un movimiento con
descripción, valor, fecha y hora, categoría, subcategoría opcional (de la categoría elegida) y
método de recepción (ingreso) o de pago (gasto). El movimiento queda guardado y se ve en su
historial. Si registra un gasto de una categoría con límite y supera ese límite en el mes del
gasto, la pantalla muestra la alerta de presupuesto excedido que devuelve la API; el gasto se
guarda de todos modos.

**Why this priority**: es el uso central del producto (CU-01 y CU-02) y la razón de existir de
las categorías.

**Independent Test**: con categorías ya creadas, registrar un ingreso y un gasto, comprobar que
quedan guardados con los datos indicados, y registrar un gasto que supere el límite de su
categoría para ver la alerta.

**Acceptance Scenarios**:

1. **Given** el formulario "Registrar ingresos", **When** completa descripción, valor, fecha y
   hora, categoría de ingreso, método de recepción y presiona "Agregar ingreso", **Then** el
   ingreso se guarda y la pantalla confirma el registro y lo muestra en "Mis ingresos".
2. **Given** el formulario "Registrar gastos", **When** completa descripción, valor, fecha y
   hora, categoría de gasto, método de pago y presiona "Agregar gasto", **Then** el gasto se
   guarda y la pantalla confirma el registro y lo muestra en "Mis gastos".
3. **Given** el formulario de un movimiento, **When** elige una categoría, **Then** el campo de
   subcategoría ofrece solo las subcategorías de esa categoría y es opcional; al cambiar de
   categoría, la subcategoría elegida antes se descarta.
4. **Given** el formulario de ingresos, **When** el usuario despliega las categorías, **Then**
   solo ve categorías de ingreso; en el de gastos, solo de gasto.
5. **Given** el formulario de un movimiento, **When** abre la pantalla, **Then** la fecha y
   hora vienen rellenas con el momento actual en la zona America/Bogota, sin segundos
   fraccionarios, y puede cambiarlas.
6. **Given** el formulario de un movimiento, **When** deja campos obligatorios vacíos o escribe
   un valor que no es un número mayor que cero, **Then** ve un mensaje de error en español
   junto al campo y no se guarda nada.
7. **Given** una categoría de gasto con límite de 100 y gastos del mes por 90, **When** registra
   un gasto de 20 en ese mes, **Then** el gasto se guarda y la pantalla muestra la alerta que
   devuelve la API junto con lo gastado, el límite y el porcentaje usado.
8. **Given** una categoría de gasto con límite sin superar, **When** registra un gasto, **Then**
   la pantalla muestra el porcentaje usado del presupuesto sin alerta.
9. **Given** un usuario sin categorías del tipo necesario, **When** abre el formulario,
   **Then** se le explica que primero debe crear una categoría y se le lleva a "Categorías".
10. **Given** que el servidor rechaza el registro con un error de reglas (por ejemplo una
    categoría que ya no existe), **When** el usuario confirma, **Then** ve el mensaje que
    devuelve la API y conserva lo que había escrito.

---

### User Story 4 - Consultar el historial de un mes y modificar movimientos (Priority: P4)

Un usuario ve su historial de ingresos y su historial de gastos de un mes, del más reciente al
más antiguo y paginado. Por defecto ve el mes actual y puede cambiar a otro mes. Abre cualquier
movimiento para ver su detalle y lo modifica (descripción, valor, fecha y hora, categoría,
subcategoría y método). Al modificar un gasto de una categoría con límite, ve la alerta si el
mes queda por encima del límite.

**Why this priority**: da valor a lo registrado (consultar y corregir), pero depende de que ya
existan movimientos.

**Independent Test**: con varios movimientos en dos meses, ver el historial del mes actual,
cambiar de mes, avanzar de página, abrir un movimiento, modificarlo y comprobar que el cambio
se ve en el historial del mes que corresponde.

**Acceptance Scenarios**:

1. **Given** un usuario con movimientos en el mes actual, **When** abre "Mis ingresos" o "Mis
   gastos", **Then** ve los del mes actual del más reciente al más antiguo; cada elemento
   muestra descripción, valor, fecha y hora, categoría, subcategoría (si tiene) y método.
2. **Given** el historial de un mes, **When** elige otro mes en el selector, **Then** la lista
   se actualiza a ese mes y la pantalla indica cuál se está viendo.
3. **Given** un mes con más movimientos que los que caben en una página, **When** avanza o
   retrocede de página, **Then** ve la página pedida y sabe en cuál está y cuántas hay; al
   cambiar de mes vuelve a la primera página.
4. **Given** un mes sin movimientos, **When** lo abre, **Then** ve un estado vacío que lo
   invita a registrar uno.
5. **Given** un movimiento del historial, **When** lo abre, **Then** ve su detalle completo.
6. **Given** el detalle de un movimiento, **When** modifica uno o varios campos y guarda,
   **Then** el cambio se guarda, se confirma y el historial lo refleja en el mes de su nueva
   fecha.
7. **Given** el detalle de un movimiento con subcategoría, **When** la quita o cambia la
   categoría, **Then** la subcategoría anterior ya no queda asociada si no pertenece a la
   nueva categoría.
8. **Given** el detalle de un gasto de una categoría con límite, **When** lo modifica y el mes
   queda por encima del límite, **Then** ve la alerta de presupuesto que devuelve la API.
9. **Given** que un movimiento no existe o es de otro usuario (por ejemplo al abrir una
   dirección ajena), **When** intenta abrirlo, **Then** ve el mismo mensaje de "no encontrado"
   que si no existiera.
10. **Given** el historial de un mes, **When** busca una forma de eliminar un movimiento,
    **Then** no la encuentra: el borrado no se ofrece.

---

### User Story 5 - Ver cuánto se lleva gastado por categoría en un mes (Priority: P5)

Un usuario ve, para un mes (por defecto el actual), cuánto lleva gastado en cada una de sus
categorías de gasto. Para las que tienen límite ve además el límite, el porcentaje usado y una
alerta destacada cuando lo superó; para las que no tienen límite ve solo lo gastado. Puede
cambiar de mes.

**Why this priority**: es el seguimiento del presupuesto que da sentido al límite de CU-03 y a
la alerta de CU-02; se puede usar solo cuando ya hay categorías y gastos.

**Independent Test**: con una categoría con límite superado, una con límite sin superar y una
sin límite, abrir el resumen del mes y comprobar los valores y que solo la superada muestra la
alerta; cambiar de mes y ver que los valores cambian.

**Acceptance Scenarios**:

1. **Given** categorías de gasto con y sin límite, **When** abre el resumen de presupuesto,
   **Then** ve cada categoría de gasto con lo gastado en el mes actual.
2. **Given** una categoría con límite sin superar, **When** mira su fila, **Then** ve lo
   gastado, el límite y el porcentaje usado, sin alerta.
3. **Given** una categoría cuyo gasto del mes supera su límite, **When** mira su fila, **Then**
   ve el porcentaje (que puede pasar de 100) y la alerta que devuelve la API, destacada.
4. **Given** una categoría de gasto sin límite, **When** mira su fila, **Then** ve lo gastado y
   ninguna cifra de límite, porcentaje ni alerta.
5. **Given** el resumen de un mes, **When** elige otro mes, **Then** los valores se recalculan
   para ese mes.
6. **Given** un usuario sin categorías de gasto, **When** abre el resumen, **Then** ve un
   estado vacío que lo invita a crear una.

---

### Edge Cases

- **Sesión vencida a mitad de una acción**: si el acceso expira mientras el usuario llena un
  formulario, al confirmar se renueva sin perder lo escrito; si la renovación ya no es posible
  se le lleva a iniciar sesión y, al lograrlo, vuelve a la pantalla donde estaba.
- **Varias consultas a la vez con el acceso vencido**: varias renovaciones simultáneas son
  inofensivas (la renovación no cambia la credencial de renovación) y todas las consultas se
  completan sin que el usuario vea errores intermedios.
- **Navegador compartido**: como la sesión sobrevive al cierre del navegador, quien use un equipo
  ajeno debe cerrar sesión; cerrar sesión borra todas las credenciales guardadas.
- **Envío repetido**: pulsar dos veces "Guardar" o "Agregar" no crea el registro dos veces; el
  botón queda inhabilitado mientras la solicitud está en curso.
- **Servidor no disponible o sin conexión**: la pantalla muestra un mensaje en español claro,
  conserva lo que el usuario había escrito y le permite reintentar.
- **Error sin campo identificado** (cuerpo ilegible o error general): se muestra el mensaje
  general que devuelve la API; no se muestra texto técnico ni en inglés.
- **Mensajes de error con varios campos**: cada mensaje se muestra junto a su campo; si algún
  campo no tiene un lugar visible, el mensaje se muestra en la parte superior del formulario.
- **Valores límite del dinero**: se acepta un valor mayor que cero, con hasta 10 dígitos
  enteros y 2 decimales; ceros, negativos, texto o más decimales se rechazan antes de enviar y,
  si aun así el servidor los rechaza, se muestra su mensaje.
- **Fecha y hora**: se envían sin zona horaria ni milisegundos; un movimiento a las 23:59:59 del
  último día de un mes aparece en ese mes y no en el siguiente. Las fechas futuras no se
  bloquean (la API no las rechaza).
- **Movimiento registrado en otro mes**: si el usuario registra un movimiento con fecha fuera
  del mes que está viendo, la confirmación indica en qué mes quedó para que no crea que se
  perdió.
- **Categoría o subcategoría inexistente o de otro usuario** (por ejemplo una pestaña con datos
  desactualizados): el formulario muestra el mensaje de error de reglas de la API sin perder lo
  escrito.
- **Página fuera de rango** (por ejemplo tras cambiar de mes o por una dirección manual): se
  muestra la lista vacía de esa página con un modo claro de volver a la primera.
- **Mes inválido** en la dirección: se ignora y se muestra el mes actual.
- **Dato del servidor con límite pero sin porcentaje, o sin límite**: no se inventa ninguna
  cifra; se muestra solo lo que viene.
- **Cambio de tipo o de categoría padre**: no se ofrece (la API no lo permite).

## Requirements *(mandatory)*

### Functional Requirements

**Sesión y acceso (CU-04, CU-05)**

- **FR-001**: Los usuarios MUST poder registrarse con nombre, email y clave desde una pantalla
  pública, y ver los mensajes de error de la API (email repetido, campos inválidos) junto a los
  campos que corresponden.
- **FR-002**: Tras registrarse con éxito, la web MUST informar que la cuenta fue creada y
  llevar al usuario a iniciar sesión (el registro no inicia sesión).
- **FR-003**: Los usuarios MUST poder iniciar sesión con email y clave desde una pantalla
  pública; si las credenciales son incorrectas, MUST verse el mensaje que devuelve la API.
- **FR-004**: Los formularios de registro e inicio de sesión MUST validar antes de enviar que
  los campos obligatorios no estén vacíos, que el email tenga formato válido y que la clave
  respete los límites del contrato, y MUST mostrar los mensajes en español.
- **FR-005**: La web MUST mantener la sesión abierta mientras el usuario la usa: cuando el
  acceso vence, MUST renovarlo de forma transparente con la credencial de renovación, sin
  pedir la clave ni perder lo que el usuario escribió.
- **FR-005b**: La sesión MUST conservarse al recargar la página y al cerrar y volver a abrir el
  navegador, hasta que venza la credencial de renovación (1 semana desde el inicio de sesión)
  o el usuario cierre sesión.
- **FR-006**: Cuando la sesión no se pueda renovar, MUST llevar al usuario a iniciar sesión con
  un aviso en español, y al iniciar sesión MUST devolverlo a la pantalla que quería abrir.
- **FR-007**: Las pantallas de categorías, ingresos, gastos y presupuesto MUST abrirse solo con
  sesión iniciada; sin sesión MUST llevar a iniciar sesión. Registro e inicio de sesión MUST
  ser las únicas pantallas públicas; con sesión iniciada MUST llevar a la pantalla principal.
  La pantalla principal MUST mostrar únicamente el menú de navegación a Categorías, Ingresos,
  Gastos y Presupuesto, sin consultar datos del usuario, y el menú MUST estar disponible
  también en las demás pantallas privadas.
  *(Esta regla sobre la pantalla principal quedó reemplazada por la spec
  [004-web-home-timeline](../004-web-home-timeline/spec.md): la pantalla principal muestra los
  movimientos del mes; el menú sigue disponible en todas las pantallas privadas.)*
- **FR-008**: Los usuarios MUST poder cerrar su sesión; tras cerrarla, la web MUST eliminar
  las credenciales guardadas en el navegador y no mostrar datos del usuario anterior.
- **FR-009**: Ninguna pantalla MUST mostrar la clave en texto visible por defecto, ni
  guardarla en el navegador, ni escribirla en registros de la aplicación.

**Categorías y subcategorías (CU-03)**

- **FR-010**: Los usuarios MUST poder ver la lista de sus categorías, con nombre, tipo, logo y
  límite de presupuesto (si lo tienen), y filtrarla por tipo (todas, ingreso, gasto).
- **FR-011**: Los usuarios MUST poder crear una categoría con nombre, tipo y logo obligatorios
  y, solo si es de gasto, un límite de presupuesto opcional. El campo de límite MUST NOT
  mostrarse para el tipo ingreso.
- **FR-012**: Los usuarios MUST poder modificar el nombre, el logo y el límite de una
  categoría, incluido quitar el límite. El tipo MUST mostrarse pero no ser editable.
- **FR-013**: Los usuarios MUST poder ver las subcategorías de una categoría, crearlas con
  nombre obligatorio y logo opcional, y modificarlas, incluido quitar el logo. La categoría
  padre MUST NOT poder cambiarse.
- **FR-014**: Los nombres repetidos (categoría por usuario y tipo; subcategoría dentro de su
  categoría) MUST mostrarse con el mensaje que devuelve la API, sin duplicar el registro.
- **FR-015**: El usuario MUST elegir el logo de una categoría o subcategoría de un conjunto
  predefinido de íconos de una biblioteca de íconos (la biblioteca concreta se decide en el
  plan); no se escribe texto libre. El logo es obligatorio en la categoría y opcional en la
  subcategoría, donde el selector MUST permitir "sin logo". El valor enviado MUST ser la
  referencia en texto que define el contrato (el identificador del ícono elegido). La web MUST
  mostrar el logo junto al nombre de cada categoría y subcategoría en las listas y en los
  selectores, y MUST mostrar un ícono de reemplazo cuando la subcategoría no tiene logo o el
  valor guardado no corresponde a ningún ícono del conjunto (por ejemplo, datos creados por otro
  cliente).

**Registro de ingresos y gastos (CU-01, CU-02)**

- **FR-016**: Los usuarios MUST poder registrar un ingreso con descripción, valor, fecha y hora,
  categoría de ingreso, subcategoría opcional y método de recepción, y un gasto con los mismos
  datos, categoría de gasto y método de pago.
- **FR-017**: El selector de categoría MUST ofrecer solo categorías del tipo que corresponde al
  formulario, y el de subcategoría MUST ofrecer solo las de la categoría elegida; al cambiar
  de categoría MUST descartar la subcategoría elegida antes.
- **FR-018**: La fecha y hora MUST venir rellenas con el momento actual en America/Bogota y
  MUST enviarse sin zona horaria ni milisegundos. La web MUST NOT convertir la fecha y hora
  a la zona del navegador del usuario en ningún momento, ni al enviar ni al mostrar.
- **FR-019**: Los formularios MUST validar antes de enviar que descripción, categoría, método,
  fecha y hora no estén vacíos, que el valor sea mayor que cero con a lo sumo 2 decimales y 10
  dígitos enteros, y que descripción y método respeten los largos máximos del contrato; MUST
  mostrar los mensajes en español junto al campo.
- **FR-020**: Al registrar con éxito, la web MUST confirmar el registro, mostrar el movimiento
  guardado y, si su fecha cae en un mes distinto al que se está viendo, indicar en qué mes
  quedó.
- **FR-021**: Si el gasto pertenece a una categoría con límite, la web MUST mostrar el consumo
  del mes del gasto que devuelve la API al registrar o modificar (gastado, límite y porcentaje)
  y, cuando la API trae una alerta, MUST mostrarla destacada con su texto exacto. El gasto
  guardado MUST NOT presentarse como un error.
- **FR-022**: Si no existen categorías del tipo necesario, el formulario MUST explicarlo y
  llevar al usuario a "Categorías".

**Historial y modificación**

- **FR-023**: Los usuarios MUST poder ver el historial de ingresos y el de gastos de un mes,
  del más reciente al más antiguo (el orden lo define la API), con el mes actual por defecto y
  un selector para cambiar de mes. La pantalla MUST indicar qué mes se muestra.
- **FR-024**: El historial MUST paginarse: MUST mostrar la página actual, el total de
  registros y de páginas, y permitir avanzar y retroceder sin salir de la pantalla. Cambiar de
  mes MUST volver a la primera página.
- **FR-025**: Cada elemento del historial MUST mostrar descripción, valor, fecha y hora,
  categoría, subcategoría (si tiene) y método de pago o de recepción. Los valores monetarios
  MUST mostrarse con separador de miles y dos decimales, y las fechas y horas con día, mes y año
  seguidos de la hora en formato de 24 horas.
- **FR-026**: Los usuarios MUST poder abrir el detalle de un movimiento y modificar cualquiera
  de sus campos (descripción, valor, fecha y hora, categoría, subcategoría y método),
  incluido quitar la subcategoría. Un cambio de fecha MUST reflejarse en el mes
  que corresponde.
- **FR-027**: Un movimiento inexistente o de otro usuario MUST mostrarse igual que uno
  inexistente, con el mensaje que devuelve la API.
- **FR-028**: La web MUST NOT ofrecer eliminar movimientos, categorías ni subcategorías, ni
  consultar el balance, ni ninguna acción que el contrato no exponga.

**Seguimiento del presupuesto**

- **FR-029**: Los usuarios MUST poder ver, para un mes elegido (por defecto el actual), lo
  gastado en cada categoría de gasto; para las que tienen límite MUST verse además el límite y
  el porcentaje usado, y cuando se superó MUST mostrarse la alerta que devuelve la API,
  destacada.
- **FR-030**: Para una categoría sin límite, la web MUST mostrar solo lo gastado, sin límite,
  porcentaje ni alerta. La web MUST NOT calcular porcentajes ni alertas por su cuenta: usa los
  valores que devuelve la API.

**Transversales**

- **FR-031**: Todos los textos de la interfaz (etiquetas, botones, avisos, estados vacíos,
  confirmaciones) MUST estar en español, y los mensajes de error de la API (`detail` y los
  mensajes por campo) MUST mostrarse tal como los devuelve, sin traducirlos ni reemplazarlos.
- **FR-032**: Cuando la API no responde o la conexión falla, la web MUST mostrar un mensaje en
  español, conservar los datos escritos y permitir reintentar. MUST NOT mostrar trazas ni
  mensajes técnicos.
- **FR-033**: Cada pantalla que carga datos MUST mostrar un estado de carga, un estado vacío y
  un estado de error con opción de reintentar, y los botones de envío MUST inhabilitarse
  mientras la solicitud está en curso.
- **FR-034**: Cada usuario MUST ver solo sus propios datos: al cambiar de cuenta en el mismo
  navegador no MUST quedar visible ni reutilizable ningún dato de la cuenta anterior.
- **FR-035**: Todas las pantallas MUST poder usarse con teclado, con etiquetas asociadas a sus
  campos, errores anunciables por lectores de pantalla y contraste suficiente. Las pantallas
  MUST ser adaptables (responsive) a distintos anchos de ventana, incluidos los angostos, y
  seguir siendo una sola aplicación web: no se desarrolla una versión para teléfono distinta de
  la web.
- **FR-036**: Las rutas, parámetros, nombres de campo y valores que la web envía y espera MUST
  coincidir con `contracts/openapi.yaml`; cualquier cambio mínimo de backend necesario para que
  la web pueda llamarlo MUST declararse en el plan y respetar el orden contrato → backend →
  web del principio II de la constitución.

### Key Entities

- **Sesión**: estado de acceso del usuario en la web, que persiste entre visitas: credencial de acceso (vigencia de 1
  hora) y credencial de renovación (vigencia de 1 semana). Sin ella solo se abren las pantallas
  públicas.
- **Usuario**: persona con cuenta (nombre, email, clave). Dueña de todos los datos que ve.
- **Categoría**: nombre, tipo (ingreso o gasto, inmutable), logo y, en las de gasto, límite
  mensual opcional.
- **Subcategoría**: nombre y logo opcional, dentro de una categoría padre que no cambia.
- **Ingreso**: descripción, valor, fecha y hora, categoría de ingreso, subcategoría opcional y
  método de recepción.
- **Gasto**: descripción, valor, fecha y hora, categoría de gasto, subcategoría opcional,
  método de pago y, al registrarlo o modificarlo, el consumo del presupuesto de su categoría.
- **Consumo de presupuesto**: lo gastado en una categoría de gasto en un mes y, si tiene
  límite, el límite, el porcentaje usado, si fue superado y el texto de alerta.
- **Página de historial**: fragmento del historial de un mes con página actual, tamaño, total
  de registros y total de páginas.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona nueva puede registrarse, iniciar sesión y ver la pantalla principal
  en menos de 2 minutos sin ayuda.
- **SC-002**: Un usuario con categorías ya creadas registra un ingreso o un gasto completo en
  menos de 1 minuto.
- **SC-003**: Un usuario crea una categoría con una subcategoría en menos de 2 minutos.
- **SC-004**: Un usuario con sesión iniciada trabaja 2 horas seguidas sin que se le pida la
  clave de nuevo, y 100 % de las acciones que coinciden con el vencimiento del acceso se
  completan sin errores visibles.
- **SC-005**: El 100 % de los intentos de abrir una pantalla privada sin sesión terminan en la
  pantalla de inicio de sesión, sin mostrar antes ningún dato.
- **SC-006**: El 100 % de los mensajes de error que devuelve la API ante datos inválidos,
  duplicados o reglas incumplidas se muestran al usuario en español, junto al campo cuando la
  API lo indica.
- **SC-007**: Cuando un gasto hace que una categoría supere su límite, el 100 % de las veces
  el usuario ve la alerta en la misma pantalla donde registró o modificó el gasto, y el gasto
  aparece en su historial.
- **SC-008**: En el historial de un mes con cientos de movimientos, el usuario encuentra
  cualquier página en no más de 3 interacciones y cada página se muestra en menos de 2
  segundos en una conexión doméstica normal.
- **SC-009**: Un movimiento registrado a cualquier hora del día, incluidas las 23:59, aparece
  siempre en el mes de la fecha indicada y con la misma fecha y hora que escribió el usuario,
  sin importar la zona horaria del navegador.
- **SC-010**: Tras cerrar sesión e iniciar con otra cuenta, el usuario ve el 0 % de los datos
  de la cuenta anterior.
- **SC-011**: Las pantallas se pueden recorrer completas solo con teclado y se usan sin
  desplazamiento horizontal en anchos de ventana desde 360 px.

## Assumptions

- **Dependencia del backend**: el backend ya expone todo lo que esta spec usa
  (specs `001-user-auth` y `002-categories-transactions`). La web no agrega rutas ni cambia
  datos del contrato. Un cambio mínimo en el backend (por ejemplo permitir el origen de la web) solo
  sería necesario si el navegador llamara a la API directamente; el plan eligió que no lo haga y
  por eso no declara cambios de backend.
- **Zona horaria**: la zona de la aplicación es `America/Bogota`; el "mes actual" y la fecha y
  hora por defecto se calculan en esa zona, no en la del navegador.
- **Sin datos de perfil en la sesión**: el contrato no ofrece una consulta del usuario actual y
  el inicio de sesión no devuelve su nombre; por eso la web no muestra el nombre del usuario
  tras iniciar sesión (solo una opción de cerrar sesión).
- **Cerrar sesión es local**: el contrato no tiene una operación de cierre de sesión en el
  servidor; cerrar sesión elimina las credenciales guardadas en el navegador.
- **Registro sin inicio de sesión automático**: tras registrarse, el usuario inicia sesión como
  indica el contrato; no se guarda su clave para hacerlo por él.
- **Logo**: se elige de un conjunto predefinido de íconos y se guarda como el identificador del
  ícono (texto de hasta 255 caracteres, según el contrato); la web no sube archivos ni acepta
  direcciones de imagen. El plan fija la biblioteca y el formato del identificador, que debe
  poder reutilizarse después en la app móvil. Los valores que no correspondan a ningún ícono del
  conjunto muestran un ícono de reemplazo.
- **Métodos de pago y de recepción**: son texto libre de hasta 50 caracteres según el contrato;
  la web puede sugerir valores frecuentes (por ejemplo "Efectivo" o "Transferencia") sin
  restringir lo que escriba el usuario.
- **Consumo por categoría**: el contrato entrega el consumo de un mes por categoría, así que el
  resumen consulta cada categoría de gasto del usuario; no hay un total global del mes.
- **Tamaño de página**: el historial usa el tamaño por defecto del contrato (20 por página).
- **Moneda**: los valores se muestran como cifras con separador de miles y dos decimales, sin
  conversión de moneda; el contrato no define divisa.
- **Navegadores y dispositivos**: navegadores web actuales con conexión estable a internet. La
  web se adapta a distintos anchos de ventana, pero no se programa para teléfonos: no hay
  funciones específicas de teléfono ni app nativa (la app móvil queda fuera de alcance).
- **Ámbito**: solo la carpeta `web/`. Quedan fuera la app móvil, la consulta del balance (CU-01
  y CU-02 mencionan su actualización, pero la API aún no lo ofrece), el borrado de registros y
  de categorías, la recuperación de clave y cualquier función que `contracts/openapi.yaml` no
  exponga.
- **Datos de otros usuarios**: la web confía en el contrato, que responde igual a un recurso
  ajeno que a uno inexistente; no hay pantallas de administración.
