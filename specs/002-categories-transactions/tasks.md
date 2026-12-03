---

description: "Lista de tareas de 002-categories-transactions: categorías, ingresos y gastos"
---

# Tasks: Categorías, ingresos y gastos

**Input**: documentos de diseño en `/specs/002-categories-transactions/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [quickstart.md](quickstart.md) y el contrato canónico [`contracts/openapi.yaml`](../../contracts/openapi.yaml) (versión 1.1.0, ya escrito; el orden de la constitución es contrato → backend, así que no se cambia el código sin que el contrato lo diga).

**Pruebas**: incluidas. La constitución (principio V) las exige. En cada fase se escriben primero y deben fallar (o no compilar) antes de implementar.

**Entorno**: todo local, **sin contenedores ni Testcontainers**, contra PostgreSQL 18. Por decisión del 2026-12-03, la base `mi_bolsillo` sirve para desarrollo y para pruebas: las pruebas `@DataJpaTest` y `@SpringBootTest` (perfil `test`) usan en ella el **esquema `pruebas`** y **dependen de T001**. Cada ejecución crea y borra las tablas de ese esquema; las de desarrollo (`public`) no se tocan. Esto sustituye a la base `mi_bolsillo_test` que citan el plan, la investigación y `quickstart.md`. Las pruebas de `service`, `controller`, `config` y `shared` no usan base de datos.

**Skill obligatoria**: `/speckit-implement` MUST invocar la skill `java-springboot` antes de crear o modificar cualquier archivo `.java` (`backend-mi-bolsillo/CLAUDE.md`).

## Formato: `[ID] [P?] [Story] Descripción`

- **[P]**: se puede ejecutar en paralelo (archivos distintos, sin dependencias pendientes).
- **[Story]**: historia de la spec (US1 a US6).

## Rutas y convenciones (aplican a todas las tareas)

- `…/backend/` = `backend-mi-bolsillo/src/main/java/com/mibolsillo/backend/`.
- `…/test/` = `backend-mi-bolsillo/src/test/java/com/mibolsillo/backend/`.
- El resto de rutas son relativas a la raíz del monorepo. Comandos desde `backend-mi-bolsillo/` con `.\mvnw` (JDK 25: `$env:JAVA_HOME = "$env:USERPROFILE\.jdks\temurin-25.0.5.1"`).
- Código en inglés; comentarios, Javadoc y mensajes al usuario en español; Javadoc en los métodos públicos de `service`. Indentación con **tabulaciones**. Inyección por constructor con campos `private final`.
- Controladores sin lógica de negocio; solo DTOs (`record`). Consultas solo en `persistence/`. Los `service` construyen los DTO dentro de la transacción (`open-in-view=false`); entre módulos pueden devolver entidades.
- `@Transactional` al escribir y `@Transactional(readOnly = true)` al leer.
- El id del usuario sale del token (`CurrentUser.id(jwt)`) y viaja como argumento hasta el repositorio. Nunca se busca solo por `id` (FR-018, FR-019).
- Boot 4: `@WebMvcTest` está en `org.springframework.boot.webmvc.test.autoconfigure`; se usa `@MockitoBean`. Las pruebas de controlador importan `SecurityConfig`, `JwtConfig`, `ProblemDetailAuthenticationEntryPoint` y `GlobalExceptionHandler`, y se autentican con `jwt().jwt(j -> j.subject("1"))`.
- Jackson 3: paquetes `tools.jackson.*` (las anotaciones siguen en `com.fasterxml.jackson.annotation`).

---

## Phase 1: Setup (entorno)

**Propósito**: dejar la base de pruebas lista y comprobar que lo existente pasa.

- [X] T001 Preparar la máquina (paso local, no versionado): en la base `mi_bolsillo` del servidor PostgreSQL 18 ejecutar `CREATE SCHEMA IF NOT EXISTS pruebas;` y definir en `backend-mi-bolsillo/.env` `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`. **No quitar `currentSchema`**: sin él, `create-drop` borraría las tablas de desarrollo.
- [X] T002 Ejecutar `.\mvnw test` en `backend-mi-bolsillo/` antes de escribir código y confirmar que las pruebas existentes pasan; si pasan, revisar T003, T011 y T057 en `specs/001-user-auth/tasks.md` y marcar como `[X]` solo las que cumplan **todo** lo que piden (una suite en verde no basta para T003 ni T011; en T003, la base aparte `mi_bolsillo_test` se sustituye por el esquema `pruebas` y debe anotarse así) (depende de T001). Si las pruebas fallan, detenerse e informar.

---

## Phase 2: Foundational (bloquea todas las historias)

**Propósito**: configuración, errores, piezas de `shared`, entidades de categoría y las comprobaciones de dueño que usan los demás módulos.

### Configuración

- [X] T003 [P] Crear `…/test/config/TimePropertiesTest.java` (con `ApplicationContextRunner`, como `JwtPropertiesTest`): `app.time-zone=America/Bogota` enlaza un `ZoneId`; un valor como `Zona/Inexistente` y la propiedad ausente impiden arrancar, per FR-015.
- [X] T004 Crear `…/backend/config/TimeProperties.java` (`record` `@Validated @ConfigurationProperties("app")` con `@NotNull(message = "La zona horaria de la aplicación es obligatoria") ZoneId timeZone`) y `…/backend/config/TimeConfig.java` (`@EnableConfigurationProperties(TimeProperties.class)`). No crear otro bean `Clock` ni cambiar el `Clock` UTC de `JwtConfig` (research R8).
- [X] T005 Agregar en `backend-mi-bolsillo/src/main/resources/application.properties`, con comentarios en español: `app.time-zone=${APP_TIME_ZONE:America/Bogota}`, `spring.jackson.deserialization.use-big-decimal-for-floats=true` y `spring.jackson.deserialization.accept-float-as-int=false` (research R6 y R8).
- [X] T006 [P] Agregar en `backend-mi-bolsillo/.env.example` la variable comentada `# APP_TIME_ZONE=America/Bogota` con una línea que explique que decide el "mes actual". Ajustar además los comentarios sobre la base de pruebas en ese archivo, en `backend-mi-bolsillo/src/test/resources/application-test.properties` y en los requisitos de `specs/002-categories-transactions/quickstart.md`: las pruebas pueden usar una base aparte o la de desarrollo en un esquema aparte (`TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`), nunca el esquema de desarrollo.

### Errores

