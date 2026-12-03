# Research: Registro e inicio de sesión de usuarios

**Feature**: `001-user-auth` | **Fecha**: 2026-12-02

Las decisiones de stack vienen dadas por la constitución, `backend-mi-bolsillo/CLAUDE.md` y la
solicitud del plan. Aquí se resuelven los puntos abiertos y se registran las decisiones que
no eran obvias. No quedan `NEEDS CLARIFICATION`.

Versiones verificadas en el repositorio local de Maven (`spring-boot-dependencies:4.2.0`):
Spring Security 7.2.0, Hibernate Validator 9.1.6, Jackson 3.1.8, Mockito 5.24.0.

**Restricción de entorno (decidida tras la primera versión del plan)**: por ahora todo se
ejecuta en local y sin contenedores, contra **PostgreSQL 18** instalado en la máquina. Por eso
no se usa Testcontainers (la solicitud original lo mencionaba); las pruebas con base de datos
usan una base de datos de pruebas en ese mismo servidor. Ver R9.

## R1. Ubicación del contrato OpenAPI

- **Decisión**: el contrato vive en `contracts/openapi.yaml` en la raíz del monorepo. Es el
  único archivo; `specs/001-user-auth/contracts/README.md` solo apunta a él.
- **Razón**: la constitución (principio II y "Estructura y Stack") fija esa ruta y los clientes
  de web y mobile se generarán desde ahí. La plantilla de Spec Kit sugiere
  `specs/<feature>/contracts/`, pero duplicar el contrato haría que dos copias diverjan.
- **Alternativas**: copia dentro de la spec (rechazada: dos fuentes de verdad); contrato
  generado desde el código con springdoc (rechazada: la constitución exige contrato primero).

## R2. Dependencias nuevas (CLAUDE.md exige justificarlas)

| Dependencia | Alcance | Justificación |
|---|---|---|
| `spring-boot-starter-validation` | compile | Bean Validation (`@NotBlank`, `@Email`, `@Size`) en los DTO de entrada; lo pide la solicitud. |
| `spring-boot-starter-security-oauth2-resource-server` | compile | Trae `spring-security-oauth2-jose` y Nimbus JOSE+JWT: `NimbusJwtEncoder`, `NimbusJwtDecoder` y el filtro Bearer. Sin librerías de terceros (no jjwt, no auth0). |

Versiones: las gestiona el BOM de Spring Boot 4.2.0; no se declara ninguna versión en el
`pom.xml`. JUnit 5, Mockito y AssertJ ya llegan con `spring-boot-starter-webmvc-test`, y
`spring-boot-starter-data-jpa-test` ya está en el `pom.xml`. **No se agrega Testcontainers**
(sin contenedores por ahora; se podrá incorporar más adelante, p. ej. para CI). No se añade
Lombok ni MapStruct (los DTO son `record`). El driver `postgresql` ya existente es compatible
con PostgreSQL 18.

## R3. Configuración desde `.env`

- **Decisión**: `application.properties` contiene
  `spring.config.import=optional:file:.env[.properties]` y mapea las variables:

  ```properties
  server.port=${SERVER_PORT}
  spring.datasource.url=jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME}
  spring.datasource.username=${DB_USERNAME}
  spring.datasource.password=${DB_PASSWORD}
  app.security.jwt.secret=${JWT_SECRET}
  ```

