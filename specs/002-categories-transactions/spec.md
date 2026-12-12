# Feature Specification: Categorías, ingresos y gastos

**Feature Branch**: `feat/002-categories-transactions`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Categorías, ingresos y gastos (CU-01, CU-02 y CU-03 en docs/casos_de_uso/). El usuario autenticado crea categorías de tipo ingreso o gasto, cada una con un logo. Opcionalmente crea subcategorías dentro de una categoría padre. Puede registrar ingresos y gastos indicando categoría, subcategoría opcional, descripción, valor, método de pago o de recepción, y fecha y hora (sin milisegundos). Puede consultar, crear y modificar sus registros. Puede ver el historial de ingresos y el de gastos de un mes, paginado, del más reciente al más antiguo; por defecto el mes actual. Reglas: cada usuario solo ve y usa sus propios datos, incluidas las categorías y subcategorías que referencia; la subcategoría debe pertenecer a la categoría elegida; el tipo de la categoría debe coincidir con el registro (ingreso o gasto). Alcance: solo backend."

**Casos de uso de origen**: CU-01 "Registrar ingreso"
(`docs/casos_de_uso/CU-01_registrar_ingreso.puml`), CU-02 "Registrar gasto"
(`docs/casos_de_uso/CU-02_registrar_gasto.puml`) y CU-03 "Registrar categoría"
(`docs/casos_de_uso/CU-03_registrar_categoria.puml`).

## Clarifications

### Session 2026-12-02

- Q: ¿Qué zona horaria debe usar por defecto la aplicación para interpretar la fecha y hora de los movimientos y definir el mes actual? → A: `America/Bogota`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Organizar categorías (Priority: P1)

Un usuario con sesión iniciada crea sus categorías indicando nombre, tipo (ingreso o gasto)
y logo, que es obligatorio. Puede ver la lista de sus categorías, filtrarla por tipo, consultar una en concreto
y modificarla.

**Why this priority**: todo ingreso y todo gasto se clasifica en una categoría; sin
categorías no se puede registrar ningún movimiento.

**Independent Test**: con una sesión válida se crea una categoría de cada tipo, se listan, se
modifica una y se comprueba que otro usuario no puede verlas ni modificarlas.

**Acceptance Scenarios**:

1. **Given** un usuario con sesión iniciada, **When** crea una categoría con nombre, tipo y
   logo válidos, **Then** la categoría queda guardada a su nombre y aparece en su lista.
2. **Given** un usuario con una categoría de gasto llamada "Comida", **When** intenta crear
   otra de gasto llamada "comida", **Then** el sistema avisa que ya existe y no la duplica.
3. **Given** un usuario con una categoría de gasto llamada "Otros", **When** crea una de
   ingreso llamada "Otros", **Then** se crea, porque el tipo es distinto.
4. **Given** un usuario con categorías de ambos tipos, **When** pide la lista de las de
   gasto, **Then** recibe solo sus categorías de gasto.
5. **Given** una categoría propia, **When** el usuario cambia su nombre o su logo, **Then**
   el cambio queda guardado y los ingresos o gastos que la usan siguen asociados a ella.
6. **Given** el nombre vacío, el tipo sin elegir o el logo ausente, **When** el usuario
   intenta guardar la categoría, **Then** el sistema muestra un mensaje en español y no
   guarda nada.

---

### User Story 2 - Registrar y corregir gastos (Priority: P1)

El usuario registra un gasto indicando categoría de gasto, descripción, valor, método de
pago y fecha y hora. Puede consultarlo y modificarlo después.

**Why this priority**: registrar gastos es la razón principal de la aplicación; junto con las
categorías forma el producto mínimo utilizable.

**Independent Test**: con una categoría de gasto creada, se registra un gasto, se consulta,
se modifica su valor y su categoría, y se comprueba que los datos devueltos son los
guardados.

**Acceptance Scenarios**:

1. **Given** un usuario con una categoría de gasto, **When** registra un gasto con todos los
   datos obligatorios válidos, **Then** el gasto queda guardado a su nombre y puede
   consultarlo.
2. **Given** un usuario, **When** intenta registrar un gasto sin algún dato obligatorio o con
   un valor que no es un número mayor que cero, **Then** el sistema muestra un mensaje en
   español que indica qué corregir y no guarda nada.
3. **Given** una categoría de ingreso, **When** el usuario intenta registrar un gasto en
   ella, **Then** el sistema lo rechaza porque el tipo no coincide.
4. **Given** una categoría que pertenece a otro usuario, **When** alguien intenta registrar
   un gasto en ella, **Then** el sistema responde igual que si la categoría no existiera.
