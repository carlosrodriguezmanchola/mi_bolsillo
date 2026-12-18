# Feature Specification: Identidad visual unificada (paleta blueprint)

**Feature Branch**: `feat/006-unified-visual-identity`

**Created**: 2026-12-17

**Status**: Implemented

**Input**: User description: "Unificar la identidad visual del frontend de Mi Bolsillo con la paleta de la presentación del proyecto (estilo blueprint de ingeniería). Hoy cada pantalla maneja sus propios colores; toda la aplicación (login, registro, dashboard, gastos, ingresos, categorías y subcategorías, presupuestos) debe usar una sola paleta para verse como un mismo producto y para que el usuario distinga de un vistazo lo que va bien de lo que necesita atención. Paleta base: fondo #F4F4F0, superficies #FFFFFF, primario #1E7A8C, texto principal #2B2F36, positivo #3BAA7A, alerta #F26B1D. El naranja es solo para alertas; el verde indica que algo va bien y no es decoración; los grises de apoyo se derivan del carbón; las gráficas de gastos por categoría usan tonos del teal y del carbón. Todo texto cumple WCAG 2.1 AA; el verde y el naranja necesitan variantes más oscuras para texto; el estado nunca se comunica solo con color. Fuera de alcance: modo oscuro, cambio de tipografía, rediseño de layouts y cambios en la lógica de negocio."

**Casos de uso de origen**: ninguno. Esta funcionalidad no añade ni cambia un caso de uso de
`docs/casos_de_uso/`: es un cambio de presentación sobre las pantallas que ya implementan
CU-01 "Registrar ingreso", CU-02 "Registrar gasto", CU-03 "Registrar categoría", CU-04
"Iniciar sesión" y CU-05 "Registrarse". Por eso no hay cambios en `docs/`.

**Fuente de rutas y datos**: ninguna nueva. No cambia `contracts/openapi.yaml`, ni el backend,
ni los datos que muestra cada pantalla: solo cómo se ven.

**Relación con otras specs**:

- Spec 003 (`specs/003-web-screens/spec.md`): define las pantallas de la web y su
  accesibilidad (WCAG 2.2 AA, estado no comunicado solo con color). Esta spec cambia el color
  de esas pantallas y mantiene esas garantías.
- Spec 004 (`specs/004-web-home-timeline/spec.md`): define la página de inicio (resumen del
  mes y línea de tiempo). Se recolorea sin cambiar su estructura.
- Spec 002 (`specs/002-categories-transactions/spec.md`): define el consumo del presupuesto y
  su alerta de presupuesto superado. Esta spec solo cambia cómo se presentan esos estados.
- Spec 005 (`specs/005-delete-income-expense/spec.md`): añade la eliminación con
  confirmación; el botón y el diálogo de eliminar son una "acción destructiva" para esta spec.

## Clarifications

### Session 2026-12-17

- Q: ¿Qué es "estado de presupuesto" para el color? → A: Cuatro estados posibles por categoría de gasto: dentro del límite, por superarse, superado y sin límite.
- Q: ¿La paleta aplica también a la app móvil? → A: No; solo a la web (`web/`). La app móvil queda fuera de alcance.
- Q: ¿Qué pasa con el modo oscuro que hoy sigue la preferencia del sistema? → A: Se elimina. La aplicación tiene un solo tema, el de esta paleta, y no cambia de colores según la preferencia del sistema.
- Q: ¿Hasta qué parte de la aplicación llega el cambio? → A: A todo el frontend web (todas las pantallas, componentes y estados), no solo al dashboard.
- Q: ¿A partir de qué porcentaje del límite una categoría está "por superarse"? → A: Desde el 80 % del límite. Por debajo está dentro del límite; por encima del 100 % está superada.
- Q: ¿"Por superarse" y "superado" se ven distintos o iguales? → A: Mismo color de alerta, pero "superado" con énfasis mayor (indicador relleno, ícono de alerta y texto en negrita) y "por superarse" con énfasis menor (indicador con contorno, ícono de advertencia y texto normal).
- Q: ¿Cómo se muestra un saldo negativo? → A: En color de texto normal con signo menos; el saldo positivo también va en color de texto normal. Ni el verde ni el naranja participan en los saldos.
- Q: ¿Dónde se muestra el estado de presupuesto? → A: En todo lugar donde se presenta el consumo de una categoría, con el mismo diseño: la pantalla de presupuestos y el formulario de gasto tras guardar (que también avisa "por superarse").
- Q: ¿Con qué se construye? → A: Con lo que ya usa la web: Next.js 16.5 (App Router), React 19, Tailwind CSS 4.3 con `@tailwindcss/turbopack` y los íconos de Font Awesome (`@fortawesome/free-solid-svg-icons`). No se añaden dependencias (ver Assumptions).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver de un vistazo qué categoría superó su presupuesto (Priority: P1)