- [X] T007 [P] Crear en `…/backend/common/exception/`: `ResourceNotFoundException(String message)`; `DuplicateNameException(String message)`; `BusinessRuleException(String field, String message)`; e `InvalidFieldsException` con una lista de `record FieldMessage(String field, String message)` y un método estático `from(tools.jackson.databind.DatabindException)` que toma el nombre del campo de `getPath()` y usa "La fecha y hora debe tener el formato AAAA-MM-DDTHH:MM:SS, sin zona horaria." si el tipo esperado es `LocalDateTime`, y "Valor no válido" en otro caso. Todas extienden `RuntimeException`.
- [X] T008 Crear `…/test/common/GlobalExceptionHandlerTest.java` (`@WebMvcTest` con un `@RestController` solo de pruebas): `ResourceNotFoundException` → 404; `DuplicateNameException` → 409; `BusinessRuleException` → 422 con `errors[0].field`; `InvalidFieldsException` → 400 con `errors`; id de ruta no numérico → 400; `@Min` en un parámetro → 400 con `errors`; campo ilegible en el cuerpo → 400 que nombra el campo; JSON mal formado → 400 sin `errors`; ruta inexistente → 404; método no permitido → 405; tipo de contenido no soportado → 415. En todos, `detail` y `errors[].message` en español. Añadir en `…/test/auth/controller/AuthControllerTest.java` los casos 404, 405 y 415 que pide T060 de `specs/001-user-auth/tasks.md` (depende de T007).
- [X] T009 Ampliar `…/backend/common/GlobalExceptionHandler.java`: manejadores para las cuatro excepciones de T007 (404, 409, `HttpStatus.UNPROCESSABLE_CONTENT` con `errors`, 400 con `errors`) y sobrescribir en español `handleHandlerMethodValidationException` (campo = nombre del parámetro), `handleTypeMismatch` ("Valor no válido"), `handleHttpMessageNotReadable` (si la causa es `DatabindException` con ruta, usar `InvalidFieldsException.from`; si no, mantener "El cuerpo de la solicitud no es válido."), `handleNoResourceFoundException` ("La ruta solicitada no existe."), `handleHttpRequestMethodNotSupported` ("Método no permitido.") y `handleHttpMediaTypeNotSupported` ("Tipo de contenido no soportado."). Marcar T060 como `[X]` en `specs/001-user-auth/tasks.md`, per FR-031 y research R11 (depende de T008).

### Piezas de `shared`

- [X] T010 [P] Crear `…/test/shared/dto/StrictLocalDateTimeDeserializerTest.java`: acepta `2026-12-02T10:30`, `2026-12-02T10:30:00` y `2026-12-02T23:59:59.999999999`; rechaza `2026-12-02T10:30:00Z`, `2026-12-02T10:30:00+02:00`, el arreglo `[2026,12,2,10,30]`, `""`, `+12026-01-01T00:00:00`, `0000-01-01T00:00`, `2026-02-30T10:00`, `2026-12-02` y el número `123`; `null` queda `null`, per FR-014 y research R6.
- [X] T011 Crear `…/backend/shared/dto/StrictLocalDateTimeDeserializer.java` (extiende `tools.jackson.databind.ValueDeserializer<LocalDateTime>`): solo texto que cumpla `^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?$`, analizado con `ISO_LOCAL_DATE_TIME`; cualquier otra cosa con `context.handleUnexpectedToken` (depende de T010).
- [X] T012 [P] Crear `…/test/shared/service/MergePatcherTest.java` con un `record` de prueba: campo ausente no cambia; `null` quita un opcional; `null` en un `@NotNull` → `InvalidFieldsException`; campo desconocido → "Este campo no se puede modificar."; fecha con `Z` o número ilegible dentro del parche → `InvalidFieldsException` que nombra el campo (nunca una `DatabindException` sin convertir, que daría 500); violación de Bean Validation → `InvalidFieldsException`; el constructor compacto del `record` normaliza también el resultado, per research R5 y "Trampas conocidas" (depende de T007 y T011).
- [X] T013 Crear `…/backend/shared/service/MergePatcher.java` (`@Component` que recibe el `JsonMapper` autoconfigurado y el `jakarta.validation.Validator`; no construye otro mapper) con `<T> T apply(T current, ObjectNode patch, Class<T> type)`: rechaza propiedades que no sean componentes del `record`; convierte `current` a árbol, aplica el parche, lo vuelve a `type` convirtiendo `DatabindException` con `InvalidFieldsException.from`, y valida el resultado (depende de T012).
- [X] T014 [P] Crear `…/backend/shared/controller/CurrentUser.java` (clase `final` con `static Long id(Jwt jwt)` que devuelve `Long.valueOf(jwt.getSubject())`).
- [X] T015 [P] Crear `…/backend/shared/dto/NamedReference.java` (`record NamedReference(Long id, String name)`).
- [X] T016 [P] Agregar en `…/test/user/service/UserServiceTest.java` los casos de `getAuthenticatedUser`: devuelve el usuario; si no existe lanza `InvalidTokenException`.
- [X] T017 Agregar en `…/backend/user/service/UserService.java` el método `@Transactional(readOnly = true) User getAuthenticatedUser(Long userId)`, que lanza `InvalidTokenException` si la cuenta no existe (depende de T016).

### Modelo de categorías (lo usan US1, US2, US3, US5 y US6)