5. **Given** un gasto propio, **When** el usuario modifica sus datos con valores válidos,
   **Then** el cambio queda guardado.
6. **Given** un gasto propio, **When** el usuario intenta modificarlo con datos que
   incumplen alguna regla, **Then** el sistema lo rechaza y el gasto conserva sus datos
   anteriores.
7. **Given** una fecha y hora con fracciones de segundo, **When** se registra el gasto,
   **Then** se guarda sin las fracciones, sin redondear al segundo siguiente.

---

### User Story 3 - Registrar y corregir ingresos (Priority: P1)

El usuario registra un ingreso indicando categoría de ingreso, descripción, valor, método de
recepción y fecha y hora. Puede consultarlo y modificarlo después.

**Why this priority**: sin ingresos el usuario solo tiene la mitad de su información
financiera.

**Independent Test**: con una categoría de ingreso creada, se registra un ingreso, se
consulta y se modifica.

**Acceptance Scenarios**:

1. **Given** un usuario con una categoría de ingreso, **When** registra un ingreso con todos
   los datos obligatorios válidos, **Then** el ingreso queda guardado a su nombre y puede
   consultarlo.
2. **Given** un usuario, **When** intenta registrar un ingreso sin algún dato obligatorio o
   con un valor que no es un número mayor que cero, **Then** el sistema muestra un mensaje
   en español y no guarda nada.
3. **Given** una categoría de gasto, **When** el usuario intenta registrar un ingreso en
   ella, **Then** el sistema lo rechaza porque el tipo no coincide.
4. **Given** un ingreso de otro usuario, **When** alguien intenta consultarlo o modificarlo,
   **Then** el sistema responde igual que si no existiera.
5. **Given** un ingreso propio, **When** el usuario modifica sus datos con valores válidos,
   **Then** el cambio queda guardado.

---

### User Story 4 - Ver el historial de un mes (Priority: P2)

El usuario ve el historial de sus ingresos y, por separado, el de sus gastos de un mes,
dividido en páginas y ordenado del más reciente al más antiguo. Si no indica un mes, ve el
mes actual.

**Why this priority**: es la forma de revisar lo registrado, pero requiere que antes existan
ingresos o gastos.

**Independent Test**: con movimientos cargados en dos meses distintos, se pide el historial
sin indicar mes y luego indicando el mes anterior, recorriendo todas las páginas.

**Acceptance Scenarios**:

1. **Given** un usuario con gastos en el mes actual y en meses anteriores, **When** pide el
   historial de gastos sin indicar mes, **Then** recibe solo los del mes actual, del más
   reciente al más antiguo.
2. **Given** un usuario con ingresos en un mes anterior, **When** pide el historial de
   ingresos de ese año y mes, **Then** recibe solo los ingresos de ese mes.
3. **Given** un mes con más movimientos que los que caben en una página, **When** el usuario
   recorre las páginas, **Then** cada movimiento aparece exactamente una vez y se le informa
   el total de movimientos y de páginas.
4. **Given** movimientos registrados en el primer y en el último segundo de un mes, **When**
   se pide el historial de ese mes, **Then** ambos aparecen en él y en ningún otro mes.
5. **Given** un mes sin movimientos, **When** se pide su historial, **Then** el sistema
   devuelve una lista vacía, sin error.
6. **Given** dos usuarios con movimientos en el mismo mes, **When** cada uno pide su
   historial, **Then** solo ve los suyos.

---

### User Story 5 - Detallar con subcategorías (Priority: P3)

El usuario crea subcategorías dentro de una de sus categorías, las consulta y las modifica.
Al registrar o modificar un ingreso o un gasto puede elegir, si quiere, una subcategoría de
la categoría elegida.

**Why this priority**: permite clasificar con más detalle, pero es opcional; los movimientos
funcionan solo con categorías.

**Independent Test**: se crea una subcategoría dentro de una categoría, se registra un
movimiento que la usa y se comprueba que se rechaza usarla con otra categoría.

**Acceptance Scenarios**:

1. **Given** una categoría propia, **When** el usuario crea una subcategoría en ella, con o
   sin logo, **Then** queda disponible al listar las subcategorías de esa categoría.
2. **Given** una subcategoría de la categoría "Comida", **When** el usuario registra un gasto
   en "Comida" con esa subcategoría, **Then** el gasto queda guardado con ambas.
3. **Given** una subcategoría de la categoría "Comida", **When** el usuario intenta
   registrar un gasto en "Transporte" con esa subcategoría, **Then** el sistema lo rechaza.
