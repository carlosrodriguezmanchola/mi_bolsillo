# Research: Categorías, ingresos y gastos

**Feature**: `002-categories-transactions` | **Fecha**: 2026-12-02

El stack y las reglas vienen dados por la constitución 1.2.0, `backend-mi-bolsillo/CLAUDE.md`,
la skill `java-springboot` y la solicitud del plan. Aquí se registran las decisiones que no
eran obvias. No quedan `NEEDS CLARIFICATION`.

Versiones tomadas de `spring-boot-dependencies:4.2.0` en el repositorio local de Maven:
Hibernate 7.4.15, Jakarta Persistence 3.2.0, Jackson 3.1.8, Spring Data 2026.1.0.

Los puntos marcados **(verificado)** se probaron con un programa de prueba sobre Jackson 3.1.8;
los demás se comprueban con las pruebas que indica cada decisión.

## R1. Contrato

- **Decisión**: los endpoints se añaden a `contracts/openapi.yaml` (versión 1.1.0, cambio
  aditivo), con `security: [bearerAuth]` global; las operaciones de `auth` ya lo anulan.
- **Razón**: constitución, principio II. Igual que en 001, la carpeta `contracts/` de la spec
  solo apunta al archivo raíz.

## R2. Dependencias

- **Decisión**: ninguna dependencia nueva. Sin Flyway, Testcontainers, MapStruct ni
  `JsonNullable`.
- **Razón**: Spring MVC, Data JPA, Bean Validation y Jackson 3 ya cubren todo (principio VII).

## R3. Módulos y dirección de dependencias

- **Decisión**: `category` (categorías y subcategorías) no depende de `income` ni de
  `expense`. `income → category` y `expense → category`, siempre a través de servicios. Los
  tres usan `UserService`. El consumo del presupuesto (FR-030) vive en `expense`, aunque su
  ruta sea `/api/v1/categories/{categoryId}/budget`.
- **Razón**: el consumo necesita sumar gastos; ponerlo en `category` crearía el ciclo
  `category ↔ expense`.
- **Relaciones JPA**: `Income` y `Expense` declaran `@ManyToOne(LAZY)` hacia `User`,
  `Category` y `Subcategory`. Las instancias se obtienen siempre del servicio dueño.
- **Alternativa**: guardar solo los id (sin `@ManyToOne`): rechazada, `CLAUDE.md` pide
  llaves foráneas con `@ManyToOne` y el historial necesita los nombres (FR-016).

## R4. Recursos y verbos

| Recurso | GET | POST | PUT | PATCH |
|---|---|---|---|---|
| `/api/v1/categories` | lista (`type` opcional) | crea | | |
| `/api/v1/categories/{categoryId}` | detalle | | reemplaza | modifica |
| `/api/v1/categories/{categoryId}/subcategories` | lista | crea | | |
| `…/subcategories/{subcategoryId}` | detalle | | reemplaza | modifica |
| `/api/v1/categories/{categoryId}/budget` | consumo (`month`) | | | |
| `/api/v1/incomes` | historial | crea | | |
| `/api/v1/incomes/{incomeId}` | detalle | | reemplaza | modifica |
| `/api/v1/expenses` | historial | crea | | |
| `/api/v1/expenses/{expenseId}` | detalle | | reemplaza | modifica |

Sin `DELETE` (fuera de alcance). `POST` responde 201 con `Location`.

## R5. Semántica de PUT y PATCH

- **Decisión**: `PUT` reemplaza el recurso completo; un opcional omitido queda vacío (así se
  quita una subcategoría, el logo de una subcategoría o un límite). `PATCH` sigue la semántica
  de JSON Merge Patch sobre objetos planos: campo ausente = sin cambios; `null` = quitar, solo
  en `budgetLimit`, `subcategoryId` y el `icon` de subcategoría; `null` en un campo
  obligatorio = 400; campo desconocido o no modificable (`type`, `categoryId` de una
  subcategoría) = 400; cuerpo que no es un objeto = 400. Se aceptan
  `application/merge-patch+json` y `application/json`.
- **Implementación**: `shared/service/MergePatcher` convierte la petición actual del recurso en
  un árbol JSON, aplica los campos recibidos, la vuelve a convertir al `record` y la valida con
  Bean Validation. El servicio lo llama dentro de su transacción y reutiliza la lógica de
  `PUT`. Así un `PATCH` que cambia `categoryId` sin tocar `subcategoryId` se rechaza (US5,
  escenario 4).