- [X] T018 [P] Crear `…/backend/category/model/CategoryType.java` (`enum` con `INCOME` y `EXPENSE`).
- [X] T019 Crear `…/backend/category/model/Category.java`: `@Table(name = "categories")` con única `uk_categories_user_type_name (user_id, type, name_key)`; `id` `IDENTITY`; `user` `@ManyToOne(fetch = LAZY, optional = false)` `user_id` no nulo y no actualizable; `name` VARCHAR(80) no nulo; `nameKey` columna `name_key` VARCHAR(160) no nulo; `type` `@Enumerated(STRING)` no nulo, no actualizable; `icon` VARCHAR(255) no nulo; `budgetLimit` columna `budget_limit` `precision = 12, scale = 2`, nulo permitido, normalizado a escala 2. Constructor `protected` para JPA, constructor `(user, name, type, icon, budgetLimit)`, método `update(name, icon, budgetLimit)` (el tipo no cambia) y `static String keyOf(String name)` = `name.toLowerCase(Locale.ROOT)` (depende de T018).
- [X] T020 Crear `…/backend/category/model/Subcategory.java`: `@Table(name = "subcategories")` con única `uk_subcategories_category_name (category_id, name_key)`; `category` `@ManyToOne(fetch = LAZY, optional = false)` `category_id` no nulo y no actualizable; `name` VARCHAR(80) no nulo; `name_key` VARCHAR(160) no nulo; `icon` VARCHAR(255) nulo permitido; sin `user_id`. Constructor `(category, name, icon)` y `update(name, icon)` (depende de T019).
- [X] T021 Crear `…/test/category/persistence/CategoryRepositoryTest.java` y `…/test/category/persistence/SubcategoryRepositoryTest.java` (`@DataJpaTest`, `@AutoConfigureTestDatabase(replace = NONE)`, `@ActiveProfiles("test")`): búsqueda por id y dueño (otro usuario no encuentra nada; en subcategorías el dueño se comprueba a través de la categoría); las dos restricciones únicas; el mismo nombre se admite con otro tipo o en otra categoría; "Educación" y "Educacion" conviven; un `icon` de 255 caracteres se guarda; orden por `name_key`; `exists…AndIdNot` ignora la propia fila; ninguna consulta `exists…` ni de lista encuentra datos de otro usuario (depende de T001 y T020).
- [X] T022 [P] Crear `…/backend/category/persistence/CategoryRepository.java`: `findByIdAndUserId`, `findByUserIdOrderByNameKeyAscIdAsc`, `findByUserIdAndTypeOrderByNameKeyAscIdAsc`, `existsByUserIdAndTypeAndNameKey` y `existsByUserIdAndTypeAndNameKeyAndIdNot` (depende de T019).
- [X] T023 [P] Crear `…/backend/category/persistence/SubcategoryRepository.java`: `findByIdAndCategoryIdAndCategoryUserId`, `findByCategoryIdAndCategoryUserIdOrderByNameKeyAscIdAsc`, `existsByCategoryIdAndCategoryUserIdAndNameKey` y `existsByCategoryIdAndCategoryUserIdAndNameKeyAndIdNot`. Todas filtran por el usuario a través de la categoría, per constitución IV (depende de T020).
- [X] T024 Crear `…/test/category/service/CategoryServiceTest.java` con los casos de las comprobaciones: `getOwned` de una categoría inexistente o ajena → `ResourceNotFoundException` "La categoría no existe."; `resolveForTransaction` con categoría inexistente o ajena → `BusinessRuleException` en `categoryId` "La categoría no existe." (mismo mensaje); tipo que no coincide → en `categoryId` "La categoría no es de tipo gasto." o "La categoría no es de tipo ingreso."; subcategoría inexistente, ajena o de otra categoría → en `subcategoryId` "La subcategoría no existe en la categoría elegida."; sin subcategoría es válido, per FR-019, FR-020 y FR-021 (depende de T022 y T023).
- [X] T025 Crear `…/backend/category/service/Classification.java` (`record Classification(Category category, Subcategory subcategory)`, subcategoría opcional) y `…/backend/category/service/CategoryService.java` con `getOwned(userId, categoryId)` y `resolveForTransaction(userId, categoryId, subcategoryId, expectedType)`. `CategoryService` usa `SubcategoryRepository` directamente; `SubcategoryService` (US5) dependerá de `CategoryService` y nunca al revés, para no crear un ciclo (depende de T024).

### Limpieza de la base de pruebas

- [X] T026 Crear `…/test/support/persistence/DatabaseCleaner.java` (con `JdbcTemplate`): comprueba que `current_schema()` es `pruebas` o que `current_database()` termina en `_test` (si no, lanza `IllegalStateException`) y ejecuta `TRUNCATE TABLE users RESTART IDENTITY CASCADE`. Cambiar `…/test/auth/AuthFlowIntegrationTest.java` para limpiar con él antes y después de cada prueba en lugar de `userRepository.deleteAll()`, per research R16 (depende de T001).

**Checkpoint**: `.\mvnw test` en verde; las historias pueden empezar.

---

## Phase 3: User Story 1 - Organizar categorías (Priority: P1) 🎯 MVP

**Goal**: crear, listar, consultar, reemplazar y modificar categorías propias, con logo obligatorio y límite opcional en las de gasto.

**Independent Test**: con una sesión válida se crea una categoría de cada tipo, se listan y filtran, se modifica una, y otro usuario no puede verlas ni modificarlas.

### Tests for User Story 1

- [X] T027 [P] [US1] Ampliar `…/test/category/service/CategoryServiceTest.java`: crear guarda el nombre sin espacios extremos; nombre repetido → `DuplicateNameException` "Ya existe una categoría con ese nombre y tipo.", también si `saveAndFlush` lanza `DataIntegrityViolationException`; renombrar "comida" a "Comida" no es duplicado; renombrar con `replace` o `patch` al nombre de otra categoría propia del mismo tipo → `DuplicateNameException` y la categoría conserva su nombre; `budgetLimit` en categoría `INCOME` al crear, reemplazar o modificar → `BusinessRuleException` en `budgetLimit` "Solo las categorías de gasto admiten presupuesto."; listar filtra por tipo; categoría ajena → 404.
- [X] T028 [P] [US1] Crear `…/test/category/controller/CategoryControllerTest.java` (`@WebMvcTest(CategoryController.class)`): 201 con `Location`; 401 sin token; 400 con `errors` en español para nombre en blanco, nombre formado solo por U+2003, de 81 caracteres, `icon` ausente o de 256, `type` "FOO" y `"type": 1`, `budgetLimit` 0, `12.345` o con 11 dígitos enteros; `?type=FOO` → 400; 404 y 409 desde el servicio; un `PATCH` `application/merge-patch+json` con `budgetLimit` `9999999999.99` entrega al servicio un `ObjectNode` con ese `BigDecimal` exacto (prueba que la propiedad `spring.jackson.*` llega al mapper de Spring), per FR-002, FR-003 y research R6.
- [X] T029 [P] [US1] Crear `…/test/category/CategoryIntegrationTest.java` (`@SpringBootTest`, `@ActiveProfiles("test")`, `DatabaseCleaner`): escenarios 1 a 6 de US1 (del 5, aquí solo el cambio de nombre y logo; que los gastos e ingresos sigan asociados se comprueba en T038 y T048); `PUT` y `PATCH` que ponen el nombre de otra categoría propia del mismo tipo → 409 sin cambios, per FR-004; `PATCH` de `budgetLimit` `9999999999.99` se devuelve exacto; `PATCH` `{"budgetLimit": null}` y `PUT` sin `budgetLimit` quitan el límite; `PATCH` con `type` → 400; límite en categoría de ingreso → 422; otro usuario recibe 404 en `GET`, `PUT` y `PATCH` y no la ve al listar; dos hilos que arrancan juntos (`CyclicBarrier`) y crean el mismo nombre producen un 201 y un 409 (la clase no es `@Transactional`), per SC-002 (depende de T001 y T026).

