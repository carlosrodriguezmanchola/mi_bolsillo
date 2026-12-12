---

description: "Lista de tareas de 001-user-auth: registro, inicio de sesión y renovación de sesión"
---

# Tasks: Registro e inicio de sesión de usuarios

**Input**: documentos de diseño en `/specs/001-user-auth/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/README.md](contracts/README.md) y el contrato canónico [`contracts/openapi.yaml`](../../contracts/openapi.yaml) (ya escrito; el orden de la constitución es contrato → backend, así que no se cambia sin actualizarlo primero).

**Pruebas**: incluidas. La constitución (principio V) las exige y el plan las define. Dentro de cada historia se escriben primero y deben fallar antes de implementar.

**Entorno**: ejecución 100 % local, **sin contenedores ni Testcontainers**, contra **PostgreSQL 18 local**. Las pruebas de `@DataJpaTest` y de integración usan la base `mi_bolsillo_test` (`TEST_DB_NAME` opcional) con el perfil `test`. Las pruebas de `service` y `controller` no usan base de datos.

## Formato: `[ID] [P?] [Story] Descripción`

- **[P]**: se puede ejecutar en paralelo (archivos distintos, sin dependencias pendientes).
- **[Story]**: historia de la spec (US1 a US5).
- Todas las rutas son relativas a la raíz del monorepo.

## Convenciones del backend (aplican a todas las tareas)

Salen de la constitución y de `backend-mi-bolsillo/CLAUDE.md`:

- Raíz del paquete: `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/` (en las tareas, `…/backend/`). Pruebas en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/` con el mismo paquete que la clase probada y sufijo `Test`.
- Código en inglés; comentarios y Javadoc en español; Javadoc en los métodos públicos de los `service` explicando la regla de negocio. Indentación con **tabulaciones**. Inyección por constructor con campos `private final`, nunca `@Autowired` en campos.
- Los controladores solo reciben y devuelven DTOs (`record`), sin lógica de negocio. SQL/JPQL/`EntityManager` solo en `persistence`.
- `@Transactional` en los métodos de `service` que escriben; `@Transactional(readOnly = true)` en los que solo leen.
- Nombres de pruebas en inglés y descriptivos (`register_returnsCreated_whenRequestIsValid`).
- Boot 4: los paquetes de las anotaciones de prueba cambiaron (p. ej. `@WebMvcTest` en `org.springframework.boot.webmvc.test.autoconfigure`) y `@MockBean` pasó a `@MockitoBean`. Confirmar los imports con `.\mvnw test-compile`.
- Comandos desde `backend-mi-bolsillo/` con `.\mvnw` (JDK 25; si hace falta `$env:JAVA_HOME = "$env:USERPROFILE\.jdks\temurin-25.0.5.1"`).

---

## Phase 1: Setup (infraestructura compartida)

**Propósito**: dependencias y plantilla de entorno.