- **Razón (verificado)**: un `record` no distingue campo ausente de `null` (ambos llegan como
  `null`); el árbol `ObjectNode` sí (`has` frente a `isNull`).
- **Alternativas**: `JsonNullable` (dependencia nueva); `Optional` en los componentes
  (no resuelve la ausencia de forma clara y complica la validación); un `if` por campo en cada
  servicio (cuatro copias de las mismas reglas).

## R6. Lectura estricta del JSON

Comportamientos por defecto de Jackson 3.1.8 que incumplen la spec o la constitución
**(verificado)**:

| Comportamiento por defecto | Decisión |
|---|---|
| Una fecha terminada en `Z` se acepta y la `Z` se descarta en silencio | Deserializador estricto propio (R8) |
| La fecha admite un arreglo `[2026,12,2,10,30]`, `""` (como `null`) y años de 5 dígitos | El mismo deserializador los rechaza |
| `readTree` convierte decimales a `double` (`9999999999.99` → `9.99999999999E9`) | `spring.jackson.deserialization.use-big-decimal-for-floats=true`; con ella el árbol conserva el `BigDecimal` exacto |
| Un enum admite su posición numérica (`"type": 1` → `EXPENSE`) | `type` entra como `String` validado con `@Pattern(INCOME\|EXPENSE)` |
| Las propiedades desconocidas se ignoran | `PUT` y `POST` las ignoran; `PATCH` las rechaza (R5) |

- Además `spring.jackson.deserialization.accept-float-as-int=false`, para que
  `"categoryId": 1.5` no se trunque (se comprueba con una prueba de controlador).

## R7. Dinero

- **Decisión**: `BigDecimal` en DTO y entidades (`precision = 12, scale = 2`); en JSON viaja
  como número. Entrada: `@Positive` y `@Digits(integer = 10, fraction = 2)`, que rechaza
  `12.345` y también `1.230` sin redondear. La entidad normaliza a escala 2 (`100` → `100.00`).

## R8. Fecha, hora y zona

- **Decisión**: `LocalDateTime` en DTO y entidades; columna
  `@Column(name = "transaction_date", nullable = false, secondPrecision = 0)`.
  `shared/dto/StrictLocalDateTimeDeserializer` acepta solo
  `AAAA-MM-DDTHH:MM[:SS[.fracción]]`, año distinto de `0000`, sin zona **(verificado el
  rechazo de `Z`, arreglos, vacío, años de 5 dígitos y fechas inexistentes)**. La entidad
  trunca a segundos al crear y al modificar, antes de que PostgreSQL pueda redondear.
- **Contrato**: `type: string` con `pattern`, **no** `format: date-time` (RFC 3339 exige zona y
  los clientes generados enviarían `Z`).
- **Zona**: `app.time-zone=${APP_TIME_ZONE:America/Bogota}` en un `record`
  `config/TimeProperties` (`ZoneId`); un valor no válido impide arrancar. Como la fecha se
  guarda tal cual la indica el usuario, la zona solo decide cuál es el "mes actual":
  `YearMonth.now(clock.withZone(zone))`. Se reutiliza el `Clock` UTC existente de `JwtConfig`;
  no se crea otro ni se cambia.
- **Comprobación**: prueba de `persistence` que lee `datetime_precision = 0` en
  `information_schema.columns`.

## R9. Paginación y filtro por mes en `shared`

- **Decisión**: parámetros explícitos, no `Pageable`:
  `page` (desde **0**, por defecto 0), `size` (1 a 100, por defecto 20) y `month`
  (`AAAA-MM`, por defecto el mes actual). Fuera de rango → 400. `page` tiene además un tope
  (21 474 836) para que el desplazamiento quepa en un entero; una página válida posterior a la
  última devuelve `content: []`.
- **Orden fijo**: `transactionDate` descendente y luego `id` descendente (FR-024); el cliente
  no puede cambiarlo.
- **Rango**: `MonthRange(from, to)` con `from` = día 1 a las 00:00 (inclusive) y `to` = día 1
  del mes siguiente (exclusivo).
- **Respuesta**: `record PageResponse<T>(content, page, size, totalElements, totalPages)`; no se
  serializa `Page` de Spring.