4. **Given** un gasto con subcategoría, **When** el usuario cambia su categoría sin cambiar
   ni quitar la subcategoría anterior, **Then** el sistema rechaza el cambio.
5. **Given** un gasto con subcategoría, **When** el usuario la quita, **Then** el gasto queda
   solo con su categoría.
6. **Given** una categoría o subcategoría de otro usuario, **When** alguien intenta
   consultarla, modificarla o usarla, **Then** el sistema responde igual que si no existiera.

---

### User Story 6 - Controlar el presupuesto de una categoría (Priority: P3)

El usuario pone, si quiere, un límite de presupuesto a una categoría de gasto. El sistema le
informa cuánto lleva gastado en un mes, qué porcentaje del límite representa y le alerta
cuando lo supera. El gasto se registra siempre, aunque exceda el límite.

**Why this priority**: ayuda a controlar el gasto, pero es opcional y necesita que ya existan
categorías y gastos.

**Independent Test**: se crea una categoría de gasto con límite, se registran gastos por
debajo y por encima de él y se comprueban el consumo, el porcentaje y la alerta.

**Acceptance Scenarios**:

1. **Given** una categoría de gasto con límite 100, **When** el usuario registra un gasto de
   40 en un mes sin otros gastos, **Then** el gasto se guarda y se informa un consumo de 40,
   el 40 % del límite, sin alerta.
2. **Given** esa categoría con 40 gastados en el mes, **When** registra otro gasto de 70 en
   el mismo mes, **Then** el gasto se guarda y se informa un consumo de 110, el 110 %, con la
   alerta de presupuesto excedido.
3. **Given** un gasto que cuenta en un mes, **When** el usuario cambia su categoría o lo pasa
   a otro mes, **Then** deja de contar en el consumo anterior y cuenta en el nuevo.
4. **Given** una categoría de gasto con gastos en varios meses, **When** el usuario consulta
   su consumo sin indicar mes, **Then** recibe el del mes actual; si indica un mes, el de ese
   mes.
5. **Given** una categoría de ingreso, **When** el usuario intenta ponerle un límite,
   **Then** el sistema lo rechaza.
6. **Given** una categoría de gasto con límite, **When** el usuario lo cambia o lo quita,
   **Then** el consumo y la alerta se calculan con el límite vigente.

### Edge Cases

- Solicitud sin sesión válida: se rechaza, según las reglas de la spec 001.
- Dos creaciones simultáneas de la misma categoría o subcategoría: solo una se guarda.
- Nombres, descripciones o métodos formados solo por espacios: cuentan como vacíos.
- Nombres que solo difieren en mayúsculas o en espacios al inicio o al final: se consideran
  el mismo nombre.
- Renombrar una categoría o subcategoría con un nombre que ya usa otra: se rechaza.
- Valor cero, negativo, no numérico, con más de dos decimales o mayor que el máximo
  permitido: se rechaza, sin redondear.
- Fecha u hora inexistente (por ejemplo, 30 de febrero): se rechaza.
- Movimiento a las 23:59:59 con fracciones del último día de un mes: permanece en ese mes.
- Modificar la fecha de un movimiento a otro mes: pasa al historial del nuevo mes.
- Varios movimientos con la misma fecha y hora: se muestran primero los registrados más
  recientemente, y el orden no cambia entre páginas.
- Mes fuera de rango (0 o 13), año sin mes, mes sin año, número o tamaño de página no
  válido: se rechaza con un mensaje en español.
- Página posterior a la última: se devuelve una lista vacía.
- Categoría sin logo o con un logo formado solo por espacios: se rechaza; en una
  subcategoría equivale a no tener logo.
- Fecha y hora enviada con indicación de zona horaria: se rechaza con un mensaje en español,
  para no convertirla sin que el usuario lo sepa.
- Límite de presupuesto cero, negativo, con más de dos decimales o mayor que el máximo: se
  rechaza.
- Categoría de gasto sin límite: se informa lo gastado, sin porcentaje ni alerta.
- Consulta del consumo de una categoría de ingreso: se rechaza, porque no tiene presupuesto.
- Consumo exactamente igual al límite (100 %): no se considera excedido.
- Gasto con fecha en otro mes: cuenta en el presupuesto de ese mes, no en el actual.

## Requirements *(mandatory)*

### Functional Requirements

**Categorías (CU-03)**

- **FR-001**: El usuario autenticado MUST poder crear categorías indicando nombre, tipo
  (ingreso o gasto) y logo y, en las de gasto, opcionalmente un límite de presupuesto.
- **FR-002**: El sistema MUST exigir un nombre no vacío de como máximo 80 caracteres y un
  tipo igual a ingreso o gasto.