### Implementation for User Story 1

- [X] T030 [P] [US1] Crear `…/backend/category/dto/CategoryCreateRequest.java` (`name`, `type` como `String`, `icon`, `budgetLimit` `BigDecimal`): constructor compacto que aplica `strip` a `name` e `icon`; `name` `@NotBlank` "El nombre es obligatorio" y `@Size(max = 80)` "El nombre no puede superar los 80 caracteres"; `type` `@NotNull` "El tipo es obligatorio" y `@Pattern(regexp = "INCOME|EXPENSE")` "El tipo debe ser INCOME o EXPENSE"; `icon` `@NotBlank` "El logo es obligatorio" y `@Size(max = 255)` "El logo no puede superar los 255 caracteres"; `budgetLimit` opcional, `@Positive` "El presupuesto debe ser mayor que cero" y `@Digits(integer = 10, fraction = 2)` "El presupuesto admite hasta 10 dígitos enteros y 2 decimales".
- [X] T031 [P] [US1] Crear `…/backend/category/dto/CategoryUpdateRequest.java` (`name`, `icon`, `budgetLimit`) con las mismas reglas y normalización que T030 y `static from(Category)`.
- [X] T032 [P] [US1] Crear `…/backend/category/dto/CategoryResponse.java` (`id`, `name`, `type`, `icon`, `budgetLimit`, este último presente aunque sea `null`) con `static from(Category)`.
- [X] T033 [US1] Ampliar `…/backend/category/service/CategoryService.java` con `list(userId, type)`, `get`, `create`, `replace` y `patch(userId, categoryId, ObjectNode)` (aplica `MergePatcher` sobre `CategoryUpdateRequest.from(...)` dentro de la transacción y reutiliza la lógica de `replace`): comprueba duplicados con `Category.keyOf` (al modificar, con `…AndIdNot`), captura `DataIntegrityViolationException` tras `saveAndFlush` → `DuplicateNameException`, y rechaza el límite en categorías de ingreso, per FR-001 a FR-006 y FR-026 (depende de T013, T017, T025, T030, T031 y T032).
- [X] T034 [US1] Crear `…/backend/category/controller/CategoryController.java` bajo `/api/v1/categories`: `GET` (parámetro `type` opcional con `@Pattern(regexp = "INCOME|EXPENSE")` "El tipo debe ser INCOME o EXPENSE"), `POST` (201 con `Location`), `GET /{categoryId}`, `PUT /{categoryId}` y `PATCH /{categoryId}` (`consumes` `application/merge-patch+json` y `application/json`, `@RequestBody ObjectNode`), según `contracts/openapi.yaml` (depende de T014 y T033).

**Checkpoint**: US1 funciona y se prueba sola.

---

## Phase 4: User Story 2 - Registrar y corregir gastos (Priority: P1) 🎯 MVP

**Goal**: registrar, consultar, reemplazar y modificar gastos en categorías de gasto propias.

**Independent Test**: con una categoría de gasto se registra un gasto, se consulta, se cambia su valor y categoría y los datos devueltos son los guardados.

### Tests for User Story 2

- [X] T035 [P] [US2] Crear `…/test/expense/service/ExpenseServiceTest.java`: crear usa `resolveForTransaction(..., EXPENSE)` y guarda a nombre del usuario; la fecha se trunca a segundos sin redondear; gasto ajeno → `ResourceNotFoundException` "El gasto no existe."; una modificación rechazada no altera el gasto; `patch` cambia solo lo enviado.
- [X] T036 [P] [US2] Crear `…/test/expense/controller/ExpenseControllerTest.java`: 201 con `Location` y `budget` presente con `null`; `transactionDate` se devuelve como `AAAA-MM-DDTHH:MM:SS`, también con segundos en cero (`2026-12-02T10:30:00`, nunca `2026-12-02T10:30`); 400 con `errors` en español para cada obligatorio ausente, `description` en blanco o de 151, `paymentMethod` de 51, `amount` 0, negativo, `12.345` o `"abc"`, `"categoryId": 1.5`, y `transactionDate` con `Z`, como arreglo, `""` o con año de 5 dígitos; 401 sin token; 404 y 422 desde el servicio, per FR-012, FR-013 y SC-007.
- [X] T037 [P] [US2] Crear `…/test/expense/persistence/ExpenseRepositoryTest.java` (`@DataJpaTest`, perfil `test`): `findByIdAndUserId` no devuelve gastos ajenos; `information_schema.columns` indica `datetime_precision = 0` en `expenses.transaction_date` y `numeric_precision = 12`, `numeric_scale = 2` en `amount`; en `pg_indexes` existen `idx_expenses_user_date` e `idx_expenses_category_date`; ambas consultas filtran por `current_schema()` para no leer las tablas de desarrollo (depende de T001).
- [X] T038 [P] [US2] Crear `…/test/expense/ExpenseIntegrationTest.java` (`@SpringBootTest`, `DatabaseCleaner`): escenarios 1 a 7 de US2; `2026-11-30T23:59:59.999` se guarda como `2026-11-30T23:59:59`; `GET`, `PUT` y `PATCH` sobre el gasto de otro usuario → 404 y el gasto no cambia; al cambiar el nombre o el logo de su categoría, el gasto conserva el mismo `category.id` y muestra el nombre nuevo (US1, escenario 5); categoría ajena en el cuerpo → 422 con el mismo mensaje que una inexistente; categoría de ingreso → 422; subcategoría ajena (creada con el repositorio) → 422; el valor `9999999999.99` se conserva exacto tras `PATCH`, per SC-002, SC-003 y SC-006 (depende de T001 y T026).

### Implementation for User Story 2

