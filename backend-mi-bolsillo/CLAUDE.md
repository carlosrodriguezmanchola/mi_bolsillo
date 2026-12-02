# Backend Mi Bolsillo

API REST de Mi Bolsillo: registro de usuarios, inicio de sesión, categorías, subcategorías,
ingresos y gastos. La consumen `web/` (Next.js) y `mobile/` (React Native).

Las reglas generales del proyecto están en la constitución y prevalecen sobre este archivo.
Este archivo concreta cómo aplicarlas en el backend.

@../.specify/memory/constitution.md

## Stack

- Java 25, Spring Boot 4.2, Maven (usar siempre el wrapper `mvnw`, no un Maven global).
- Spring Web MVC, Spring Data JPA, Spring Security, PostgreSQL.
- Paquete base: `com.mibolsillo.backend`.
- Lo que no está en `pom.xml` no existe todavía (por ejemplo validación, Testcontainers,
  Lombok, MapStruct). Añadir una dependencia requiere justificarla en el plan de la spec.

## Entorno y comandos

El backend necesita JDK 25. Si `java -version` muestra otra versión, define `JAVA_HOME` con un
JDK 25 antes de usar `mvnw` (en esta máquina hay uno en `~/.jdks/`).

```powershell
$env:JAVA_HOME = "$env:USERPROFILE\.jdks\temurin-25.0.5.1"   # solo si java -version no es 25
.\mvnw test-compile                       # compila código y pruebas
.\mvnw test                               # ejecuta todas las pruebas
.\mvnw test -Dtest=ExpenseServiceTest     # ejecuta una clase de prueba
.\mvnw spring-boot:run                    # levanta la API
```

En Git Bash usar `./mvnw` y `export JAVA_HOME=...`.

Estado actual: aún no hay base de datos configurada en `application.properties`, por eso
`BackendMiBolsilloApplicationTests.contextLoads` falla hasta que se configure el datasource.

## Estructura de paquetes

Primero por módulo de negocio y dentro de cada módulo por capa. Ejemplo para gastos:

```text
com.mibolsillo.backend
├── BackendMiBolsilloApplication.java
├── config/                      configuración transversal (SecurityConfig, CORS...)
├── common/                      excepciones y manejador global de errores
├── user/
├── auth/
├── category/
├── income/
└── expense/
    ├── controller/ExpenseController.java
    ├── dto/CreateExpenseRequest.java
    ├── dto/ExpenseResponse.java
    ├── service/ExpenseService.java
    ├── persistence/ExpenseRepository.java
    └── model/Expense.java
```

Dependencias en un solo sentido: `controller` → `service` → `persistence` → `model`.
Un módulo usa a otro solo a través de su `service`, nunca de su repositorio.

## Reglas por capa

### controller
- `@RestController` con rutas en inglés, en plural y en kebab-case bajo `/api/v1`
  (ejemplo: `/api/v1/expenses`, `/api/v1/categories/{id}/subcategories`).
- Recibe y devuelve solo DTOs. Nunca devuelve una entidad.
- Sin lógica de negocio: valida la entrada, llama al `service` y devuelve la respuesta.
- Códigos HTTP correctos: `201` al crear, `204` al borrar sin contenido, `404` si no existe
  o no pertenece al usuario.

### dto
- `record` de Java. Sufijos `Request` para la entrada y `Response` para la salida.
- La conversión de entidad a respuesta va en un método estático del propio record:
  `ExpenseResponse.from(Expense expense)`.
- Nunca incluir `password_hash` ni datos internos en una respuesta.

### service
- `@Service`. Contiene la lógica de negocio y las reglas de los casos de uso.
- `@Transactional` en métodos que escriben y `@Transactional(readOnly = true)` en los que solo
  leen.
- Recibe el id del usuario autenticado como parámetro y lo usa en todas las consultas.
- Lanza excepciones de dominio (por ejemplo `ResourceNotFoundException`), no excepciones
  HTTP.

### persistence
- Único lugar con acceso a la base de datos: repositorios que extienden `JpaRepository`,
  consultas derivadas, JPQL, SQL nativo (`@Query(nativeQuery = true)`), `Specification` o
  `JdbcTemplate`.
- Ninguna otra capa usa SQL, JPQL, `EntityManager` ni `JdbcTemplate`.
- Toda consulta de datos de un usuario filtra por su id
  (ejemplo: `findByIdAndUserId(Long id, Long userId)`), nunca solo por `id`.

### model
- Entidades JPA que generan las tablas. Nombres de clase en inglés y en singular
  (`Expense`); tablas en inglés, en plural y en `snake_case` (`expenses`).
- Siempre declarar los nombres: `@Table(name = "expenses")` y
  `@Column(name = "payment_method")`.
- Llave primaria `id` de tipo `Long` con `@GeneratedValue(strategy = GenerationType.IDENTITY)`.
  Llaves foráneas `<entidad>_id` con `@ManyToOne(fetch = FetchType.LAZY)` y
  `@JoinColumn(name = "user_id")`.
- Dinero con `BigDecimal` y `@Column(precision = 12, scale = 2)`. Nunca `float` ni `double`.
- Enums con `@Enumerated(EnumType.STRING)` (ejemplo: `CategoryType.INCOME`).
- Constructor sin argumentos `protected` para JPA.
- La equivalencia de nombres del MER está en la constitución (principio VI).

## Errores

- Un único `@RestControllerAdvice` en `common/` convierte las excepciones en respuestas
  `ProblemDetail` (RFC 9457).
- El campo `detail` va en español porque lo ve el usuario final. Nunca exponer stack traces ni
  mensajes de la base de datos.

## Seguridad

- Endpoints privados por defecto. Solo son públicos el registro y el inicio de sesión.
- El usuario autenticado se obtiene del contexto de Spring Security, nunca del cuerpo, la ruta
  ni los parámetros de la petición.
- Contraseñas con `PasswordEncoder` (BCrypt), guardadas en la columna `password_hash`.
- Credenciales de la base de datos por variables de entorno en `application.properties`
  (`${DB_URL}`, `${DB_USERNAME}`, `${DB_PASSWORD}`). Nunca valores reales en el repositorio.

## Pruebas

- Pruebas en `src/test/java` con el mismo paquete que la clase que prueban, sufijo `Test`.
- `service`: pruebas unitarias con JUnit 5 y Mockito.
- `controller`: `@WebMvcTest` con el `service` simulado.
- `persistence`: `@DataJpaTest`.
- Integración de punta a punta: `@SpringBootTest` contra PostgreSQL real (Testcontainers,
  requiere Docker).
- Nombres de métodos de prueba en inglés y descriptivos
  (`createExpense_returnsCreated_whenRequestIsValid`). Los comentarios, en español.

## Estilo de código

- Código en inglés; comentarios y Javadoc en español.
- Inyección de dependencias por constructor, con campos `private final`. Nunca `@Autowired`
  en campos.
- Javadoc en los métodos públicos de los `service` explicando la regla de negocio.
- Indentación con tabulaciones, como el código generado por Spring Initializr.

## Antes de dar una tarea por terminada

1. `.\mvnw test-compile` sin errores.
2. Las pruebas de lo que cambiaste pasan.
3. Ningún controlador devuelve entidades y ninguna consulta de datos de usuario deja de
   filtrar por su id.
4. Los nombres de tablas y columnas siguen la constitución.