- [X] T001 Agregar en `backend-mi-bolsillo/pom.xml` las dependencias `spring-boot-starter-validation` y `spring-boot-starter-security-oauth2-resource-server` (sin versión: las gestiona el BOM de Boot 4.2.0). No agregar Testcontainers, Lombok ni MapStruct. Verificar con `.\mvnw test-compile`.
- [X] T002 [P] Crear `backend-mi-bolsillo/.env.example` (formato `CLAVE=valor`, sin comillas ni `export`, sin secretos) con `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `SERVER_PORT`, `JWT_SECRET` (comentar que debe tener mínimo 32 caracteres) y, comentadas, `DB_HOST` (por defecto `localhost`), `DB_PORT` (por defecto `5432`) y `TEST_DB_NAME` (por defecto `mi_bolsillo_test`, nunca igual a `DB_NAME`). Debe quedar versionado (`.gitignore` ya tiene `!.env.example`).
- [X] T003 Preparar la máquina local (paso manual, no versionado): comprobar que PostgreSQL 18 está en ejecución (`psql -U <usuario> -c "SHOW server_version;"`), crear las bases vacías `mi_bolsillo` y `mi_bolsillo_test`, copiar `backend-mi-bolsillo/.env.example` a `backend-mi-bolsillo/.env` con valores reales (incluido un `JWT_SECRET` de 32+ caracteres) y confirmar con `git check-ignore backend-mi-bolsillo/.env` que el archivo no se versiona. *(Cumplida el 2026-12-03; la base `mi_bolsillo_test` se sustituye por el esquema `pruebas` de `mi_bolsillo`.)*

---

## Phase 2: Foundational (bloquea todas las historias)

**Propósito**: configuración, manejo de errores y cadena de seguridad básica que necesitan todas las historias.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta terminar esta fase.

- [X] T004 Reescribir `backend-mi-bolsillo/src/main/resources/application.properties` conservando `spring.application.name=backend-mi-bolsillo` y agregando: `spring.config.import=optional:file:.env[.properties]`, `server.port=${SERVER_PORT}`, `spring.datasource.url=jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME}`, `spring.datasource.username=${DB_USERNAME}`, `spring.datasource.password=${DB_PASSWORD}`, `spring.jpa.hibernate.ddl-auto=update`, `spring.jpa.open-in-view=false`, `app.security.jwt.secret=${JWT_SECRET}`, `app.security.jwt.access-token-ttl=PT1H` y `app.security.jwt.refresh-token-ttl=P7D`. Sin valor por defecto en `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`, `SERVER_PORT` ni `JWT_SECRET` (FR-019). Sin valores reales (FR-018).
- [X] T005 [P] Crear `backend-mi-bolsillo/src/test/resources/application-test.properties` (perfil `test`): `spring.datasource.url=jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${TEST_DB_NAME:mi_bolsillo_test}`, `spring.jpa.hibernate.ddl-auto=create-drop`, `server.port=0` y `app.security.jwt.secret=` con un valor de prueba de 32+ caracteres (no es un secreto real). `DB_USERNAME` y `DB_PASSWORD` se heredan de `.env`/entorno. Comentar en español que `create-drop` borra el esquema y por eso la base de pruebas nunca es la de desarrollo.
- [X] T006 [P] Crear `…/backend/config/JwtProperties.java`: `record` con `@ConfigurationProperties("app.security.jwt")` y `@Validated`, campos `String secret` (`@NotBlank`, `@Size(min = 32)` con mensaje en español que explique que `JWT_SECRET` necesita mínimo 32 caracteres), `Duration accessTokenTtl` y `Duration refreshTokenTtl` (`@NotNull`).
- [X] T007 [P] Crear en `…/backend/common/exception/` las excepciones de dominio (extienden `RuntimeException`, mensaje en español): `EmailAlreadyRegisteredException` ("El email ya está registrado."), `InvalidCredentialsException` ("Email o clave incorrectos.") e `InvalidTokenException` ("La sesión no es válida o venció. Inicia sesión de nuevo.").
- [X] T008 Crear `…/backend/common/GlobalExceptionHandler.java`: único `@RestControllerAdvice` que extiende `ResponseEntityExceptionHandler` y devuelve `ProblemDetail` (RFC 9457) con `detail` en español: `MethodArgumentNotValidException` → 400 con `detail` "Hay campos con errores. Corrígelos e inténtalo de nuevo." y propiedad `errors` = lista de `{field, message}`; JSON mal formado → 400; `EmailAlreadyRegisteredException` → 409; `InvalidCredentialsException` e `InvalidTokenException` → 401; cualquier otra `Exception` → 500 con mensaje fijo en español, sin `getMessage()` ni traza (depende de T007).
- [X] T009 Crear `…/backend/config/SecurityConfig.java`: `SecurityFilterChain` sin estado (`SessionCreationPolicy.STATELESS`), CSRF deshabilitado, `permitAll` solo para `POST /api/v1/auth/register`, `POST /api/v1/auth/login` y `POST /api/v1/auth/refresh`, y `anyRequest().authenticated()`; bean `PasswordEncoder` = `BCryptPasswordEncoder` (costo por defecto). Sin CORS (fuera de alcance). El soporte de resource server se agrega en US3.
- [X] T010 Agregar `@ConfigurationPropertiesScan` a `…/backend/BackendMiBolsilloApplication.java` para registrar `JwtProperties`.
- [X] T011 Actualizar `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/BackendMiBolsilloApplicationTests.java` con `@ActiveProfiles("test")` y comentario en español, y comprobar con `.\mvnw test -Dtest=BackendMiBolsilloApplicationTests` que `contextLoads` pasa contra `mi_bolsillo_test` (requiere T003). *(Cumplida el 2026-12-03 contra el esquema `pruebas`.)*

**Checkpoint**: el contexto de Spring arranca contra PostgreSQL 18 local con el perfil `test`.

---

## Phase 3: User Story 1 - Registrarse (Prioridad: P1) 🎯 MVP

**Goal**: crear una cuenta con nombre, email y clave; email único sin distinguir mayúsculas; clave guardada con BCrypt (CU-05).

**Independent Test**: `POST /api/v1/auth/register` con datos válidos devuelve 201 sin clave y un segundo registro con el mismo email (o variante de mayúsculas) devuelve 409.

### Pruebas de US1 (escribir primero; deben fallar)

- [X] T012 [P] [US1] Crear `…/test/…/user/service/UserServiceTest.java` (JUnit 5 + Mockito, sin Spring): `register` guarda el email recortado y en minúsculas (`Ana@Correo.com` → `ana@correo.com`), guarda `password_hash` producido por `PasswordEncoder` (nunca la clave en claro), lanza `EmailAlreadyRegisteredException` si `existsByEmail` es verdadero y también si `saveAndFlush` lanza `DataIntegrityViolationException` (registros simultáneos).
- [ ] T013 [P] [US1] Crear `…/test/…/user/persistence/UserRepositoryTest.java` con `@DataJpaTest`, `@AutoConfigureTestDatabase(replace = NONE)` y `@ActiveProfiles("test")` (PostgreSQL local, sin contenedores): guarda y recupera un `User`; `existsByEmail` y `findByEmail`; guardar dos usuarios con el mismo email viola la restricción `uk_users_email`; dos usuarios con el mismo `name` sí se permiten.
- [X] T014 [P] [US1] Crear `…/test/…/auth/controller/AuthControllerTest.java` con `@WebMvcTest(AuthController.class)`, `@MockitoBean AuthService`, `@Import({SecurityConfig.class, GlobalExceptionHandler.class})` y `@ActiveProfiles("test")` (solo el registro por ahora): 201 con `id`, `name`, `email` y sin `password` ni `passwordHash`; 400 con `errors[].field` correcto para nombre vacío, nombre de 101 caracteres, email sin formato, email de 151 caracteres, clave de 7 caracteres, clave de 73 caracteres y clave de 72 caracteres pero más de 72 bytes en UTF-8; email con espacios al inicio y al final llega recortado al servicio; 409 cuando el servicio lanza `EmailAlreadyRegisteredException`; el cuerpo de error es `application/problem+json` con `detail` en español.

### Implementación de US1

- [X] T015 [P] [US1] Crear `…/backend/user/model/User.java`: entidad con `@Table(name = "users", uniqueConstraints = @UniqueConstraint(name = "uk_users_email", columnNames = "email"))`. Campos con `@Column(name = ...)`: `id` `Long` `@Id @GeneratedValue(strategy = GenerationType.IDENTITY)`; `name` → `name` `varchar(100)` `NOT NULL`; `email` → `email` `varchar(150)` `NOT NULL`, único; `passwordHash` → `password_hash` `varchar(255)` `NOT NULL`. Constructor sin argumentos `protected` y constructor `User(String name, String email, String passwordHash)`; solo getters.
- [X] T016 [US1] Crear `…/backend/user/persistence/UserRepository.java` (`JpaRepository<User, Long>`) con `boolean existsByEmail(String email)` y `Optional<User> findByEmail(String email)` (depende de T015).
- [X] T017 [P] [US1] Crear `…/backend/user/dto/UserResponse.java`: `record(Long id, String name, String email)` con método estático `UserResponse.from(User user)`; nunca incluye la clave ni su hash.
- [X] T018 [US1] Crear `…/backend/user/service/UserService.java` con `register(String name, String email, String rawPassword)` (`@Transactional`, Javadoc en español): normaliza el email con `trim()` y `toLowerCase(Locale.ROOT)`, comprueba `existsByEmail` → `EmailAlreadyRegisteredException`, cifra la clave con `PasswordEncoder`, guarda con `saveAndFlush` y traduce `DataIntegrityViolationException` a `EmailAlreadyRegisteredException`; devuelve el `User` (depende de T007, T016).
- [X] T019 [P] [US1] Crear `…/backend/auth/dto/RegisterRequest.java`: `record(String name, String email, String password)` con constructor compacto que recorta (`trim()`) el email si no es nulo. Validaciones y mensajes verbatim: `name` `@NotBlank(message = "El nombre es obligatorio")` y `@Size(max = 100, message = "El nombre no puede superar los 100 caracteres")`; `email` `@NotBlank(message = "El email es obligatorio")`, `@Email(message = "El email no tiene un formato válido")` y `@Size(max = 150, message = "El email no puede superar los 150 caracteres")`; `password` `@NotBlank(message = "La clave es obligatoria")` y `@Size(min = 8, max = 72, message = "La clave debe tener entre 8 y 72 caracteres")`, más una validación adicional (`@AssertTrue` sobre un método que compruebe `password.getBytes(UTF_8).length <= 72`) con el mismo mensaje "La clave debe tener entre 8 y 72 caracteres" (BCrypt solo usa 72 bytes). La clave no se recorta. Asegurar que ese método auxiliar no altere el contrato JSON de entrada.
- [X] T020 [US1] Crear `…/backend/auth/service/AuthService.java` con `register(RegisterRequest request)` que delega en `UserService.register` y devuelve `UserResponse` (la capa `auth` usa `user` solo vía su `service`; Javadoc en español) (depende de T017, T018, T019).
- [X] T021 [US1] Crear `…/backend/auth/controller/AuthController.java` (`@RestController`, `@RequestMapping("/api/v1/auth")`) con `POST /register`: `@Valid @RequestBody RegisterRequest`, responde `201 Created` con `UserResponse` (depende de T020). Debe coincidir con `register` en `contracts/openapi.yaml`.

**Checkpoint**: T012–T014 pasan; registro funcional y verificable por sí solo (quickstart §3, filas de registro).

---

## Phase 4: User Story 2 - Iniciar sesión (Prioridad: P1)

**Goal**: con email y clave correctos entregar un token de acceso (1 h) y uno de renovación (1 semana) firmados con HS256 (CU-04).

**Independent Test**: con una cuenta creada, `POST /api/v1/auth/login` devuelve ambos tokens con `accessTokenExpiresIn: 3600` y `refreshTokenExpiresIn: 604800`; clave incorrecta o email inexistente devuelve 401 con el mismo mensaje.

### Pruebas de US2 (escribir primero; deben fallar)

- [X] T022 [P] [US2] Crear `…/test/…/auth/service/TokenServiceTest.java` (JUnit 5, sin Spring ni base de datos; construye `JwtProperties`, la clave y el `JwtEncoder` reales con un `Clock` fijo): el token de acceso lleva `sub` = id del usuario como texto, `token_type` = `access`, `iat` y `exp` = `iat` + 1 hora; el de renovación lleva `token_type` = `refresh` y `exp` = `iat` + 7 días; ambos se firman con HS256 (encabezado `alg` = `HS256`).
- [X] T023 [P] [US2] Crear `…/test/…/auth/service/AuthServiceTest.java` (Mockito) para `login`: credenciales correctas devuelven `LoginResponse` con ambos tokens, `tokenType` `Bearer` y vigencias 3600 y 604800 segundos; clave incorrecta lanza `InvalidCredentialsException`; email inexistente lanza la misma excepción; el email del login se normaliza igual que en el registro (recortado y en minúsculas); con email inexistente igualmente se invoca `PasswordEncoder.matches` contra un hash ficticio (igualar el tiempo de respuesta).
- [X] T024 [P] [US2] Agregar a `…/test/…/user/service/UserServiceTest.java` las pruebas de `findByEmail` (normaliza el email y delega en el repositorio). (Mismo archivo que T012; ejecutar después de T012.)
- [X] T025 [P] [US2] Agregar a `…/test/…/auth/controller/AuthControllerTest.java` las pruebas de `POST /api/v1/auth/login`: 200 con los cinco campos de `LoginResponse`; 400 con email vacío, email sin formato o clave vacía (`errors[].field`); 401 con `detail` "Email o clave incorrectos." cuando el servicio lanza `InvalidCredentialsException`; la respuesta nunca incluye la clave. (Mismo archivo que T014.)

### Implementación de US2

- [X] T026 [P] [US2] Crear `…/backend/config/TokenType.java`: enum `ACCESS("access")` y `REFRESH("refresh")` con `claimValue()`, y la constante del nombre del claim `token_type`.
- [X] T027 [US2] Crear `…/backend/config/JwtConfig.java` con: bean `Clock` (`Clock.systemUTC()`), `SecretKey` = `SecretKeySpec(secret.getBytes(UTF_8), "HmacSHA256")` y `JwtEncoder` = `NimbusJwtEncoder(new ImmutableSecret<>(secretKey))` (depende de T006, T026).
- [X] T028 [US2] Crear `…/backend/auth/service/TokenService.java` con `issueAccessToken(Long userId)` y `issueRefreshToken(Long userId)`: claims `sub` (id en texto), `iat`, `exp` según `JwtProperties` y `Clock`, y `token_type`; encabezado `JwsHeader.with(MacAlgorithm.HS256)`; sin `jti` ni `iss`. Nada del token ni de la clave se escribe en registros (depende de T026, T027).
- [X] T029 [US2] Agregar `findByEmail(String email)` a `…/backend/user/service/UserService.java` (`@Transactional(readOnly = true)`, normaliza el email igual que `register`, devuelve `Optional<User>`; Javadoc en español).
- [X] T030 [P] [US2] Crear `…/backend/auth/dto/LoginRequest.java`: `record(String email, String password)` con constructor compacto que recorta el email. `email`: `@NotBlank(message = "El email es obligatorio")`, `@Email(message = "El email no tiene un formato válido")`, `@Size(max = 150, message = "El email no puede superar los 150 caracteres")`; `password`: solo `@NotBlank(message = "La clave es obligatoria")` (no se revalida el rango 8–72).
- [X] T031 [P] [US2] Crear `…/backend/auth/dto/LoginResponse.java`: `record(String accessToken, String refreshToken, String tokenType, long accessTokenExpiresIn, long refreshTokenExpiresIn)` con el valor `Bearer` en `tokenType` y las vigencias en segundos.
- [X] T032 [US2] Agregar `login(LoginRequest request)` a `…/backend/auth/service/AuthService.java`: busca el usuario con `UserService.findByEmail`, compara con `PasswordEncoder.matches`; si el email no existe compara contra un hash BCrypt ficticio generado una vez al construir el servicio, y en ambos fallos lanza `InvalidCredentialsException`; si es correcto emite ambos tokens con `TokenService` (depende de T028, T029, T030, T031).
- [X] T033 [US2] Agregar `POST /login` a `…/backend/auth/controller/AuthController.java`: `@Valid @RequestBody LoginRequest`, responde `200` con `LoginResponse` (depende de T032). Debe coincidir con `login` en `contracts/openapi.yaml`.

**Checkpoint**: T022–T025 pasan; registro + inicio de sesión funcionan de punta a punta (quickstart §3, hasta "Clave incorrecta").

---

## Phase 5: User Story 3 - Acceder a recursos protegidos (Prioridad: P1)

**Goal**: todo recurso salvo registro, inicio de sesión y renovación exige un token de acceso válido y vigente; el usuario se identifica solo por el token.

**Independent Test**: una ruta protegida responde 401 sin token, con token alterado, vencido, firmado con otra clave o de tipo `refresh`, y pasa la autenticación con un token de acceso vigente.

> Depende de US2 (necesita `TokenService` para fabricar tokens de prueba).

### Pruebas de US3 (escribir primero; deben fallar)

- [X] T034 [P] [US3] Crear `…/test/…/config/JwtConfigTest.java` (sin Spring) para el decodificador de acceso: acepta un token de acceso vigente; rechaza token alterado, firmado con otra clave, vencido (incluso 1 segundo después del `exp`, porque la tolerancia de reloj es 0), con `token_type` = `refresh`, sin `token_type`, y con algoritmo distinto de HS256 (incluido `alg: none`).
- [ ] T035 [P] [US3] Crear `…/test/…/auth/AuthFlowIntegrationTest.java` con `@SpringBootTest`, `@AutoConfigureMockMvc` y `@ActiveProfiles("test")` (PostgreSQL local `mi_bolsillo_test`; limpiar `users` en `@BeforeEach` con `UserRepository`): `GET /api/v1/ping-inexistente` sin token → 401; con token de acceso alterado → 401; vencido (token emitido con un `TokenService`/`Clock` en el pasado) → 401; firmado con otra clave → 401; token de renovación usado como acceso → 401; con token de acceso vigente → 404 (pasó la autenticación; la ruta no existe). Los 401 son `application/problem+json` con `detail` en español y encabezado `WWW-Authenticate: Bearer`.

### Implementación de US3

- [X] T036 [US3] Agregar a `…/backend/config/JwtConfig.java` el bean `JwtDecoder` de acceso: `NimbusJwtDecoder.withSecretKey(secretKey).macAlgorithm(MacAlgorithm.HS256)` con un `DelegatingOAuth2TokenValidator` formado por `JwtTimestampValidator(Duration.ZERO)` (no usar `JwtValidators.createDefault()`, que tolera 60 s) y un validador de `token_type == access` que devuelva un error de `OAuth2Error` si no coincide. Reutilizar la lógica de validación por tipo en un método privado para el decodificador de renovación (US4).
- [X] T037 [P] [US3] Crear `…/backend/config/ProblemDetailAuthenticationEntryPoint.java`: `AuthenticationEntryPoint` que responde 401 con `Content-Type: application/problem+json`, un `ProblemDetail` con `detail` "Se requiere un token de acceso válido." (en español, sin detalles internos) y el encabezado `WWW-Authenticate: Bearer`.
- [X] T038 [US3] Modificar `…/backend/config/SecurityConfig.java` para habilitar `oauth2ResourceServer(o -> o.jwt(j -> j.decoder(accessTokenDecoder)).authenticationEntryPoint(entryPoint))` y `exceptionHandling` con el mismo entry point, de modo que cualquier recurso sin token válido responda con el `ProblemDetail` de T037. El usuario autenticado se obtiene del `Jwt` (`sub`), nunca del cuerpo ni de la ruta (depende de T036, T037).

**Checkpoint**: T034 y T035 pasan; SC-003 verificado.

---

## Phase 6: User Story 4 - Renovar la sesión (Prioridad: P2)

**Goal**: con un token de renovación vigente obtener un nuevo token de acceso de 1 hora sin credenciales; el token de renovación nunca extiende su vigencia.

**Independent Test**: `POST /api/v1/auth/refresh` con el token de renovación devuelve un token de acceso nuevo que sirve en un recurso protegido; con uno vencido, alterado o de tipo `access` devuelve 401.

### Pruebas de US4 (escribir primero; deben fallar)

- [X] T039 [P] [US4] Agregar a `…/test/…/auth/service/TokenServiceTest.java` las pruebas de `parseRefreshToken`: token de renovación vigente devuelve el id de usuario del `sub`; token de acceso, token vencido (exacto al `exp`), token alterado y token firmado con otra clave lanzan `InvalidTokenException`; un `sub` que no sea un número lanza `InvalidTokenException`. (Mismo archivo que T022.)
- [X] T040 [P] [US4] Agregar a `…/test/…/auth/service/AuthServiceTest.java` las pruebas de `refresh`: devuelve un `RefreshResponse` con token de acceso nuevo, `tokenType` `Bearer` y `accessTokenExpiresIn` 3600, sin ningún token de renovación; lanza `InvalidTokenException` si `TokenService` rechaza el token o si `UserService.findById` no encuentra al usuario. (Mismo archivo que T023.)
- [X] T041 [P] [US4] Agregar a `…/test/…/user/service/UserServiceTest.java` la prueba de `findById` (devuelve `Optional` vacío si no existe). (Mismo archivo que T012.)
- [X] T042 [P] [US4] Agregar a `…/test/…/auth/controller/AuthControllerTest.java` las pruebas de `POST /api/v1/auth/refresh`: 200 con `accessToken`, `tokenType` y `accessTokenExpiresIn` y sin `refreshToken`; 400 con `refreshToken` vacío ("El token de renovación es obligatorio"); 401 con `detail` "La sesión no es válida o venció. Inicia sesión de nuevo." cuando el servicio lanza `InvalidTokenException`. (Mismo archivo que T014.)
- [ ] T043 [P] [US4] Agregar a `…/test/…/auth/AuthFlowIntegrationTest.java` el recorrido completo contra PostgreSQL local: registro → inicio de sesión → renovación → el nuevo token de acceso pasa la autenticación (404 en la ruta inexistente); el token de acceso presentado en `/auth/refresh` da 401; un token de renovación emitido hace más de 7 días (reloj en el pasado) da 401; el `exp` del token de renovación del login no cambia tras renovar varias veces (la respuesta de `/auth/refresh` no trae `refreshToken`); la respuesta de registro, login y renovación nunca contiene `password` ni `passwordHash`; en la base, `users.password_hash` empieza con `$2` (BCrypt) y no contiene la clave en claro. (Mismo archivo que T035.)

### Implementación de US4

- [X] T044 [P] [US4] Crear `…/backend/auth/dto/RefreshRequest.java`: `record(String refreshToken)` con `@NotBlank(message = "El token de renovación es obligatorio")`.
- [X] T045 [P] [US4] Crear `…/backend/auth/dto/RefreshResponse.java`: `record(String accessToken, String tokenType, long accessTokenExpiresIn)`.
- [X] T046 [US4] Agregar a `…/backend/config/JwtConfig.java` el componente `RefreshTokenDecoder` (clase propia con un método `decode(String token)`, no un bean `JwtDecoder`, para no competir con el de acceso): mismo `NimbusJwtDecoder` HS256 con `JwtTimestampValidator(Duration.ZERO)` y validador de `token_type == refresh` (reutiliza la lógica de T036); lanza la excepción de Spring Security `JwtException` si no es válido.
- [X] T047 [US4] Agregar a `…/backend/auth/service/TokenService.java` el método `parseRefreshToken(String token)`: decodifica con `RefreshTokenDecoder`, convierte el `sub` a `Long` y traduce cualquier `JwtException` o `NumberFormatException` a `InvalidTokenException` (depende de T046).
- [X] T048 [US4] Agregar `findById(Long id)` a `…/backend/user/service/UserService.java` (`@Transactional(readOnly = true)`, devuelve `Optional<User>`; Javadoc en español).
- [X] T049 [US4] Agregar `refresh(RefreshRequest request)` a `…/backend/auth/service/AuthService.java`: `TokenService.parseRefreshToken` → `UserService.findById` (si no existe, `InvalidTokenException`) → emite **solo** un token de acceso nuevo; no emite un nuevo token de renovación (FR-015) (depende de T044, T045, T047, T048).
- [X] T050 [US4] Agregar `POST /refresh` a `…/backend/auth/controller/AuthController.java`: `@Valid @RequestBody RefreshRequest`, responde `200` con `RefreshResponse` (depende de T049). Debe coincidir con `refreshToken` en `contracts/openapi.yaml`.

**Checkpoint**: T039–T043 pasan; la sesión se renueva sin extender el token de renovación.

---

## Phase 7: User Story 5 - Configurar el backend por entorno (Prioridad: P2)

**Goal**: el backend toma base de datos, puerto y secreto del archivo `backend-mi-bolsillo/.env` (o del entorno), sin secretos en el repositorio, y no arranca si falta un valor obligatorio.

**Independent Test**: cambiando solo `.env` (otra base de datos y otro puerto) la API arranca con esos valores; quitando `DB_NAME` el arranque falla nombrando la variable.

- [X] T051 [P] [US5] Crear `…/test/…/config/JwtPropertiesTest.java` (Bean Validation con un `Validator` directo, sin Spring): `JwtProperties` con secreto en blanco, de 31 caracteres o con TTL nulo produce violaciones; con 32 caracteres y TTL `PT1H`/`P7D` no produce ninguna.
- [ ] T052 [US5] Verificar a mano (quickstart §1) y anotar el resultado en el PR: (a) con otro `DB_NAME` y otro `SERVER_PORT` en `.env`, `.\mvnw spring-boot:run` usa esa base y ese puerto sin tocar archivos versionados; (b) sin `DB_NAME` (y luego sin `JWT_SECRET`, `DB_USERNAME`, `DB_PASSWORD`, `SERVER_PORT`) el arranque falla con un error que nombra la variable; (c) un `JWT_SECRET` de menos de 32 caracteres falla con el mensaje de `JwtProperties`; (d) `git status` no muestra `.env` y sí `.env.example` versionado.
- [X] T053 [US5] Actualizar `backend-mi-bolsillo/CLAUDE.md`: reemplazar `${DB_URL}` por `DB_NAME`, `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `SERVER_PORT` y `JWT_SECRET` leídas de `backend-mi-bolsillo/.env` mediante `spring.config.import` (con `.env.example` como plantilla); en "Stack" agregar las nuevas dependencias (validation, oauth2-resource-server) y PostgreSQL 18; reemplazar el párrafo "Estado actual" (ya hay datasource); en "Pruebas" cambiar "PostgreSQL real (Testcontainers, requiere Docker)" por "PostgreSQL 18 local, base `mi_bolsillo_test` con el perfil `test`, sin contenedores"; documentar `TEST_DB_NAME` y la ubicación de `common/exception/`.