Una persona abre la pantalla de presupuestos (o la página de inicio, donde ve el resumen del
mes) y necesita saber qué categorías de gasto van bien y cuáles necesitan atención. Cada
categoría muestra su estado de presupuesto con un indicador de color **y** un ícono **y** un
texto: las que están dentro del límite se ven en verde con un texto que lo dice; las que
superaron o están por superar el límite se ven en naranja con un texto que lo dice; las que
no tienen límite no llevan ningún color de estado. El naranja solo aparece donde hay una
alerta: un gasto normal nunca se pinta de naranja.

**Why this priority**: es la razón de fondo de la identidad visual: que el usuario distinga lo
que va bien de lo que necesita atención. Es la única parte que cambia lo que el usuario
entiende, no solo cómo se ve, y se puede entregar y demostrar sola.

**Independent Test**: con una cuenta que tenga una categoría dentro de su límite, una por
superarse, una superada y una sin límite, abrir la pantalla de presupuestos y pedir a una
persona que no conoce la aplicación que señale las categorías que superaron el límite;
lo hace en menos de 5 segundos y sin errores. Repetir en escala de grises: el estado se sigue
identificando por el ícono y el texto.

**Acceptance Scenarios**:

1. **Given** una categoría con gasto del mes por encima de su límite, **When** la persona abre
   la pantalla de presupuestos, **Then** esa categoría muestra el estado "superado" con color
   de alerta, indicador relleno, ícono de alerta y el texto "Superado" en negrita.
2. **Given** una categoría con 80 % o más del límite usado y sin superarlo, **When** la
   persona abre la pantalla, **Then** muestra el estado "por superarse" con el mismo color de
   alerta pero con indicador de contorno, ícono de advertencia y el texto "Por superarse" en
   peso normal, de modo que se distingue a simple vista de una categoría superada.
3. **Given** una categoría con gasto del mes dentro de su límite, **When** la persona abre la
   pantalla, **Then** muestra el estado "dentro del límite" con el color positivo, un ícono y
   un texto, y nunca con el color de alerta.
4. **Given** una categoría de gasto sin límite, **When** la persona abre la pantalla, **Then**
   muestra lo gastado sin ningún color ni ícono de estado de presupuesto.
5. **Given** un gasto cualquiera en la lista del mes, **When** la persona lo mira, **Then** su
   valor se ve con el color de texto normal, no con naranja ni con verde.
6. **Given** un ingreso en la lista del mes, **When** la persona lo mira, **Then** se
   distingue como positivo con el color positivo en su variante apta para texto y con un signo
   o texto que lo identifica como ingreso.
7. **Given** una categoría de gasto con límite, **When** la persona guarda un gasto que deja
   la categoría en 80 % o más del límite, **Then** el formulario muestra el estado de
   presupuesto resultante ("por superarse" o "superado") con el mismo diseño que la pantalla
   de presupuestos.

---