- **FR-003**: El logo MUST ser un texto de como máximo 255 caracteres que identifica la
  imagen o el ícono. Es obligatorio en las categorías y opcional en las subcategorías.
- **FR-004**: El sistema MUST impedir que un usuario tenga dos categorías con el mismo nombre
  y tipo, sin distinguir mayúsculas ni espacios al inicio o al final.
- **FR-005**: El usuario MUST poder listar sus categorías ordenadas por nombre, filtrarlas
  por tipo y consultar una en concreto.
- **FR-006**: El usuario MUST poder modificar el nombre y el logo de sus categorías, sin
  dejarlas sin logo. El tipo de una categoría MUST NOT cambiar después de crearla.

**Subcategorías**

- **FR-007**: El usuario MUST poder crear, de forma opcional, subcategorías dentro de una de
  sus categorías, indicando nombre (obligatorio, máximo 80 caracteres) y, si quiere, logo.
- **FR-008**: El sistema MUST impedir dos subcategorías con el mismo nombre dentro de una
  misma categoría, sin distinguir mayúsculas ni espacios al inicio o al final.
- **FR-009**: El usuario MUST poder listar las subcategorías de una de sus categorías,
  consultar una y modificar su nombre y su logo. Una subcategoría MUST NOT cambiar de
  categoría padre.

**Ingresos y gastos (CU-01 y CU-02)**

- **FR-010**: El usuario MUST poder registrar gastos indicando categoría, descripción, valor,
  método de pago y fecha y hora, y opcionalmente una subcategoría.
- **FR-011**: El usuario MUST poder registrar ingresos indicando categoría, descripción,
  valor, método de recepción y fecha y hora, y opcionalmente una subcategoría.
- **FR-012**: El sistema MUST exigir una descripción no vacía de como máximo 150 caracteres y
  un método de pago o de recepción no vacío de como máximo 50 caracteres.
- **FR-013**: El sistema MUST exigir un valor mayor que cero, con como máximo 10 dígitos
  enteros y 2 decimales, y conservarlo exactamente como se registró.
- **FR-014**: El sistema MUST guardar la fecha y hora con precisión de segundos; las
  fracciones de segundo se descartan, no se redondean.
- **FR-015**: El sistema MUST usar una única zona horaria, configurable, para toda la
  aplicación; por defecto es `America/Bogota`. La fecha y hora que registra el usuario y los
  límites de cada mes, incluido el mes actual, se interpretan en esa zona.
- **FR-016**: El usuario MUST poder consultar un ingreso o un gasto propio con todos sus
  datos, incluida la identificación y el nombre de su categoría y subcategoría.
- **FR-017**: El usuario MUST poder modificar la categoría, la subcategoría (incluso
  quitarla), la descripción, el valor, el método y la fecha y hora de sus ingresos y gastos.
  Toda modificación MUST cumplir las mismas reglas que el registro.

**Reglas de propiedad y consistencia**

- **FR-018**: Cada categoría, subcategoría, ingreso y gasto MUST pertenecer al usuario
  autenticado que lo creó; el dueño nunca se toma de datos enviados en la solicitud.
- **FR-019**: Un usuario MUST NOT ver, modificar ni referenciar datos de otro usuario. Ante
  un dato ajeno el sistema MUST responder igual que ante uno inexistente.
- **FR-020**: La categoría de un ingreso MUST ser de tipo ingreso y la de un gasto, de tipo
  gasto.
- **FR-021**: La subcategoría de un movimiento, si se indica, MUST pertenecer a la categoría
  elegida. El sistema MUST rechazar la combinación inválida en lugar de corregirla.

**Historial**

- **FR-022**: El usuario MUST poder ver por separado el historial de sus ingresos y el de sus
  gastos de un mes, indicado con año y mes.
- **FR-023**: Si no se indica el mes, el sistema MUST mostrar el mes actual.
- **FR-024**: El historial MUST ordenarse por fecha y hora del más reciente al más antiguo;
  a igual fecha y hora, primero el registrado más recientemente.
- **FR-025**: El historial MUST entregarse paginado, con 20 movimientos por página si no se
  indica otro tamaño y 100 como máximo, informando el total de movimientos y de páginas.

**Presupuesto (CU-02)**

- **FR-026**: El usuario MUST poder poner, cambiar y quitar un límite de presupuesto mensual
  en sus categorías de gasto: un valor mayor que cero, con como máximo 10 dígitos enteros y
  2 decimales. Las categorías de ingreso y las subcategorías MUST NOT tener límite.