**Checkpoint**: configuración 100 % por `.env`; `CLAUDE.md` coincide con el código.

---

## Phase 8: Polish y verificación final

**Propósito**: comprobaciones transversales antes de dar la funcionalidad por terminada.

- [X] T054 [P] Revisar que todo el código nuevo cumple las convenciones: comentarios y Javadoc en español, identificadores en inglés, tabulaciones, inyección por constructor, tablas/columnas con `@Table`/`@Column` explícitos y ningún controlador devuelve entidades.
- [X] T055 [P] Buscar en `backend-mi-bolsillo/src/` que ninguna clase registre (log) claves, hashes ni tokens y que ningún DTO de salida incluya `password` ni `passwordHash` (SC-005).
- [X] T056 Contrastar `contracts/openapi.yaml` con los endpoints, los DTO y las pruebas (rutas, campos, códigos 200/201/400/401/409, `application/problem+json`); si el comportamiento difiere, corregir primero el contrato y luego el código (constitución, principio II).
- [X] T057 Ejecutar `.\mvnw test-compile` y `.\mvnw test` completos desde `backend-mi-bolsillo/` con PostgreSQL 18 local en ejecución y confirmar que todo pasa.
- [ ] T058 Recorrer `specs/001-user-auth/quickstart.md` de punta a punta (API levantada con `.\mvnw spring-boot:run`) y confirmar cada resultado esperado, incluido `password_hash` con prefijo `$2` en `users`.

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Setup (Phase 1)**: sin dependencias. T003 (manual) debe estar hecho antes de cualquier prueba con base de datos (T011, T013, T035, T043).
- **Foundational (Phase 2)**: depende de Setup; bloquea todas las historias.
- **US1 (Phase 3)**: depende de Foundational. Es el MVP.
- **US2 (Phase 4)**: depende de Foundational y usa `UserService`/`AuthService`/`AuthController` creados en US1 (agrega métodos a esos archivos).
- **US3 (Phase 5)**: depende de US2 (necesita `TokenService` y `JwtConfig`).
- **US4 (Phase 6)**: depende de US2 y US3 (reutiliza la lógica de validadores de `JwtConfig` y el flujo de login).
- **US5 (Phase 7)**: solo depende de Foundational; `T051` puede hacerse en paralelo con cualquier historia, pero `T053` conviene al final para documentar lo realmente implementado.
- **Polish (Phase 8)**: depende de todas las historias.