### User Story 2 - Una sola identidad en toda la aplicación (Priority: P1)

Una persona recorre el login, el registro, el inicio, las listas y los formularios de gastos
e ingresos, las categorías, las subcategorías y los presupuestos. En todas las pantallas ve el
mismo fondo cálido, las mismas superficies blancas para tarjetas, tablas y diálogos, el mismo
teal en botones principales, enlaces y navegación activa, y el mismo carbón en títulos y
texto. Nada se ve como otro producto.

**Why this priority**: es el objetivo declarado de la funcionalidad. Sin esto, la historia 1
quedaría en una pantalla y el resto seguiría con colores propios.

**Independent Test**: recorrer todas las pantallas de la web con una lista de verificación de
la paleta y confirmar que cada una usa el fondo, las superficies, el primario y el texto
definidos, sin ningún color fuera de la paleta ni de sus variantes.

**Acceptance Scenarios**:

1. **Given** cualquier pantalla de la web (pública o privada), **When** se carga, **Then** el
   fondo de la aplicación es el color de fondo de la paleta y las tarjetas, tablas y diálogos
   son de color de superficie.
2. **Given** un botón principal, un enlace o un elemento de navegación activo, **When** se
   muestran, **Then** usan el color primario.
3. **Given** un título o un texto principal, **When** se muestran, **Then** usan el color de
   texto principal; el texto secundario, los bordes y los controles deshabilitados usan
   grises derivados de ese mismo carbón.
4. **Given** el navegador del sistema en modo oscuro, **When** se abre cualquier pantalla,
   **Then** la aplicación se ve exactamente igual que en modo claro: con la paleta de esta
   spec, que es su único tema.
5. **Given** una pantalla de carga, de error o de "no encontrado", **When** se muestra,
   **Then** también usa la paleta, no los colores por defecto del navegador.

---

### User Story 3 - Formularios con foco y errores claros (Priority: P2)

Una persona llena un formulario (login, registro, gasto, ingreso, categoría, subcategoría).
Al entrar a un campo, este muestra el foco en teal. Si envía datos inválidos, cada campo con
error se ve en la variante accesible del naranja, con un ícono y un mensaje en texto que
explica qué corregir. El mismo estilo de error se usa en todos los formularios, y una acción
destructiva (por ejemplo eliminar un gasto) también se ve con la variante de alerta.

**Why this priority**: son los puntos donde la persona más interactúa y donde el color
comunica estado (foco, error). Depende de la paleta de la historia 2, pero se puede probar
sola formulario por formulario.

**Independent Test**: en cada formulario, navegar con el teclado por todos los campos y
confirmar el foco en teal; enviar el formulario vacío y confirmar que cada error aparece con
ícono, texto y la variante accesible del naranja, y que el texto del error se lee con
contraste suficiente.

**Acceptance Scenarios**:

1. **Given** cualquier campo, botón o enlace, **When** recibe el foco con el teclado, **Then**
   se ve un anillo de foco en teal visible sobre el fondo y sobre las superficies.
2. **Given** un campo con un dato inválido, **When** la persona envía el formulario, **Then**
   el campo muestra un borde de alerta, un ícono y un mensaje de texto en la variante
   accesible del naranja; el error no se comunica solo con color.
3. **Given** el diálogo de confirmación de eliminar un ingreso o un gasto, **When** se
   muestra, **Then** la acción destructiva se distingue con la variante de alerta y con un
   texto claro, y "Cancelar" usa el estilo neutro.
4. **Given** una confirmación de una operación exitosa (por ejemplo "gasto eliminado" o
   "registro guardado"), **When** se muestra, **Then** usa el color positivo con ícono y texto.

---

### User Story 4 - Cambiar un color en un solo lugar (Priority: P2)

Una persona del equipo quiere ajustar un color de la paleta (por ejemplo, un tono del
primario). Lo cambia en un único lugar y toda la aplicación lo refleja, sin tener que buscar
colores sueltos en cada pantalla.