- **Razón**: `Pageable` recorta en silencio un `size` excesivo en lugar de rechazarlo y deja
  que el cliente envíe `sort`.
- **Consultas**: cada módulo declara su consulta en su `persistence/`; `shared` no necesita
  `persistence/`.

## R10. Unicidad de nombres

- **Decisión**: columna técnica `name_key` = nombre sin espacios en los extremos (`strip`) y en
  minúsculas (`Locale.ROOT`), longitud 160 (algunos caracteres crecen al pasar a minúsculas),
  con restricciones únicas `(user_id, type, name_key)` y `(category_id, name_key)`. El servicio
  comprueba antes y además captura `DataIntegrityViolationException` tras `saveAndFlush`, como
  `UserService`, para el caso simultáneo. **Los acentos distinguen** ("Educación" y
  "Educacion" son nombres distintos): FR-004 solo iguala mayúsculas y espacios extremos.
- **MER**: se añade `nombre_clave` a `categoria` y `subcategoria` como columna técnica.
- **Alternativas**: índice sobre `lower(name)` con `schema.sql` (SQL fuera de `persistence/`,
  que `ddl-auto` no gestiona); extensión `citext` (instalación manual en cada base); bloquear
  la fila del usuario (serializa sin garantía en la base).

## R11. Errores

| Situación | Excepción (`common/exception`) | Código |
|---|---|---|
| Campo, parámetro o cuerpo no válido | Bean Validation / `InvalidFieldsException` | 400 con `errors` |
| Recurso de la ruta inexistente o ajeno | `ResourceNotFoundException` | 404 |
| Nombre repetido | `DuplicateNameException` | 409 |
| Regla de negocio: categoría del cuerpo inexistente o ajena (mismo mensaje en ambos casos), tipo que no coincide, subcategoría que no es de la categoría, límite en categoría de ingreso, consumo de una categoría de ingreso | `BusinessRuleException` | 422 con `errors` |

- `GlobalExceptionHandler` debe devolver en español lo que la clase base responde en inglés:
  parámetro o id de tipo incorrecto, validación de parámetros
  (`HandlerMethodValidationException`), campo ilegible del JSON (con su nombre), ruta
  inexistente, método no permitido y tipo de contenido no soportado. Esto cubre de paso la
  tarea pendiente T060 de 001.

## R12. Presupuesto

- **Decisión**: `gastado = coalesce(sum(amount), 0)` de los gastos del usuario en la categoría
  dentro del `MonthRange`; `usedPercentage = gastado × 100 / límite` con 2 decimales,
  `HALF_UP`; `exceeded = gastado > límite` (se compara el dinero, no el porcentaje
  redondeado). `POST`, `PUT` y `PATCH` de un gasto en una categoría con límite devuelven
  `budget` del mes del gasto; en `GET` y en el historial `budget` es `null`.
- **Concurrencia**: al escribir un gasto se bloquea la fila de su categoría
  (`@Lock(PESSIMISTIC_WRITE)`). Sin ello, dos gastos simultáneos no se verían entre sí y
  podrían superar el límite sin que ninguno recibiera la alerta (SC-008).

## R13. Modificaciones simultáneas

- **Decisión**: prevalece la última escritura; sin `@Version`. Dos `PATCH` simultáneos del
  mismo registro pueden perder el cambio del primero.
- **Razón**: cada registro lo edita solo su dueño; el control optimista añadiría una columna,
  un campo en el contrato y un error más sin que la spec lo pida.

## R14. ¿Fábrica o base genérica para GET, POST, PUT y PATCH?

Se evaluó un `OwnedResourceController<Request, Response>` en `shared` con su interfaz de
servicio, frente a controladores explícitos. Cifras **estimadas** sobre el diseño de R4:

| | Líneas aproximadas |
|---|---|
| Un controlador explícito: los 4 métodos GET/POST/PUT/PATCH, cada uno delegando en el servicio | 25 |
| Recursos que encajan en la base: `Category`, `Income`, `Expense` (3) | ahorro bruto ≈ 60–70 |
| Coste: clase base + interfaz de servicio + genéricos y constructor en las 3 subclases | ≈ 55–70 |
| `Subcategory` (dos ids en la ruta) | no encaja |
| **Ahorro neto** | **≈ 0** |