### Orden dentro de cada historia

- Pruebas primero (deben fallar), luego modelos → repositorio → servicios → controlador.
- Las tareas que modifican el mismo archivo (`AuthService`, `AuthController`, `UserService`, `JwtConfig`, `TokenService`, `AuthControllerTest`, `UserServiceTest`, `TokenServiceTest`, `AuthServiceTest`, `AuthFlowIntegrationTest`) van en orden de número de tarea y no se paralelizan entre sí.

### Oportunidades de paralelismo

- Setup: T002 en paralelo con T001.
- Foundational: T005, T006 y T007 en paralelo (archivos distintos); T008 y T009 después.
- US1: T012, T013 y T014 (pruebas) en paralelo; T015, T017 y T019 en paralelo.
- US2: T022, T023 y T025 en paralelo; T026, T030 y T031 en paralelo.
- US3: T034 y T035 en paralelo; T037 en paralelo con T036.
- US4: T039–T043 en paralelo entre sí (cada una en una clase de prueba distinta; se escriben por separado de las de historias previas); T044 y T045 en paralelo.
- US5: T051 en paralelo con cualquier tarea de otra historia.

### Ejemplo de paralelismo (US1)

```text
# Pruebas de US1 juntas:
T012 UserServiceTest
T013 UserRepositoryTest
T014 AuthControllerTest (registro)

# Piezas independientes de US1 juntas:
T015 User.java
T017 UserResponse.java
T019 RegisterRequest.java
```