**Why this priority**: es lo que mantiene la unidad a futuro y evita que cada pantalla vuelva
a manejar sus colores. Sus beneficiarios son quienes mantienen el producto, no el usuario
final, por eso va después de las historias visibles.

**Independent Test**: cambiar el valor de un color de la paleta en su definición única y
comprobar, recorriendo las pantallas, que todos los elementos que usaban ese color cambian y
que ninguno queda con el valor anterior.

**Acceptance Scenarios**:

1. **Given** la definición única de la paleta, **When** se cambia el valor del color primario,
   **Then** botones, enlaces, navegación activa y foco de todas las pantallas cambian al
   nuevo valor.
2. **Given** el código de las pantallas, **When** se revisa, **Then** ninguna pantalla ni
   componente escribe un valor de color propio: todos toman sus colores de la definición única.

---

### User Story 5 - Gráficas y visualizaciones por categoría coherentes (Priority: P3)

Cuando una pantalla muestra una visualización de gastos por categoría (barras de progreso del
presupuesto, o cualquier gráfica que se incluya), las categorías se distinguen con tonos
derivados del teal y del carbón, y siempre llevan su nombre y valor en texto. El verde y el
naranja aparecen en esas visualizaciones solo para mostrar si el presupuesto se cumple.

**Why this priority**: hoy la aplicación no tiene gráficas por categoría más allá de las
barras de progreso del presupuesto; esta regla evita que una gráfica futura rompa la
identidad, y asegura que las barras existentes ya la cumplan.

**Independent Test**: revisar cada barra o gráfica de gastos por categoría y confirmar que
sus tonos salen del teal y del carbón, que cada elemento tiene etiqueta de texto, y que el
verde o el naranja solo aparecen para indicar cumplimiento del presupuesto.

**Acceptance Scenarios**:

1. **Given** una visualización con varias categorías, **When** se muestra, **Then** cada
   categoría usa un tono distinto derivado del teal o del carbón y está identificada por su
   nombre y su valor en texto, no solo por el color.
2. **Given** la barra de progreso del presupuesto de una categoría, **When** el gasto está
   dentro del límite, **Then** el indicador usa el color positivo; **When** lo supera,
   **Then** usa el color de alerta; en ambos casos con texto del estado al lado.
3. **Given** más categorías que tonos distinguibles, **When** se muestran, **Then** siguen
   siendo identificables por su etiqueta de texto.

---

### Edge Cases

- Gasto exactamente igual al límite (100 %): no está superado; está "por superarse" (FR-009).
- Saldo negativo (gastos mayores que ingresos): se ve en color de texto normal con signo
  menos, igual que un saldo positivo; no se pinta de naranja porque no es una alerta de
  presupuesto.
- Gasto de exactamente 80 % del límite: ya está "por superarse"; 79,99 % sigue dentro del
  límite.
- Límite que cambia: si la persona sube o baja el límite de una categoría, el estado se
  recalcula con el límite vigente y el color cambia de acuerdo.
- Categoría sin límite de presupuesto: no tiene estado de presupuesto, así que no lleva verde
  ni naranja.
- Categoría de ingreso: no tiene presupuesto; no lleva colores de estado de presupuesto.
- La persona usa un modo de alto contraste del sistema o una pantalla en escala de grises: el
  estado sigue identificándose por ícono y texto.
- La persona tiene daltonismo (rojo-verde): verde y naranja no son el único portador del
  estado, siempre hay ícono y texto.
- Controles nativos del navegador (barra de progreso, casillas, selectores de fecha): no
  pueden mostrarse con los colores por defecto del navegador si estos salen de la paleta.
- Texto sobre naranja: ni el texto carbón ni el blanco alcanzan el contraste requerido sobre
  el naranja base, así que el naranja base solo se usa en íconos, bordes e indicadores, y los
  textos y fondos de acción de alerta usan la variante oscura.