- [X] T039 [US2] Crear `…/backend/expense/model/Expense.java`: `@Table(name = "expenses")` con índices `idx_expenses_user_date (user_id, transaction_date, id)` e `idx_expenses_category_date (category_id, transaction_date)`; `user` (`user_id`, no nulo) y `category` (`category_id`, no nulo) y `subcategory` (`subcategory_id`, nulo permitido) como `@ManyToOne(fetch = LAZY)`; `description` VARCHAR(150) no nulo; `amount` `precision = 12, scale = 2` no nulo, normalizado a escala 2; `transactionDate` `@Column(name = "transaction_date", nullable = false, secondPrecision = 0)`; `paymentMethod` columna `payment_method` VARCHAR(50) no nulo. El constructor y `update(...)` truncan la fecha con `truncatedTo(ChronoUnit.SECONDS)` (depende de T020).
- [X] T040 [US2] Crear `…/backend/expense/persistence/ExpenseRepository.java` con `findByIdAndUserId` anotado `@EntityGraph(attributePaths = {"category", "subcategory"})` (depende de T039).
- [X] T041 [P] [US2] Crear `…/backend/expense/dto/ExpenseRequest.java` (`categoryId`, `subcategoryId`, `description`, `amount`, `paymentMethod`, `transactionDate`): constructor compacto con `strip` en textos; `categoryId` `@NotNull` "La categoría es obligatoria"; `description` `@NotBlank` "La descripción es obligatoria" y `@Size(max = 150)`; `amount` `@NotNull` "El valor es obligatorio", `@Positive` "El valor debe ser mayor que cero" y `@Digits(integer = 10, fraction = 2)` "El valor admite hasta 10 dígitos enteros y 2 decimales"; `paymentMethod` `@NotBlank` "El método de pago es obligatorio" y `@Size(max = 50)`; `transactionDate` `@NotNull` "La fecha y hora es obligatoria" con `@JsonDeserialize(using = StrictLocalDateTimeDeserializer.class)`; todos los `@Size` con mensaje en español; `static from(Expense)` (depende de T011 y T039).
- [X] T042 [P] [US2] Crear `…/backend/expense/dto/BudgetStatus.java` (`categoryId`, `month` `String`, `spent`, `limit`, `usedPercentage`, `exceeded`, `alert`) y `…/backend/expense/dto/ExpenseResponse.java` (`id`, `category` y `subcategory` como `NamedReference`, `description`, `amount`, `paymentMethod`, `transactionDate`, `budget`; `subcategory` y `budget` presentes aunque sean `null`) con `static from(Expense)` que deja `budget` en `null` (depende de T015 y T039).
- [X] T043 [US2] Crear `…/backend/expense/service/ExpenseService.java` con `create`, `get`, `replace` y `patch` (con `MergePatcher` sobre `ExpenseRequest.from(...)`): usa `UserService.getAuthenticatedUser` y `CategoryService.resolveForTransaction(..., CategoryType.EXPENSE)`, valida todo antes de tocar la entidad y lanza `ResourceNotFoundException` "El gasto no existe.", per FR-010 a FR-021 (depende de T013, T017, T025, T040, T041 y T042).
- [X] T044 [US2] Crear `…/backend/expense/controller/ExpenseController.java` bajo `/api/v1/expenses`: `POST` (201 con `Location`), `GET /{expenseId}`, `PUT /{expenseId}` y `PATCH /{expenseId}` según `contracts/openapi.yaml` (depende de T014 y T043).

**Checkpoint**: MVP completo: categorías y gastos.

---

## Phase 5: User Story 3 - Registrar y corregir ingresos (Priority: P1)

**Goal**: registrar, consultar, reemplazar y modificar ingresos en categorías de ingreso propias.

**Independent Test**: con una categoría de ingreso se registra un ingreso, se consulta y se modifica.

### Tests for User Story 3

- [X] T045 [P] [US3] Crear `…/test/income/service/IncomeServiceTest.java`: crear usa `resolveForTransaction(..., INCOME)`; fecha truncada a segundos; ingreso ajeno → `ResourceNotFoundException` "El ingreso no existe."; modificación rechazada no altera el ingreso.
- [X] T046 [P] [US3] Crear `…/test/income/controller/IncomeControllerTest.java`: 201 con `Location`; 400 con `errors` en español para obligatorios ausentes, `description` de 151, `receiptMethod` en blanco o de 51, `amount` 0 o `12.345`, `"categoryId": 1.5` y `transactionDate` con `Z`; 401 sin token.
- [X] T047 [P] [US3] Crear `…/test/income/persistence/IncomeRepositoryTest.java` (`@DataJpaTest`, perfil `test`): `findByIdAndUserId` no devuelve ingresos ajenos; `datetime_precision = 0` en `incomes.transaction_date`; existe `idx_incomes_user_date`; las consultas filtran por `current_schema()` (depende de T001).
- [X] T048 [P] [US3] Crear `…/test/income/IncomeIntegrationTest.java` (`@SpringBootTest`, `DatabaseCleaner`): escenarios 1 a 5 de US3; `GET`, `PUT` y `PATCH` sobre el ingreso de otro usuario → 404 y el ingreso no cambia; categoría ajena en el cuerpo → 422 con el mismo mensaje que una inexistente; categoría de gasto → 422; al cambiar el nombre o el logo de su categoría, el ingreso conserva el mismo `category.id` y muestra el nombre nuevo (US1, escenario 5), per SC-002 y SC-003 (depende de T001 y T026).

### Implementation for User Story 3

- [X] T049 [US3] Crear `…/backend/income/model/Income.java`: `@Table(name = "incomes")` con índice `idx_incomes_user_date (user_id, transaction_date, id)`; `user`, `category` (no nulos) y `subcategory` (nulo permitido) `@ManyToOne(fetch = LAZY)`; `description` VARCHAR(150) no nulo; `amount` `precision = 12, scale = 2` no nulo, a escala 2; `transactionDate` `@Column(name = "transaction_date", nullable = false, secondPrecision = 0)` truncada a segundos; `receiptMethod` columna `receipt_method` VARCHAR(50) no nulo (depende de T020).
- [X] T050 [US3] Crear `…/backend/income/persistence/IncomeRepository.java` con `findByIdAndUserId` y `@EntityGraph(attributePaths = {"category", "subcategory"})` (depende de T049).
- [X] T051 [P] [US3] Crear `…/backend/income/dto/IncomeRequest.java` (`categoryId`, `subcategoryId`, `description`, `amount`, `receiptMethod`, `transactionDate`) con las reglas y mensajes de T041, cambiando el método por `receiptMethod` `@NotBlank` "El método de recepción es obligatorio" y `@Size(max = 50)`, y `static from(Income)` (depende de T011 y T049).
- [X] T052 [P] [US3] Crear `…/backend/income/dto/IncomeResponse.java` (`id`, `category` y `subcategory` como `NamedReference`, `description`, `amount`, `receiptMethod`, `transactionDate`) con `static from(Income)` (depende de T015 y T049).
- [X] T053 [US3] Crear `…/backend/income/service/IncomeService.java` con `create`, `get`, `replace` y `patch`, usando `UserService.getAuthenticatedUser`, `CategoryService.resolveForTransaction(..., CategoryType.INCOME)` y `MergePatcher`, per FR-011 a FR-021 (depende de T013, T017, T025, T050, T051 y T052).
- [X] T054 [US3] Crear `…/backend/income/controller/IncomeController.java` bajo `/api/v1/incomes`: `POST` (201 con `Location`), `GET /{incomeId}`, `PUT /{incomeId}` y `PATCH /{incomeId}` según `contracts/openapi.yaml` (depende de T014 y T053).