---

## Estrategia de implementación

### MVP primero (solo US1)

1. Setup → Foundational.
2. US1 (registro).
3. **Detener y validar**: registro con 201 y 409 funcionando, `password_hash` en BCrypt.

### Entrega incremental

1. Setup + Foundational → base lista.
2. US1 → registro (MVP).
3. US2 → inicio de sesión con tokens.
4. US3 → protección de recursos (la garantía de seguridad de la constitución).
5. US4 → renovación de sesión.
6. US5 → verificación de configuración y actualización de `CLAUDE.md`.
7. Polish → verificación final y quickstart.

### Notas

- Un commit por tarea o grupo lógico, con Conventional Commits en español (p. ej. `feat(auth): agregar registro de usuarios`).
- No agregar endpoints ni capas que la spec no pide (sin `/me`, sin cierre de sesión, sin revocación).
- Si el plan cambia (p. ej. se vuelve a usar Testcontainers), actualizar primero `plan.md` y `research.md`.

## Notas de implementación (desviaciones respecto a lo planificado)

- **T001 / T053**: el starter se declaró como `spring-boot-starter-security-oauth2-resource-server` (nombre propio de Boot 4); plan, research y CLAUDE.md se actualizaron.
- **T010**: `@ConfigurationPropertiesScan` no se activa en las pruebas `@WebMvcTest`, así que `JwtProperties` se registra con `@EnableConfigurationProperties` en `JwtConfig` (la clase de aplicación no cambió).
- **T019**: la regla "≤ 72 bytes" se implementó con una restricción propia `@MaxUtf8Bytes` (`common/validation/`) sobre el campo `password` en lugar de `@AssertTrue`, para que el error se reporte en el campo `password`. `@Size` del registro solo exige el mínimo de 8; el máximo de 72 caracteres lo cubre la regla de bytes.
- **T014/T025/T042**: `AuthControllerTest` importa también `JwtConfig` y `ProblemDetailAuthenticationEntryPoint` (hallazgo A1 del análisis).
- **T056**: se ajustó `contracts/openapi.yaml` (hallazgo A4): `errors` es opcional porque un JSON ilegible responde 400 sin esa lista.
- **Pendiente de la base de datos local** (requieren `.env` con credenciales y las bases `mi_bolsillo` y `mi_bolsillo_test`): T003, T011, T013, T035, T043, T052, T057, T058.