- Foco sobre un botón teal: el anillo de foco debe verse sobre el propio botón y sobre el
  fondo, sin confundirse con él.
- Pantallas con mensajes de la API (errores, alertas de presupuesto): el color lo pone la
  presentación; el texto exacto sigue siendo el de la API.
- Un navegador que pide modo oscuro: la aplicación mantiene su único tema; no hay modo oscuro.

## Requirements *(mandatory)*

### Functional Requirements

**Paleta y definición única**

- **FR-001**: La web MUST definir una paleta única con exactamente estos colores base: fondo
  `#F4F4F0`, superficie `#FFFFFF`, primario `#1E7A8C`, texto principal `#2B2F36`, positivo
  `#3BAA7A` y alerta `#F26B1D`.
- **FR-002**: La paleta MUST definir, a partir de esos colores, todas las variantes que la
  aplicación necesita: texto secundario, bordes y controles deshabilitados (grises derivados
  del carbón), variante oscura del positivo y variante oscura de la alerta aptas para texto,
  fondos tenues de aviso derivados del positivo y de la alerta, y los tonos de teal y carbón
  para gráficas. No se inventan grises ni otros tonos fuera de esas variantes.
- **FR-003**: Cada color de la paleta MUST estar definido en un solo lugar de la aplicación;
  cambiar su valor ahí MUST actualizar todas las pantallas sin tocar cada una.
- **FR-004**: Ninguna pantalla ni componente MUST usar un color fuera de la paleta y sus
  variantes definidas, incluidos los controles nativos del navegador y las pantallas de
  carga, de error y de "no encontrado".

**Uso de los colores**

- **FR-005**: El fondo de la aplicación MUST ser el color de fondo; las tarjetas, los
  diálogos y las tablas MUST ser de color de superficie.
- **FR-006**: Los botones principales, los enlaces, la navegación activa y el foco MUST usar
  el color primario. Los títulos y el texto principal MUST usar el color de texto principal.
- **FR-007**: El color de alerta MUST usarse solo para alertas: presupuesto superado o por
  superarse, errores de validación o del sistema y acciones destructivas. Un gasto normal
  MUST NOT pintarse con el color de alerta.
- **FR-008**: El color positivo MUST usarse solo para indicar que algo va bien: ingresos,
  presupuesto dentro del límite y confirmaciones. MUST NOT usarse como decoración. Los saldos
  (del mes y acumulado) no son ni alerta ni "va bien": se muestran siempre en color de texto
  normal, y un saldo negativo se identifica con el signo menos, sin verde ni naranja.
- **FR-009**: Cada categoría de gasto MUST mostrar uno de cuatro estados de presupuesto:
  dentro del límite, por superarse, superado y sin límite. "Superado" es lo que la API ya
  informa como presupuesto excedido (gasto mayor que el límite). "Por superarse" es cuando el
  porcentaje usado del límite, que ya entrega la API, es de 80 % o más y el presupuesto aún
  no está superado. Dentro del límite (menos de 80 %) usa el color positivo, por superarse y
  superado usan el color de alerta, y sin límite no usa ningún color de estado. Los dos
  estados de alerta se distinguen a simple vista y no solo por el texto: "superado" lleva
  énfasis mayor (indicador relleno, ícono de alerta y texto en negrita) y "por superarse"
  énfasis menor (indicador con contorno, ícono de advertencia y texto normal). Ambos llevan
  su texto de estado ("Superado" / "Por superarse"). Este estado, con el mismo diseño, MUST
  mostrarse en todo lugar donde la web presente el consumo del presupuesto de una categoría:
  la pantalla de presupuestos y el formulario de gasto justo después de guardar, que avisa
  también cuando el gasto deja la categoría "por superarse".

**Accesibilidad**