**Checkpoint**: gastos e ingresos funcionan.

---

## Phase 6: User Story 4 - Ver el historial de un mes (Priority: P2)

**Goal**: historiales paginados de ingresos y de gastos de un mes, del más reciente al más antiguo; por defecto el mes actual.

**Independent Test**: con movimientos en dos meses se pide el historial sin mes y con el mes anterior, recorriendo todas las páginas.

### Tests for User Story 4

- [X] T055 [P] [US4] Crear `…/test/shared/service/MonthRangeTest.java` y `…/test/shared/service/CurrentMonthTest.java`: el rango va del día 1 00:00 inclusive al día 1 del mes siguiente exclusivo (incluido diciembre → enero); con `Clock.fixed("2026-12-01T03:00:00Z")` el mes actual es `2026-11` en `America/Bogota` y `2026-12` en `UTC`; un mes indicado tiene prioridad, per FR-015 y FR-023.
- [X] T056 [P] [US4] Crear `…/test/shared/service/PageRequestsTest.java` (orden `transactionDate` descendente y luego `id` descendente) y `…/test/shared/dto/PageResponseTest.java` (campos `content`, `page`, `size`, `totalElements`, `totalPages`), per FR-024 y FR-025.
- [X] T057 [P] [US4] Agregar en `…/test/expense/controller/ExpenseControllerTest.java` y `…/test/income/controller/IncomeControllerTest.java` los casos de `GET`: sin parámetros usa `page` 0 y `size` 20 sin mes; `size=0`, `size=101`, `page=-1`, `page=21474837`, `page=abc`, `month=2026-13`, `month=2026`, `month=12` y `month=0000-01` → 400 con mensaje en español; un parámetro `sort` se ignora.
- [X] T058 [P] [US4] Crear `…/test/shared/HistoryIntegrationTest.java` (`@SpringBootTest`, `DatabaseCleaner`): escenarios 1 a 6 de US4 para gastos e ingresos; primer y último segundo del mes; recorrido de todas las páginas sin repetidos ni faltantes con varios movimientos a la misma hora (primero el último registrado); mes vacío y página posterior a la última → `content` vacío; cambiar la fecha a otro mes mueve el movimiento; cada usuario solo ve lo suyo; cada elemento trae nombre de categoría y subcategoría, y en gastos `budget` es `null`, per SC-004 (depende de T001 y T026).

### Implementation for User Story 4

- [X] T059 [P] [US4] Crear `…/backend/shared/service/MonthRange.java` (`record MonthRange(LocalDateTime from, LocalDateTime to)` con `static of(YearMonth)` y la constante `PATTERN = "^(?!0000)\\d{4}-(0[1-9]|1[0-2])$"`) (depende de T055).
- [X] T060 [P] [US4] Crear `…/backend/shared/service/CurrentMonth.java` (`@Component` con `Clock` y `TimeProperties`): `YearMonth resolve(String month)` devuelve el mes indicado o, si es `null`, `YearMonth.now(clock.withZone(zone))` (depende de T004 y T055).
- [X] T061 [P] [US4] Crear `…/backend/shared/service/PageRequests.java` (`DEFAULT_SIZE = 20`, `MAX_SIZE = 100`, `MAX_PAGE = 21474836`, `static Pageable newestFirst(int page, int size)` con orden `transactionDate` DESC, `id` DESC) y `…/backend/shared/dto/PageResponse.java` (`record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages)` con `static <E, T> PageResponse<T> from(Page<E>, Function<E, T>)`; nunca se serializa `Page`) (depende de T056).
- [X] T062 [US4] Agregar en `…/backend/expense/persistence/ExpenseRepository.java` la consulta derivada `findByUserIdAndTransactionDateGreaterThanEqualAndTransactionDateLessThan(userId, from, to, Pageable)` con `@EntityGraph(attributePaths = {"category", "subcategory"})`, y en `…/backend/expense/service/ExpenseService.java` `history(userId, month, page, size)` que usa `CurrentMonth`, `MonthRange` y `PageRequests` y devuelve `PageResponse<ExpenseResponse>`, per FR-022 a FR-025 (depende de T059, T060 y T061).
- [X] T063 [P] [US4] Agregar la misma consulta en `…/backend/income/persistence/IncomeRepository.java` y `history(...)` en `…/backend/income/service/IncomeService.java` (depende de T059, T060 y T061).
- [X] T064 [US4] Agregar `GET /api/v1/expenses` en `…/backend/expense/controller/ExpenseController.java` y `GET /api/v1/incomes` en `…/backend/income/controller/IncomeController.java` con `@RequestParam`: `month` opcional (`@Pattern(regexp = MonthRange.PATTERN)` "El mes debe tener el formato AAAA-MM"), `page` por defecto 0 (`@Min(0)`, `@Max(PageRequests.MAX_PAGE)` "La página debe estar entre 0 y 21474836") y `size` por defecto 20 (`@Min(1)`, `@Max(100)` "El tamaño de página debe estar entre 1 y 100"). No usar `Pageable` como parámetro ni `@Validated` en la clase (depende de T062 y T063).

**Checkpoint**: historiales completos.

---

## Phase 7: User Story 5 - Detallar con subcategorías (Priority: P3)

**Goal**: crear, listar, consultar, reemplazar y modificar subcategorías y usarlas en los movimientos.

**Independent Test**: se crea una subcategoría, se registra un movimiento con ella y se rechaza usarla con otra categoría.

### Tests for User Story 5