- **Razón**:
  - La ruta `.env` se resuelve contra el directorio de trabajo. `mvnw spring-boot:run` y
    Surefire se ejecutan desde `backend-mi-bolsillo/`, así que encuentra el archivo.
  - El formato `[.properties]` es obligatorio porque `.env` no tiene extensión. Es formato
    `clave=valor` sin comillas ni prefijo `export`; la plantilla lo respeta.
  - `optional:` permite que en CI o en un servidor las mismas variables vengan del entorno del
    sistema operativo (Spring las resuelve en los `${...}`) sin exigir el archivo.
  - Sin valor por defecto en `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `SERVER_PORT` y
    `JWT_SECRET`: si falta una, Spring falla al arrancar con
    `Could not resolve placeholder 'DB_NAME'`, que nombra la variable (FR-019).
  - `server.port=${SERVER_PORT}` es explícito porque la vinculación relajada de `SERVER_PORT`
    solo aplica a variables del sistema, no a claves leídas de un archivo `.env`.
- **Conflicto con CLAUDE.md**: la sección "Seguridad" de `CLAUDE.md` menciona `${DB_URL}`. La
  solicitud pide `DB_NAME`, `DB_HOST` y `DB_PORT`, que son más cómodas de configurar. Se
  construye la URL JDBC con ellas y la tarea de implementación actualiza `CLAUDE.md` (sección
  Seguridad y "Estado actual") en el mismo cambio. No contradice la constitución.
- **Alternativas**: `spring-dotenv` o `dotenv-java` (rechazadas: dependencia de terceros sin
  necesidad); importar sin `optional:` (rechazada: rompe CI y producción sin archivo).

## R4. JWT HS256 con Nimbus (sin terceros)

- **Clave**: `JWT_SECRET` es una cadena de texto plano leída como UTF-8 (no Base64). Se exige
  longitud mínima de 32 bytes (256 bits, el mínimo de HS256) con
  `@ConfigurationProperties` validado (`@Size(min = 32)`); si no cumple, el backend no
  arranca. La clave es `SecretKeySpec(bytes, "HmacSHA256")`.
- **Codificador**: `NimbusJwtEncoder(new ImmutableSecret<>(secretKey))`. El encabezado se
  construye con `JwsHeader.with(MacAlgorithm.HS256)` en cada emisión.
- **Decodificador**: `NimbusJwtDecoder.withSecretKey(secretKey).macAlgorithm(MacAlgorithm.HS256)`.
  Solo acepta HS256, así que `alg: none` u otros algoritmos se rechazan.
- **Claims**: `sub` = id del usuario como texto, `iat`, `exp` y `token_type` con valor
  `access` o `refresh`. Sin `jti` ni `iss` (no hay revocación ni varios emisores; YAGNI).
- **Distinción de tipo** (FR-013): dos decodificadores, cada uno con su
  `DelegatingOAuth2TokenValidator`:
  - `accessTokenDecoder`: validador de marca de tiempo + `token_type == access`. Es el que
    usa el filtro de recurso protegido.
  - `refreshTokenDecoder`: validador de marca de tiempo + `token_type == refresh`. Lo usa
    `TokenService` en `/auth/refresh`.
  - Como hay dos beans `JwtDecoder`, `SecurityConfig` indica el de acceso explícitamente con
    `oauth2ResourceServer(o -> o.jwt(j -> j.decoder(accessTokenDecoder)))`; el de renovación
    no es un bean de tipo `JwtDecoder` visible para la autoconfiguración (se envuelve en un
    componente propio `RefreshTokenDecoder`).
- **Tolerancia de reloj**: `JwtValidators.createDefault()` usa una tolerancia de 60 s, lo que
  aceptaría un token vencido hasta un minuto después. La spec pide rechazar tokens vencidos,
  así que se construye `JwtTimestampValidator(Duration.ZERO)` en lugar del validador por
  defecto.
- **Renovación sin extender** (FR-015): `/auth/refresh` emite solo un token de acceso nuevo.
  No emite otro token de renovación, por lo que su `exp` no cambia nunca. Se comprueba además
  que el usuario del `sub` sigue existiendo (`UserService.findById`).
- **Reloj inyectable**: `TokenService` recibe un `Clock` (bean de producción
  `Clock.systemUTC()`) para que las pruebas fabriquen tokens vencidos sin dormir.
- **Alternativas**: un solo decodificador y comprobar el tipo en código (rechazada: es fácil
  olvidar la comprobación en un recurso nuevo; con el validador, el filtro rechaza solo);
  RS256 (rechazada: la solicitud fija HS256); `jjwt` o `java-jwt` (rechazadas por la solicitud).

## R5. BCrypt

- **Decisión**: bean `PasswordEncoder` = `BCryptPasswordEncoder` con el costo por defecto
  (10), en `SecurityConfig`. Se inyecta en `UserService` (cifra al registrar) y en
  `AuthService` (compara al iniciar sesión).
- **Límite de 72**: BCrypt solo usa los primeros 72 **bytes**. La spec limita a 72
  **caracteres**; una clave con caracteres multibyte podría pasar de 72 bytes. El DTO
  de registro valida además que `password.getBytes(UTF_8).length <= 72` y devuelve el mismo
  mensaje de la validación de longitud, para no truncar en silencio.
- **Inicio de sesión con email inexistente**: se compara contra un hash BCrypt fijo
  (generado una vez al arrancar) para que la respuesta tarde parecido a una clave incorrecta;
  así FR-010 ("sin revelar si el email existe") no se rompe por tiempo de respuesta.

## R6. Validación y mensajes en español

- **Decisión**: las anotaciones llevan su `message` en español directamente
  (`@NotBlank(message = "El nombre es obligatorio")`); no hay `messages.properties`.
- **Razón**: hay una sola lengua soportada y pocas reglas; un archivo de mensajes añadiría
  una capa sin beneficio (principio VII).
- **Espacios del email** (FR-003): el record `RegisterRequest`/`LoginRequest` recorta
  (`trim()`) el email en su constructor compacto, antes de que corra la validación. Pasar a
  minúsculas es regla de negocio y se hace en `UserService` (`toLowerCase(Locale.ROOT)`), de
  modo que la base de datos solo contiene emails normalizados.
- **Clave de inicio de sesión**: solo `@NotBlank`. No se revalida el rango 8–72 al iniciar
  sesión para no revelar la política ni rechazar claves antiguas.
- **Formato de error**: `@RestControllerAdvice` único en `common/` que extiende
  `ResponseEntityExceptionHandler`, devuelve `ProblemDetail` (RFC 9457) y agrega la propiedad
  `errors` (`[{field, message}]`) en los 400 de validación.

## R7. Manejo de errores y códigos HTTP

| Situación | Excepción de dominio | HTTP |
|---|---|---|
| Email ya registrado (incluye la carrera de dos registros) | `EmailAlreadyRegisteredException` | 409 |
| Email o clave incorrectos | `InvalidCredentialsException` | 401 |
| Token de renovación inválido, vencido, de otro tipo o usuario inexistente | `InvalidTokenException` | 401 |
| Cuerpo con campos inválidos o JSON mal formado | (Spring) | 400 |
| Recurso protegido sin token, alterado, vencido o de tipo incorrecto | (filtro de Spring Security) | 401 |

- **Carrera de dos registros** (edge case de la spec): `UserService.register` hace
  `existsByEmail` y luego `saveAndFlush`; si aun así la restricción única de la base de datos
  salta (`DataIntegrityViolationException`), se traduce a `EmailAlreadyRegisteredException`.
  La restricción única es la garantía real; la comprobación previa solo da un mensaje rápido.
- **401 de Spring Security**: un `AuthenticationEntryPoint` propio (en `config/`) escribe un
  `ProblemDetail` JSON con `detail` en español y conserva el encabezado
  `WWW-Authenticate: Bearer`. Sin él, el filtro respondería con cuerpo vacío.
- **Sin filtrado de detalles**: el manejador genérico responde 500 con un mensaje fijo en
  español; nunca incluye `getMessage()` ni la traza.

## R8. Esquema de base de datos

- **Decisión**: `spring.jpa.hibernate.ddl-auto=update`; no se añade Flyway ni Liquibase.
- **Razón**: la constitución (principio III) establece que las entidades de `model/` generan
  el esquema, y la tabla `users` es lo único que existe. Una herramienta de migraciones sería
  una dependencia nueva sin necesidad hoy.
- **Riesgo asumido**: `update` no sirve para producción cuando haya datos reales; queda
  anotado para que una spec posterior introduzca migraciones antes del primer despliegue.
- **Unicidad del email**: `@Table(name = "users", uniqueConstraints = @UniqueConstraint(name = "uk_users_email", columnNames = "email"))`.
  La unicidad "sin distinguir mayúsculas" se logra guardando siempre el email en minúsculas.

## R9. Estrategia de pruebas (local, PostgreSQL 18, sin contenedores)

| Capa / tema | Tipo | Notas |
|---|---|---|
| `UserService`, `AuthService`, `TokenService` | JUnit 5 + Mockito | Sin Spring ni base de datos. `TokenService` con `Clock` fijo y claves reales (no se simulan). |
| `AuthController` | `@WebMvcTest` | `AuthService` con `@MockitoBean`; se importan `SecurityConfig` y el manejador global para probar 400/401/409 reales. Sin base de datos. |
| `UserRepository` | `@DataJpaTest` contra PostgreSQL local | `@AutoConfigureTestDatabase(replace = NONE)`; comprueba la restricción única y los nombres de columnas. Cada prueba revierte su transacción. |
| Punta a punta | `@SpringBootTest` + MockMvc contra PostgreSQL local | Registro → inicio de sesión → renovación; recurso protegido con token válido, alterado, vencido y de renovación. Limpia `users` en `@BeforeEach`. |
| Configuración | Prueba unitaria del validador de `JwtProperties` | Clave corta no arranca. La ausencia de variable se comprueba a mano (quickstart). |

- **Base de datos de pruebas separada**: el perfil `test` usa otra base de datos del mismo
  servidor PostgreSQL 18 (por defecto `mi_bolsillo_test`, configurable con `TEST_DB_NAME`
  opcional en `.env`), con `spring.jpa.hibernate.ddl-auto=create-drop`. Nunca debe apuntar a la
  base de desarrollo, porque `create-drop` borra el esquema. Usuario, clave, host y puerto se
  reutilizan de `DB_USERNAME`, `DB_PASSWORD`, `DB_HOST` y `DB_PORT` (el `.env` real).
  Las dos bases deben crearse a mano una sola vez (quickstart, requisitos previos).
- **Boot 4**: los paquetes de las anotaciones de prueba cambiaron (por ejemplo
  `@WebMvcTest` está en `org.springframework.boot.webmvc.test.autoconfigure`) y `@MockBean`
  fue sustituido por `@MockitoBean`. La implementación usa los nombres de Boot 4 y el
  compilador es quien los confirma (`mvnw test-compile`).
- **Propiedades de prueba**: `src/test/resources/application-test.properties` (perfil `test`,
  activado con `@ActiveProfiles("test")`) fija `spring.datasource.url` hacia la base de
  pruebas, define `SERVER_PORT` y un `JWT_SECRET` de prueba de 32+ caracteres (valor de
  prueba, no un secreto real). `DB_USERNAME` y `DB_PASSWORD` vienen del `.env` local o del
  entorno, así que las pruebas con base de datos requieren esa configuración (igual que correr
  la API). Las pruebas de `service` y `controller` no leen la base de datos y no la necesitan.
- **Requisito local**: PostgreSQL 18 en ejecución. Si no está disponible, las pruebas de
  `persistence` e integración fallan al conectar; el resto pasa.
- **Prueba de recurso protegido sin endpoint nuevo**: no se agrega un `/me` (fuera de
  alcance). Se solicita una ruta inexistente bajo `/api/v1/`: sin token o con token inválido
  responde 401; con un token de acceso válido pasa la autenticación y llega a 404.

## R10. Validación del contrato contra las respuestas (constitución, principio V)

- **Decisión**: en esta spec no se añade un validador automático de OpenAPI. Las pruebas
  `@WebMvcTest` y de integración afirman códigos de estado, tipo de contenido y campos
  exactos de cada respuesta según `contracts/openapi.yaml`, y el contrato se revisa a mano
  contra ellas.
- **Razón**: ni existe CI en el repositorio ni se pidió una librería de validación; añadir
  `swagger-request-validator` (tercero, de compatibilidad no verificada con Spring Framework 7
  y Jackson 3) iría contra el principio VII sin que se pida.
- **Seguimiento**: se registra como desviación en "Complexity Tracking" del plan; se resolverá
  en la spec que introduzca CI.

## R11. Seguridad transversal

- Filtro stateless: sesión `STATELESS`, CSRF deshabilitado (API con token Bearer, sin
  cookies).
- Rutas públicas: `POST /api/v1/auth/register`, `POST /api/v1/auth/login` y
  `POST /api/v1/auth/refresh`. `anyRequest().authenticated()` para el resto.
- El usuario autenticado se obtiene del `Jwt` del contexto de Spring Security
  (`@AuthenticationPrincipal Jwt`, `sub` → `Long`); nunca del cuerpo ni de la ruta. Ningún
  endpoint de esta spec lo necesita aún, pero `SecurityConfig` deja esa convención lista.
- CORS no se configura: no hay cliente web consumiendo todavía; se hará en la spec del
  primer cliente.
- Nada de lo recibido se escribe en los registros: no se loguean cuerpos de solicitud, claves
  ni tokens (SC-005).
