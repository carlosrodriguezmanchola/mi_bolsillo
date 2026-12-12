# Feature Specification: Registro e inicio de sesión de usuarios

**Feature Branch**: `feat/001-user-auth`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Registro e inicio de sesión de usuarios en Mi Bolsillo (CU-05 y CU-04). Registro con nombre de usuario, email y clave; email único. Inicio de sesión solo con email y clave. Sesión con token de acceso de 1 hora y token de renovación de 1 semana; con el token de renovación se obtiene un nuevo token de acceso sin volver a escribir las credenciales; pasada la semana hay que iniciar sesión de nuevo. El resto de recursos de la API requieren un token de acceso válido. Alcance: solo backend. La configuración del backend (conexión a la base de datos y puerto de la API) se lee de un único archivo .env dentro de backend-mi-bolsillo."

**Casos de uso de origen**: CU-05 "El usuario se registra" (`docs/casos_de_uso/CU-05_registrarse.puml`) y CU-04 "El usuario inicia sesión" (`docs/casos_de_uso/CU-04_iniciar_sesion.puml`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Registrarse (Priority: P1)

Una persona sin cuenta crea su cuenta en Mi Bolsillo indicando su nombre, su email y una
clave. El sistema comprueba que los datos sean válidos y que el email no pertenezca a otra
cuenta, guarda la clave de forma segura y confirma que la cuenta fue creada. Después la
persona inicia sesión con su email y su clave (CU-04).

**Why this priority**: sin cuentas no existe ningún otro flujo; es lo primero que necesita
cualquier usuario y la base de la que dependen todas las demás funcionalidades.

**Independent Test**: se puede probar por completo enviando una solicitud de registro con
datos válidos y comprobando que la cuenta queda creada y que un segundo registro con el
mismo email es rechazado.

**Acceptance Scenarios**:

1. **Given** una persona sin cuenta, **When** se registra con nombre, email con formato
   válido y una clave que cumple la política, **Then** la cuenta queda creada y el sistema
   confirma el registro sin devolver la clave.
2. **Given** ya existe una cuenta con el email `ana@correo.com`, **When** alguien intenta
   registrarse con `ana@correo.com` (o `Ana@Correo.com`), **Then** el sistema rechaza el
   registro indicando que el email ya está registrado y no crea una cuenta nueva.
3. **Given** una persona sin cuenta, **When** envía el registro con algún campo vacío, con
   un email sin formato válido o con una clave que no cumple la política, **Then** el
   sistema rechaza el registro con un mensaje en español que indica qué campo corregir.
4. **Given** una cuenta recién creada, **When** se consultan los datos almacenados,
   **Then** la clave no aparece en texto plano en ningún lugar.

---

### User Story 2 - Iniciar sesión (Priority: P1)

Una persona con cuenta inicia sesión indicando solo su email y su clave. Si las credenciales
son correctas, el sistema le entrega una sesión formada por un token de acceso, válido
durante 1 hora, y un token de renovación, válido durante 1 semana.

**Why this priority**: es la puerta de entrada a los datos del usuario; sin ella ningún
otro recurso es utilizable.

**Independent Test**: con una cuenta ya creada, se envía el email y la clave y se comprueba
que se reciben ambos tokens con sus vigencias, y que credenciales incorrectas no reciben
ninguno.

**Acceptance Scenarios**:

1. **Given** una cuenta registrada, **When** el usuario inicia sesión con su email y su
   clave correctos, **Then** recibe un token de acceso que vence a la hora y un token de
   renovación que vence a la semana, junto con su tiempo de vigencia.
2. **Given** una cuenta registrada, **When** el usuario inicia sesión con una clave
   incorrecta o con un email que no existe, **Then** el sistema rechaza el acceso con el
   mismo mensaje genérico en ambos casos ("Email o clave incorrectos") y no entrega tokens.
3. **Given** cualquier estado, **When** se envía el inicio de sesión con algún campo vacío
   o con un email sin formato válido, **Then** el sistema rechaza la solicitud con un
   mensaje en español que indica qué campo corregir.

---

### User Story 3 - Acceder a recursos protegidos (Priority: P1)

Todos los recursos del sistema distintos del registro, el inicio de sesión y la renovación
de la sesión (categorías, ingresos, gastos y los que se añadan después) solo responden si
la solicitud incluye un token de acceso válido y vigente.

**Why this priority**: es la garantía de seguridad que exige la constitución (principio
IV); sin ella, cualquier recurso futuro quedaría expuesto.

**Independent Test**: se llama a un recurso protegido sin token, con un token alterado, con
un token vencido y con un token válido, y se comprueba que solo el último es aceptado.

**Acceptance Scenarios**:

1. **Given** un recurso protegido, **When** se solicita sin token de acceso, **Then** el
   sistema responde que se requiere autenticación.
2. **Given** un recurso protegido, **When** se solicita con un token de acceso alterado o
   vencido, **Then** el sistema responde que se requiere autenticación.
3. **Given** un recurso protegido, **When** se solicita con un token de renovación en lugar
   de un token de acceso, **Then** el sistema lo rechaza.
4. **Given** un usuario con sesión iniciada, **When** solicita un recurso protegido con su
   token de acceso vigente, **Then** el sistema identifica al usuario a partir del token y
   responde.

---

### User Story 4 - Renovar la sesión (Priority: P2)

Cuando el token de acceso vence, el usuario obtiene uno nuevo presentando su token de
renovación, sin volver a escribir email ni clave. El token de renovación conserva su fecha
de vencimiento original: pasada una semana desde el inicio de sesión, el usuario debe
iniciar sesión de nuevo.

**Why this priority**: mejora mucho la experiencia (evita pedir credenciales cada hora),
pero el sistema ya es usable y seguro sin ella.

**Independent Test**: con un token de renovación vigente se obtiene un nuevo token de
acceso que permite usar recursos protegidos; con uno vencido o alterado se rechaza.

**Acceptance Scenarios**:

1. **Given** un token de renovación vigente, **When** el usuario lo presenta para renovar,
   **Then** recibe un nuevo token de acceso válido durante 1 hora.
2. **Given** un token de renovación emitido hace más de una semana, **When** el usuario lo
   presenta, **Then** el sistema lo rechaza y el usuario debe iniciar sesión de nuevo.
3. **Given** un token de renovación alterado, o un token de acceso presentado en su lugar,
   **When** se intenta renovar, **Then** el sistema lo rechaza.
4. **Given** un usuario que renovó varias veces su token de acceso, **When** se cumple una
   semana desde su inicio de sesión, **Then** ya no puede renovar y debe iniciar sesión.

---

### User Story 5 - Configurar el backend por entorno (Priority: P2)

Quien despliega o desarrolla el backend configura la conexión a la base de datos (nombre de
la base de datos, usuario y clave) y el puerto de la API en un único archivo de entorno
dentro de `backend-mi-bolsillo/`, sin escribir secretos en el código ni en el repositorio.

**Why this priority**: es necesario para levantar el backend en cualquier máquina, pero no
aporta funcionalidad visible al usuario final.

**Independent Test**: con un archivo de entorno con valores distintos (otra base de datos y
otro puerto) el backend arranca usándolos sin cambiar ningún archivo versionado.

**Acceptance Scenarios**:

1. **Given** un archivo de entorno con nombre de base de datos, usuario, clave y puerto,
   **When** se levanta el backend, **Then** se conecta a esa base de datos y atiende en ese
   puerto.
2. **Given** el repositorio recién clonado, **When** se revisan los archivos versionados,
   **Then** existe una plantilla de ejemplo del archivo de entorno sin valores secretos, y
   el archivo de entorno real no está versionado.
3. **Given** falta un valor obligatorio en el archivo de entorno, **When** se levanta el
   backend, **Then** no arranca y el error indica qué valor falta.

---

### Edge Cases

- Registro con email que solo difiere en mayúsculas de uno existente: se trata como el
  mismo email y se rechaza.
- Registro o inicio de sesión con espacios al inicio o al final del email: se ignoran esos
  espacios.
- Dos registros simultáneos con el mismo email: solo uno se crea.
- Inicio de sesión con una clave correcta pero con distinto uso de mayúsculas: se rechaza
  (la clave distingue mayúsculas y minúsculas).
- Token de acceso que vence mientras el usuario lo está usando: la siguiente solicitud se
  rechaza y el cliente debe renovar.
- Token firmado con otra clave secreta (por ejemplo, de otro entorno): se rechaza.
- Respuestas de registro, inicio de sesión y renovación nunca incluyen la clave ni su forma
  cifrada.

## Requirements *(mandatory)*

### Functional Requirements

**Registro (CU-05)**

- **FR-001**: El sistema MUST permitir crear una cuenta con nombre, email y clave.
- **FR-002**: El sistema MUST exigir que el nombre no esté vacío y tenga como máximo 100
  caracteres.
- **FR-003**: El sistema MUST exigir un email con formato válido de como máximo 150
  caracteres, y tratarlo sin distinguir mayúsculas y sin espacios al inicio o al final.
- **FR-004**: El sistema MUST rechazar el registro si el email ya pertenece a otra cuenta.
- **FR-005**: El sistema MUST exigir una clave de entre 8 y 72 caracteres.
- **FR-006**: El sistema MUST almacenar la clave solo de forma cifrada e irreversible.
- **FR-007**: Tras un registro exitoso, el sistema MUST confirmar la creación de la cuenta
  y devolver los datos públicos del usuario (identificador, nombre y email), sin iniciar
  sesión; el usuario inicia sesión después (CU-04).

**Inicio de sesión (CU-04)**

- **FR-008**: El sistema MUST permitir iniciar sesión solo con email y clave.
- **FR-009**: Con credenciales correctas, el sistema MUST entregar un token de acceso con
  vigencia de 1 hora y un token de renovación con vigencia de 1 semana, e indicar sus
  vigencias.
- **FR-010**: Con credenciales incorrectas, el sistema MUST responder con un único mensaje
  genérico, sin revelar si el email existe.

**Sesión y recursos protegidos**

- **FR-011**: El sistema MUST exigir un token de acceso válido y vigente en todos los
  recursos excepto registro, inicio de sesión y renovación de sesión.
- **FR-012**: El sistema MUST identificar al usuario autenticado únicamente a partir del
  token de acceso, nunca a partir de datos enviados en la solicitud.
- **FR-013**: El sistema MUST rechazar tokens alterados, vencidos o de un tipo distinto al
  esperado (un token de renovación no sirve como token de acceso y viceversa).
- **FR-014**: El sistema MUST permitir obtener un nuevo token de acceso de 1 hora
  presentando un token de renovación vigente, sin pedir credenciales.
- **FR-015**: La renovación MUST NOT extender la vigencia del token de renovación: una
  semana después del inicio de sesión el usuario debe autenticarse de nuevo.

**Mensajes**

- **FR-016**: Todo error de validación o de autenticación MUST devolverse con un mensaje en
  español comprensible para el usuario final, sin detalles internos del sistema.

**Configuración (requisito operativo)**

- **FR-017**: El backend MUST leer el nombre de la base de datos, el usuario y la clave de
  la base de datos, el puerto de la API y la clave secreta para firmar los tokens desde un
  único archivo de entorno ubicado en `backend-mi-bolsillo/`.
- **FR-018**: El archivo de entorno real MUST NOT versionarse; MUST versionarse una
  plantilla de ejemplo con los nombres de las variables y sin valores secretos.
- **FR-019**: Si falta un valor obligatorio de configuración, el backend MUST negarse a
  arrancar indicando cuál falta.

### Key Entities

- **Usuario** (`usuario` en el MER): persona con cuenta en Mi Bolsillo. Atributos:
  identificador, nombre, email (único) y clave cifrada. Es el dueño de categorías,
  ingresos y gastos en funcionalidades posteriores.
- **Sesión**: no es un dato almacenado sino el par de credenciales temporales que el
  sistema entrega al iniciar sesión: token de acceso (1 hora) y token de renovación
  (1 semana). Ambos identifican al usuario.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona completa el registro y su primer inicio de sesión en menos de
  1 minuto.
- **SC-002**: El 100 % de los intentos de registro con un email ya existente son
  rechazados, incluidas variantes que solo cambian mayúsculas.
- **SC-003**: El 100 % de las solicitudes a recursos protegidos sin token, con token
  alterado, vencido o de tipo incorrecto son rechazadas.
- **SC-004**: Un usuario que usa la aplicación a diario no necesita escribir sus
  credenciales más de una vez por semana.
- **SC-005**: Ninguna clave aparece en texto plano en el almacenamiento, en las respuestas
  ni en los registros del sistema.
- **SC-006**: El backend se puede levantar en otra máquina, con otra base de datos y otro
  puerto, cambiando solo el archivo de entorno.

## Assumptions

- "Nombre de usuario" corresponde al campo `nombre` del MER: es un nombre visible, no un
  identificador para iniciar sesión, y puede repetirse entre usuarios.
- Política de clave: entre 8 y 72 caracteres, sin requisitos adicionales de composición
  en esta versión.
- El registro no inicia sesión automáticamente, siguiendo el flujo de CU-05 (tras crear la
  cuenta el usuario va a iniciar sesión).
- Cerrar sesión y revocar tokens quedan fuera de alcance: para salir, el cliente descarta
  sus tokens. Un token de renovación robado seguiría siendo válido hasta su vencimiento.
- Recuperación de clave, verificación del email por correo, bloqueo por intentos fallidos
  y edición del perfil quedan fuera de alcance.
- El archivo de entorno incluye además la clave secreta para firmar los tokens, porque es
  un secreto y la constitución exige que los secretos vivan en variables de entorno.
- El servidor de la base de datos es local (equipo del desarrollador) en su puerto
  estándar, salvo que el archivo de entorno indique otra cosa.
- Alcance solo del backend; web y mobile consumirán estos recursos en specs posteriores.
  El contrato de estos recursos se define en `contracts/openapi.yaml` (constitución,
  principio II).