- [X] T065 [P] [US5] Crear `…/test/category/service/SubcategoryServiceTest.java`: categoría ajena → 404; nombre repetido en la categoría → `DuplicateNameException` "Ya existe una subcategoría con ese nombre en la categoría." (también ante `DataIntegrityViolationException`); renombrar cambiando solo mayúsculas no es duplicado; renombrar con `replace` o `patch` al nombre de otra subcategoría de la misma categoría → `DuplicateNameException` sin cambios; subcategoría inexistente o ajena en la ruta → "La subcategoría no existe."
- [X] T066 [P] [US5] Crear `…/test/category/controller/SubcategoryControllerTest.java`: 201 con `Location`; `icon` en blanco se guarda como `null`; 400 para nombre en blanco, formado solo por U+2003, de 81 caracteres o `icon` de 256; `PATCH` `{"icon": null}` llega al servicio; 401, 404 y 409.
- [X] T067 [P] [US5] Crear `…/test/category/SubcategoryIntegrationTest.java` (`@SpringBootTest`, `DatabaseCleaner`): escenarios 1 a 6 de US5 con gastos y con ingresos; cambiar `categoryId` sin tocar la subcategoría se rechaza (422) con `PUT` y con `PATCH`; `PATCH` `{"subcategoryId": null}` y `PUT` sin ella la quitan; `PATCH` de la subcategoría con `categoryId` → 400; otro usuario: 404 al listar, crear, `GET`, `PUT` y `PATCH` en la ruta, sin cambios, y 422 al referenciarla; `PUT` y `PATCH` que ponen el nombre de otra subcategoría de la misma categoría → 409 sin cambios, per FR-008; dos creaciones del mismo nombre que arrancan juntas (`CyclicBarrier`) → un 201 y un 409 (la clase no es `@Transactional`), per FR-007 a FR-009, FR-021 y SC-003 (depende de T001 y T026).

### Implementation for User Story 5

- [X] T068 [P] [US5] Crear `…/backend/category/dto/SubcategoryRequest.java` (`name`, `icon`): constructor compacto con `strip` e `icon` en blanco → `null`; `name` `@NotBlank` "El nombre es obligatorio" y `@Size(max = 80)`; `icon` `@Size(max = 255)`; mensajes en español; `static from(Subcategory)`.
- [X] T069 [P] [US5] Crear `…/backend/category/dto/SubcategoryResponse.java` (`id`, `categoryId`, `name`, `icon` presente aunque sea `null`) con `static from(Subcategory)`.
- [X] T070 [US5] Crear `…/backend/category/service/SubcategoryService.java` con `list`, `get`, `create`, `replace` y `patch`: comprueba la categoría con `CategoryService.getOwned`, duplicados filtrando también por `userId` (al modificar, con `…AndIdNot`) y captura `DataIntegrityViolationException` tras `saveAndFlush` (depende de T013, T025, T065, T068 y T069).
- [X] T071 [US5] Crear `…/backend/category/controller/SubcategoryController.java` bajo `/api/v1/categories/{categoryId}/subcategories`: `GET`, `POST` (201 con `Location`), `GET /{subcategoryId}`, `PUT /{subcategoryId}` y `PATCH /{subcategoryId}` (merge patch) según `contracts/openapi.yaml` (depende de T014 y T070).

**Checkpoint**: clasificación con subcategorías completa.

---

## Phase 8: User Story 6 - Controlar el presupuesto de una categoría (Priority: P3)

**Goal**: informar consumo, porcentaje y alerta del presupuesto mensual de una categoría de gasto.

**Independent Test**: con una categoría de límite 100 se registran gastos por debajo y por encima y se comprueban consumo, porcentaje y alerta.

### Tests for User Story 6

- [X] T072 [P] [US6] Crear `…/test/expense/service/BudgetServiceTest.java`: sin gastos `spent` 0; porcentaje a 2 decimales `HALF_UP` (límite 800 y gasto 1 → `0.13`); puede superar 100; gasto igual al límite no excede; sin límite `limit`, `usedPercentage` y `alert` en `null`; mayor que el límite → `alert` "Superaste el presupuesto de esta categoría en este mes."; categoría de ingreso → `BusinessRuleException` en `categoryId` "Solo las categorías de gasto tienen presupuesto."; categoría ajena → 404.
- [X] T073 [P] [US6] Crear `…/test/expense/controller/CategoryBudgetControllerTest.java`: `GET /api/v1/categories/{categoryId}/budget` con y sin `month`; `month=2026-13` → 400; 401, 404 y 422.
- [X] T074 [P] [US6] Crear `…/test/expense/BudgetIntegrationTest.java` (`@SpringBootTest`, `DatabaseCleaner`): escenarios 1 a 6 de US6; la respuesta de `POST`, `PUT` y `PATCH` incluye `budget` del mes de la fecha del gasto y `GET` e historial lo dejan en `null`; categoría sin límite → `budget` `null` al guardar y consumo sin porcentaje al consultar; cambiar categoría o mes recalcula ambos; incluye gastos con subcategoría; `GET /api/v1/categories/{categoryId}/budget` con la categoría de otro usuario → 404. Bloqueo, de forma determinista y con límite 100 (la clase no es `@Transactional`): el hilo A, dentro de un `TransactionTemplate`, bloquea la fila de la categoría con `select id from categories where id = ? for share` (en `…/test/support/persistence/CategoryRowLock.java`), guarda con el repositorio un gasto de 60 y espera un `CountDownLatch`; el hilo B envía `POST /api/v1/expenses` de 60 y a los 500 ms **no** debe haber terminado; al liberar A, B responde 201 con `budget.spent` 120.00 y `alert`. No usar en A un `for update`: la comprobación de la llave foránea del `INSERT` de B esperaría igual y la prueba pasaría sin el bloqueo. Además, como prueba de humo, dos `POST` de 60 que arrancan juntos (`CyclicBarrier`) guardan ambos y exactamente uno recibe la alerta, per FR-026 a FR-030, SC-002 y SC-008 (depende de T001 y T026).

### Implementation for User Story 6