---

## Phase 9: Convergence

**Propósito**: trabajo restante detectado por `/speckit-converge` al comparar el código con la spec, el plan y las tareas.

- [ ] T059 Agregar una prueba de integración en `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/auth/AuthFlowIntegrationTest.java` con un `@RestController` solo de pruebas (p. ej. `GET /api/v1/test/whoami`, en `src/test/java/com/mibolsillo/backend/support/`) que devuelva el `sub` del `@AuthenticationPrincipal Jwt`: con un token de acceso del usuario 42 responde `42`, aunque la solicitud traiga otro id en la ruta o el cuerpo, y sin token responde 401, per US3/AC4 y FR-012 (partial)
- [X] T060 [P] Traducir al español el `detail` de los errores que hoy genera la clase base en `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/common/GlobalExceptionHandler.java` (404 ruta inexistente, 405 método no permitido, 415 tipo de contenido no soportado) sin exponer detalles internos, y cubrirlo con pruebas en `…/test/…/auth/controller/AuthControllerTest.java`, per FR-016 y `CLAUDE.md` sección Errores (partial)
- [ ] T061 [P] Agregar Javadoc en español a `accessTokenTtl()` y `refreshTokenTtl()` en `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/auth/service/TokenService.java`, per `CLAUDE.md` sección Estilo de código (partial)
- [ ] T062 Agregar a `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/auth/AuthFlowIntegrationTest.java` una prueba con dos hilos que registren a la vez el mismo email contra `mi_bolsillo_test` y compruebe que se crea una sola cuenta (una respuesta 201 y la otra 409), per Edge Cases "dos registros simultáneos" y FR-004 (missing)
- [ ] T063 [P] Sincronizar `specs/001-user-auth/plan.md` (árbol "Source Code") con el código real: `common/validation/MaxUtf8Bytes.java` y `MaxUtf8BytesValidator.java`, `config/RefreshTokenDecoder.java` como archivo propio y `@EnableConfigurationProperties(JwtProperties.class)` en `JwtConfig`, per plan: Project Structure (partial)