- **FR-010**: Todo texto MUST cumplir WCAG 2.1 AA: contraste mínimo de 4,5:1 para texto normal
  y de 3:1 para texto grande, sobre el fondo y sobre las superficies en que se muestre.
- **FR-011**: Como el positivo y la alerta base no alcanzan 4,5:1 como texto sobre el fondo, y
  el texto carbón ni el blanco lo alcanzan sobre la alerta base, la paleta MUST ofrecer una
  variante oscura de cada uno para texto y para fondos de acción; los colores base solo se
  usan en íconos, bordes e indicadores. El primario MUST usarse con su valor exacto (no puede
  aclararse porque sobre el fondo queda justo en 4,5:1).
- **FR-012**: Los bordes y los indicadores que son necesarios para entender un control (borde
  de un campo, anillo de foco, barra de progreso) MUST tener un contraste mínimo de 3:1 contra
  lo que tienen alrededor.
- **FR-013**: El estado (presupuesto, error, éxito, ingreso, acción destructiva) MUST
  comunicarse siempre con un ícono o un texto además del color; nunca solo con color.
- **FR-014**: El anillo de foco MUST ser visible en teal sobre el fondo, las superficies y los
  botones, y las garantías de teclado y lector de pantalla de la spec 003 MUST mantenerse.

**Formularios y avisos**

- **FR-015**: Los campos de formulario MUST mostrar el foco en teal.
- **FR-016**: Los errores de validación MUST mostrarse con la variante oscura de la alerta,
  con un ícono y un mensaje en texto en español, en todos los formularios con el mismo estilo.
- **FR-017**: Los avisos de la aplicación MUST seguir esta equivalencia: error y advertencia →
  alerta; confirmación → positivo; información neutra → primario/carbón. Cada aviso conserva
  su ícono y su texto.
- **FR-018**: Las acciones destructivas (por ejemplo "Eliminar" un ingreso o un gasto) MUST
  distinguirse con la variante de alerta, y la acción de cancelar MUST usar el estilo neutro.

**Visualizaciones**

- **FR-019**: Las barras o gráficas de gastos por categoría MUST usar tonos derivados del teal
  y del carbón para distinguir categorías, cada elemento identificado además por su nombre y
  valor en texto. El verde y el naranja MUST aparecer en ellas solo para mostrar si el
  presupuesto se cumple.

**Límites del cambio**

- **FR-020**: El cambio MUST limitarse a la presentación: no cambia la lógica de negocio, los
  datos mostrados, los textos, la tipografía ni la disposición de las pantallas.
- **FR-021**: La aplicación MUST tener un solo tema, el de esta paleta. El modo oscuro actual
  MUST eliminarse por completo: no quedan colores ni reglas que cambien la apariencia según
  la preferencia de modo oscuro del sistema.
- **FR-022**: El cambio MUST cubrir todo el frontend web: login, registro, inicio, listas y
  formularios de gastos e ingresos, categorías, subcategorías, presupuestos, y los
  componentes compartidos (botones, campos, avisos, diálogos, paginación, selector de mes,
  esqueletos de carga, páginas de error y de "no encontrado").
- **FR-023**: Los íconos de estado MUST seguir siendo los de la biblioteca de íconos que ya
  usa la web, coloreados con la paleta; no se introducen otras bibliotecas de íconos.

### Key Entities *(include if feature involves data)*

- **Paleta**: conjunto único y con nombre de los colores de la aplicación: fondo, superficie,
  primario, texto principal, positivo, alerta, y sus variantes. No es un dato del usuario;
  es una definición de presentación.
- **Variante de color**: tono derivado de un color base para un uso concreto (texto
  secundario, borde, deshabilitado, positivo para texto, alerta para texto, fondo tenue de
  aviso, tono de gráfica). Cada variante declara de qué base sale y sobre qué fondos se usa.