Además, `Category` usa un `record` distinto para crear y modificar, cada lista es diferente
(categorías sin paginar y filtradas por tipo; ingresos y gastos paginados por mes), la
respuesta de gasto lleva presupuesto, y la propiedad de una subcategoría se comprueba a través
de su categoría. Una base de servicio o de repositorio necesitaría un supertipo de entidad en
`shared`, que la constitución prohíbe.

- **Decisión**: **no** se adopta la base ni la fábrica genérica. Los controladores quedan
  explícitos y se parecen al contrato.
- **Sí se comparte** lo que quita código repetido de verdad, siempre con DTO y con `userId`
  como argumento explícito hasta el repositorio:

| Pieza en `shared` | Usos |
|---|---|
| `controller/CurrentUser.id(jwt)` | todos los controladores |
| `service/MergePatcher` | los 4 `PATCH` |
| `service/PageRequests` (tamaños y orden fijo) | 2 historiales |
| `service/MonthRange` y `service/CurrentMonth` | 2 historiales y el presupuesto |
| `dto/PageResponse<T>` | 2 historiales |
| `dto/StrictLocalDateTimeDeserializer` | peticiones de ingreso y gasto |

## R15. Persistencia e índices

| Índice o restricción | Columnas | Para |
|---|---|---|
| `uk_categories_user_type_name` | `user_id, type, name_key` | unicidad y listado por usuario |
| `uk_subcategories_category_name` | `category_id, name_key` | unicidad y listado |
| `idx_incomes_user_date` | `user_id, transaction_date, id` | historial y su orden |
| `idx_expenses_user_date` | `user_id, transaction_date, id` | historial y su orden |
| `idx_expenses_category_date` | `category_id, transaction_date` | suma del presupuesto |

- El historial usa `@EntityGraph(attributePaths = {"category", "subcategory"})` para evitar
  consultas N+1; con `open-in-view=false` los DTO se construyen dentro del servicio
  transaccional.
- El esquema sigue creándose con `ddl-auto=update` (decisión R8 de 001).

## Trampas conocidas (cada una necesita su prueba)

- **Errores dentro de `MergePatcher`**: los de `treeToValue` (fecha estricta, número ilegible)
  llegan como `DatabindException`, no como `HttpMessageNotReadableException`. Si no se
  convierten en un 400 que nombre el campo, el manejador genérico responde 500.
- **Mapper de `MergePatcher`**: inyectar el `JsonMapper` autoconfigurado, no construir otro.
  `USE_BIG_DECIMAL_FOR_FLOATS` se probó solo en un mapper propio; falta comprobar que la
  propiedad `spring.jackson.*` llega al de Spring: un `PATCH` con `9999999999.99` debe
  devolver exactamente ese valor.
- **Nombre repetido al modificar**: la comprobación previa excluye la fila que se modifica
  (`…AndIdNot`); si no, renombrar "comida" a "Comida" daría un 409 falso.
- **Normalización en el constructor compacto** de cada `record` de petición, como
  `RegisterRequest`: `strip` en nombres, descripción y método, y logo de subcategoría en
  blanco a `null`. `@NotBlank` usa `trim`, que deja pasar espacios Unicode como U+2003. Los
  `record` que produce un `PATCH` pasan por el mismo constructor.

## R16. Pruebas

- **Decisión**: JUnit 5 y Mockito (`service` y `shared`), `@WebMvcTest` (`controller`),
  `@DataJpaTest` (`persistence`) y `@SpringBootTest` + MockMvc (integración), estas dos contra
  el PostgreSQL 18 local, sin contenedores. El "mes actual" se prueba con `Clock.fixed`.
- **Base de pruebas** (actualizado el 2026-12-03): no hay una base aparte; se usa
  `mi_bolsillo` en el esquema `pruebas`
  (`TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`). Las tablas de desarrollo (`public`) no
  se tocan; se comprobó ejecutando la suite existente (75 de 75).
- **Datos compartidos**: las clases de prueba usan el mismo esquema. Cuando existan categorías
  o gastos, `userRepository.deleteAll()` de `AuthFlowIntegrationTest` chocará con las llaves
  foráneas. Se añade una utilidad de limpieza (`TRUNCATE TABLE users RESTART IDENTITY
  CASCADE`, protegida contra el esquema de desarrollo; tarea T026) que usan todas las pruebas
  de integración, antes y después.