- [X] T075 [US6] Agregar en `…/backend/expense/persistence/ExpenseRepository.java` la suma `@Query("select coalesce(sum(e.amount), 0) from Expense e where e.user.id = :userId and e.category.id = :categoryId and e.transactionDate >= :from and e.transactionDate < :to")`.
- [X] T076 [US6] Agregar en `…/backend/category/persistence/CategoryRepository.java` `findForUpdateByIdAndUserId` con `@Lock(LockModeType.PESSIMISTIC_WRITE)`, y en `…/backend/category/service/CategoryService.java` `resolveForExpense(userId, categoryId, subcategoryId)`, que aplica las mismas reglas que `resolveForTransaction` con tipo `EXPENSE` bloqueando la fila de la categoría; los ingresos siguen sin bloqueo (research R12).
- [X] T077 [US6] Crear `…/backend/expense/service/BudgetService.java` con `statusFor(userId, category, YearMonth)` y `getForCategory(userId, categoryId, month)` (usa `CategoryService.getOwned` y `CurrentMonth`): `usedPercentage` = gasto × 100 / límite, 2 decimales `HALF_UP`; `exceeded` solo si el gasto es mayor que el límite (depende de T072, T075 y T060).
- [X] T078 [US6] Cambiar `…/backend/expense/service/ExpenseService.java` y `…/backend/expense/dto/ExpenseResponse.java`: `create`, `replace` y `patch` usan `resolveForExpense`, guardan siempre el gasto válido, hacen `flush` y, si la categoría tiene límite, devuelven `budget` del mes de `transactionDate`; actualizar `…/test/expense/service/ExpenseServiceTest.java` con el nuevo método (depende de T076 y T077).
- [X] T079 [US6] Crear `…/backend/expense/controller/CategoryBudgetController.java` con `GET /api/v1/categories/{categoryId}/budget` y `month` opcional validado como en T064 (depende de T014 y T077).

**Checkpoint**: todas las historias completas.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T080 [P] Actualizar `docs/MER/MER_mi_bolsillo.puml`: añadir en `categoria` y `subcategoria` la columna técnica `* nombre_clave : VARCHAR(160)` con un comentario que explique que evita nombres repetidos (research R10).
- [X] T081 [P] Actualizar los casos de uso: en `docs/casos_de_uso/CU-01_registrar_ingreso.puml` y `docs/casos_de_uso/CU-02_registrar_gasto.puml`, cambiar "fecha" por "fecha y hora" en datos y pasos y añadir la subcategoría opcional de la categoría elegida; en `docs/casos_de_uso/CU-03_registrar_categoria.puml`, añadir como flujo opcional la creación de subcategorías dentro de una categoría propia (nombre obligatorio y logo opcional, sin nombres repetidos en la categoría), per constitución, "Flujo de Trabajo".
- [X] T082 [P] Actualizar `backend-mi-bolsillo/CLAUDE.md`: añadir `shared/` (con `controller/`, `dto/` y `service/`) al árbol de paquetes, la fila `APP_TIME_ZONE` (no obligatoria, `America/Bogota`) a la tabla de configuración, y revisar el párrafo de estado si menciona solo autenticación. Actualizar la fila `TEST_DB_NAME` y las secciones "Base de datos local" y "Pruebas": las pruebas pueden usar una base aparte (`mi_bolsillo_test`) o `mi_bolsillo` en el esquema `pruebas` (`TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`, creado antes a mano); nunca el esquema de desarrollo, porque `create-drop` borra sus tablas.
- [X] T083 Revisar `…/backend/`: no hay SQL, JPQL, `EntityManager` ni `JdbcTemplate` fuera de `persistence/`; ningún controlador devuelve entidades; toda consulta de datos de usuario filtra por su id; `shared/` no importa nada de `category`, `income`, `expense`, `user` ni `auth`, per constitución III y IV.
- [X] T084 Comparar rutas, verbos, nombres de campos, obligatoriedad y códigos de los controladores y DTO con `contracts/openapi.yaml`; corregir el código y, si el contrato estuviera mal, cambiar primero el contrato, per constitución II.
- [X] T085 Ejecutar `.\mvnw test-compile` y `.\mvnw test` completos en `backend-mi-bolsillo/` y confirmar que todo pasa (depende de T001).
- [X] T086 Recorrer `specs/002-categories-transactions/quickstart.md` con la API levantada, incluidas las consultas de esquema, y confirmar cada resultado (depende de T085).
- [X] T087 Medir SC-005 según `specs/002-categories-transactions/quickstart.md`: cargar 1.000 gastos en un mes y comprobar que una página de 100 responde en menos de 2 segundos (depende de T086).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias. T001 (preparación local, ya hecha) es requisito de toda prueba con base de datos.
- **Foundational (Phase 2)**: depende de Setup y bloquea todas las historias.
- **Polish (Phase 9)**: depende de las historias que se entreguen.

### User Story Dependencies

Las historias **no** son todas independientes entre sí:

```text
Foundational ──> US1 ──┬──> US2 ──┬──> US4 ──> US6
                       └──> US3 ──┘
                            US2 + US3 ──> US5
```

| Historia | Depende de | Motivo |
|---|---|---|
| US1 (P1) | Foundational | |
| US2 (P1) | US1 | sus pruebas de punta a punta crean categorías por la API |
| US3 (P1) | US1 | igual que US2; no depende de US2 |
| US4 (P2) | US2 y US3 | pagina los dos historiales |
| US5 (P3) | US2 y US3 | prueba las subcategorías dentro de los movimientos |
| US6 (P3) | US2 y US4 | cambia el guardado de gastos y reutiliza el mes actual |

US5 y US6 no dependen entre sí, pero el caso de subcategorías de T074 necesita crear una (por la API si US5 está hecha, o con el repositorio).

### Within Each User Story

Pruebas → modelo → persistencia → DTO → servicio → controlador.

## Parallel Opportunities

- **Foundational**: T003, T006, T007, T010, T014, T015, T016 y T018 pueden empezar a la vez.
- **Historias**: tras US1, US2 y US3 pueden hacerse en paralelo.
- **Dentro de una historia**: sus tareas de prueba marcadas [P] y sus DTO.

### Parallel Example: User Story 1

```text
T027 CategoryServiceTest · T028 CategoryControllerTest · T029 CategoryIntegrationTest
T030 CategoryCreateRequest · T031 CategoryUpdateRequest · T032 CategoryResponse
```

### Parallel Example: User Story 2 y User Story 3

```text
Una persona: T035 → T044 (gastos)
Otra persona: T045 → T054 (ingresos)
```

## Implementation Strategy

### MVP First

1. Setup y Foundational.
2. US1 (categorías) y US2 (gastos): es el producto mínimo utilizable según la spec.
3. **Detenerse y validar** con `.\mvnw test` y la primera parte de [quickstart.md](quickstart.md).

### Incremental Delivery

US3 (ingresos) → US4 (historiales) → US5 (subcategorías) → US6 (presupuesto) → Polish. Cada
checkpoint deja el backend en verde y se puede confirmar con un commit en español
(Conventional Commits).

## Notes

- `[P]` = archivos distintos y sin dependencias pendientes.
- Verificar que cada prueba falla antes de implementar.
- Los mensajes citados entre comillas son los exactos que deben ver el usuario y las pruebas.