- **Estado de presupuesto**: situación de una categoría de gasto en el mes: dentro del límite,
  por superarse, superado o sin límite. Determina el color, el ícono y el texto con que se
  presenta; no cambia ningún dato.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En la revisión de todas las pantallas (login, registro, inicio, gastos,
  ingresos, categorías, subcategorías y presupuestos, incluidos sus estados de carga, error y
  vacío), 0 elementos usan un color que no pertenezca a la paleta y sus variantes definidas.
- **SC-002**: Cambiar el valor de un color de la paleta en su única definición actualiza el
  100 % de los elementos que lo usan, sin ninguna edición adicional en pantallas ni
  componentes.
- **SC-003**: En una prueba con al menos 5 personas, el 100 % identifica en menos de 5
  segundos cuáles categorías superaron su presupuesto en la pantalla de presupuestos, y el
  resultado se mantiene al ver la pantalla en escala de grises.
- **SC-004**: El 100 % del texto de la aplicación alcanza el contraste mínimo de WCAG 2.1 AA
  (4,5:1 normal, 3:1 grande) sobre el color en que se muestra, verificado con una herramienta
  de contraste sobre cada pantalla.
- **SC-005**: El 100 % de los estados (presupuesto, error, éxito, ingreso, acción
  destructiva) se pueden reconocer sin ver el color, solo por su ícono o su texto.
- **SC-006**: En el 100 % de los formularios, al recorrer los campos con el teclado el foco se
  ve en teal, y un envío con errores muestra cada error con ícono, texto y la variante
  accesible de la alerta.
- **SC-007**: En ninguna pantalla un gasto normal (sin alerta de presupuesto) se muestra en
  color de alerta, y en ninguna el color positivo se usa fuera de ingresos, presupuesto
  dentro del límite y confirmaciones.
- **SC-008**: Las pruebas automáticas de la web siguen pasando sin cambiar su resultado
  funcional: ninguna lógica de negocio ni dato mostrado cambia.

## Assumptions

- Alcance: todo el frontend web (`web/`), no solo el dashboard. La app móvil queda fuera. El
  backend y el contrato no cambian.
- Pila existente, que se mantiene: Next.js 16.5 (App Router), React 19 y React DOM, Tailwind
  CSS 4.3 con `@tailwindcss/turbopack`, y Font Awesome (`@fortawesome/free-solid-svg-icons`)
  para los íconos. La web ya concentra sus colores en una definición única (`globals.css`) y
  los componentes los toman por nombre; el plan decide cómo reemplazar esos valores y retirar
  los de modo oscuro, sin añadir dependencias.
- El "dashboard" de la descripción son la página de inicio y la pantalla de presupuestos. El
  estado por categoría se ve donde hoy ya se muestra el consumo del presupuesto por
  categoría; no se añaden secciones nuevas ni se rediseñan layouts (fuera de alcance).
- Hoy la aplicación no tiene gráficas por categoría más allá de las barras de progreso del
  presupuesto; las reglas de FR-019 aplican a esas barras y a cualquier visualización que se
  añada después.
- El modo oscuro se elimina y la paleta solo define colores claros. Si más adelante se quiere
  un modo oscuro, es una spec aparte con su propia paleta.
- El umbral de 80 % para "por superarse" se calcula en la presentación con el porcentaje
  usado que ya entrega la API; no se añade ningún campo ni regla al backend ni al contrato.
- Las variantes oscuras del positivo y de la alerta, los grises derivados del carbón y los
  tonos de gráficas los define el plan, con valores que cumplan los contrastes de FR-010 a
  FR-012. Esta spec fija los seis colores base y las reglas de uso, no el valor de cada
  variante.
- Los íconos y textos de estado ya existen en los avisos (spec 003); se mantienen y se
  reutilizan para el estado de presupuesto.
- Los textos visibles siguen en español y la tipografía actual no cambia.
- Un ingreso se distingue como positivo; un gasto normal usa el color de texto normal, por la
  regla de que el naranja es solo para alertas y el verde para lo que va bien.