- **FR-027**: El consumo de una categoría de gasto en un mes MUST ser la suma de sus gastos
  con fecha en ese mes calendario, con o sin subcategoría. Si la categoría tiene límite, el
  sistema MUST informar también el porcentaje usado, redondeado a 2 decimales (la mitad hacia
  arriba), que puede superar el 100 %.
- **FR-028**: Al registrar o modificar un gasto en una categoría con límite, el sistema MUST
  guardarlo siempre que sea válido e informar el consumo del mes de la fecha del gasto.
- **FR-029**: Si ese consumo es mayor que el límite, la respuesta MUST incluir una alerta de
  presupuesto excedido en español.
- **FR-030**: El usuario MUST poder consultar el consumo de una categoría de gasto propia en
  un mes indicado; si no lo indica, en el mes actual. El consumo MUST reflejar siempre los
  gastos y el límite vigentes.

**Mensajes**

- **FR-031**: Todo error MUST devolverse con un mensaje en español comprensible para el
  usuario final, indicando qué corregir cuando sea un dato inválido y sin detalles internos
  del sistema.

### Key Entities

- **Categoría** (`categoria` en el MER): clasificación propia de un usuario. Atributos:
  nombre, tipo (ingreso o gasto), logo obligatorio y, solo en las de gasto, límite de
  presupuesto opcional. Puede tener subcategorías.
- **Subcategoría** (`subcategoria`): detalle dentro de una categoría padre, de la que hereda
  el tipo y el dueño. Atributos: nombre y logo opcional.
- **Ingreso** (`ingreso`): dinero recibido por un usuario. Atributos: categoría de ingreso,
  subcategoría opcional, descripción, valor, método de recepción y fecha y hora.
- **Gasto** (`gasto`): dinero gastado por un usuario. Atributos: categoría de gasto,
  subcategoría opcional, descripción, valor, método de pago y fecha y hora.
- **Usuario** (`usuario`, spec 001): dueño de todo lo anterior.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un usuario nuevo crea su primera categoría y registra su primer gasto en menos
  de 2 minutos.
- **SC-002**: El 100 % de los intentos de ver, modificar o referenciar datos de otro usuario
  son rechazados sin revelar si el dato existe.
- **SC-003**: El 100 % de los movimientos con un tipo de categoría que no coincide, o con una
  subcategoría de otra categoría, son rechazados sin guardar cambios.
- **SC-004**: El historial de un mes contiene el 100 % de los movimientos del usuario en ese
  mes y ninguno de otro mes; al recorrer sus páginas sin cambios intermedios, cada uno
  aparece exactamente una vez.
- **SC-005**: En un mes con 1.000 movimientos, cada página del historial se obtiene en menos
  de 2 segundos.
- **SC-006**: El 100 % de las fechas y horas guardadas carecen de fracciones de segundo y
  conservan el día y el mes registrados.
- **SC-007**: El 100 % de los registros rechazados por datos inválidos explican en español
  qué hay que corregir.
- **SC-008**: El 100 % de los gastos que al guardarse dejan el consumo de su mes por encima
  del límite de la categoría devuelven la alerta, y ningún otro la devuelve.

## Assumptions

- Depende de la spec 001 (registro e inicio de sesión): todas las operaciones requieren una
  sesión válida.
- "Consultar, crear y modificar sus registros" abarca categorías, subcategorías, ingresos y
  gastos. Eliminar queda fuera de alcance.
- El total de ingresos, el total de gastos y el balance disponible (CU-01 paso 7 y CU-02
  paso 7) quedan fuera de alcance.
- El logo es una referencia en texto (nombre de un ícono o dirección de una imagen) que
  aporta el cliente; subir o almacenar archivos de imagen queda fuera de alcance.
- El presupuesto es por mes calendario. No se guarda historial de límites: el límite vigente
  se aplica al consultar cualquier mes.
- La fecha y hora se registra tal como la indica el usuario, sin indicar zona. Cambiar la
  zona configurada no convierte lo ya guardado.
- El método de pago o de recepción es texto libre; no hay un catálogo de métodos.
- El valor está en una sola moneda; no se manejan divisas ni conversiones.
- Se permiten fechas pasadas y futuras. La fecha y hora la indica siempre el usuario.
- No se crean categorías predeterminadas para los usuarios nuevos.
- Las listas de categorías y subcategorías no se paginan.
- El tipo de una categoría y la categoría padre de una subcategoría son fijos para que los
  movimientos ya registrados sigan cumpliendo las reglas.
- Alcance solo del backend; web y mobile se harán en specs posteriores. El contrato de estos
  recursos se define en `contracts/openapi.yaml` (constitución, principio II).
