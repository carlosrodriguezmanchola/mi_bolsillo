# Backend Mi Bolsillo

API REST de Mi Bolsillo: registro de usuarios, inicio de sesión, categorías, subcategorías,
ingresos y gastos. La consumen `web/` (Next.js) y `mobile/` (React Native).

Las reglas generales del proyecto están en la constitución y prevalecen sobre este archivo.
Este archivo concreta cómo aplicarlas en el backend.

@../.specify/memory/constitution.md

## Skill obligatoria al modificar código Java

Antes de crear o modificar cualquier archivo `.java` del backend (también las pruebas), invocar
la skill `java-springboot` (`/java-springboot`) y leer las referencias que apliquen al cambio.
La skill se instala desde `skills-lock.json`; si no está disponible, avisar antes de tocar el
código. Si algo de la skill contradice la constitución o este archivo, prevalecen estos (por
ejemplo: aquí no se usan Flyway, Liquibase ni Testcontainers).

## Stack

- Java 25, Spring Boot 4.2, Maven (usar siempre el wrapper `mvnw`, no un Maven global).
- Spring Web MVC, Spring Data JPA, Spring Security, Bean Validation
  (`spring-boot-starter-validation`), Spring Security OAuth2 Resource Server
  (`spring-boot-starter-security-oauth2-resource-server`, JWT con Nimbus), PostgreSQL 18.
- Paquete base: `com.mibolsillo.backend`.
- Lo que no está en `pom.xml` no existe todavía (por ejemplo Testcontainers, Lombok, MapStruct,
  librerías JWT de terceros). Añadir una dependencia requiere justificarla en el plan de la spec.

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

### Configuración (`.env`)

La configuración sale de `backend-mi-bolsillo/.env`, importado en `application.properties` con
`spring.config.import=optional:file:.env[.properties]` (también sirven las variables de entorno
del sistema). El archivo real no se versiona; la plantilla es `.env.example`.

| Variable | Obligatoria | Uso |
|---|---|---|
| `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` | sí | Conexión a PostgreSQL |
| `DB_HOST`, `DB_PORT` | no (`localhost`, `5432`) | Servidor de PostgreSQL |
| `SERVER_PORT` | sí | Puerto de la API |
| `JWT_SECRET` | sí, mínimo 32 caracteres | Clave HS256 para firmar los tokens |
| `TEST_DB_NAME` | no (`mi_bolsillo_test`) | Base (o base y esquema) de las pruebas; ver "Base de datos local" |
| `APP_TIME_ZONE` | no (`America/Bogota`) | Zona horaria con la que se decide el mes actual |

Si falta una variable obligatoria el backend no arranca y el error nombra la variable.

### Base de datos local

Todo corre en local, sin contenedores, contra PostgreSQL 18. La base de desarrollo (`DB_NAME`)
se crea a mano, vacía, y sus tablas las crean las entidades (`ddl-auto=update`). Las pruebas con
base de datos usan el perfil `test`, que aplica `create-drop`, así que necesitan un sitio propio,
creado también a mano, en una de estas dos formas:

- una base aparte: `mi_bolsillo_test` (el valor por defecto de `TEST_DB_NAME`), o
- un esquema aparte dentro de la base de desarrollo:
  `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`, con `CREATE SCHEMA pruebas;` ejecutado antes.

**Las pruebas nunca deben apuntar al esquema de desarrollo**: `create-drop` borra sus tablas.
Con `TEST_DB_NAME` igual a `DB_NAME` solo es seguro si lleva `?currentSchema=pruebas`.

## Estructura de paquetes

Primero por módulo de negocio y dentro de cada módulo por capa. Ejemplo para gastos:

```text
com.mibolsillo.backend
├── BackendMiBolsilloApplication.java
├── config/                      configuración transversal (SecurityConfig, CORS...)
├── common/                      manejador global de errores
│   ├── exception/               excepciones de dominio
│   └── validation/              restricciones de Bean Validation propias
├── shared/                      lógica reutilizable entre módulos, sin entidades
│   ├── controller/              utilidades de los endpoints (usuario autenticado)
│   ├── dto/                     paginación y piezas comunes de las respuestas
│   └── service/                 filtro por mes, orden de los historiales y PATCH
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

- Endpoints privados por defecto. Solo son públicos el registro, el inicio de sesión y la
  renovación de sesión (`/api/v1/auth/register`, `/login` y `/refresh`).
- Sesión con dos JWT HS256 (Nimbus): token de acceso de 1 hora y token de renovación de 1
  semana, distinguidos por el claim `token_type` (`access` o `refresh`). El filtro de recursos
  solo acepta tokens de acceso; renovar emite solo un token de acceso nuevo y no extiende el
  token de renovación. La vigencia se valida sin tolerancia de reloj.
- El usuario autenticado se obtiene del contexto de Spring Security, nunca del cuerpo, la ruta
  ni los parámetros de la petición.
- Contraseñas con `PasswordEncoder` (BCrypt), guardadas en la columna `password_hash`.
- Credenciales y secretos (`DB_*`, `JWT_SECRET`) por variables de entorno o `.env` (ver
  "Configuración"). Nunca valores reales en el repositorio.

## Pruebas

- Pruebas en `src/test/java` con el mismo paquete que la clase que prueban, sufijo `Test`.
- `service`: pruebas unitarias con JUnit 5 y Mockito.
- `controller`: `@WebMvcTest` con el `service` simulado.
- `persistence`: `@DataJpaTest` con `@AutoConfigureTestDatabase(replace = NONE)` y
  `@ActiveProfiles("test")` (PostgreSQL local, base o esquema de pruebas).
- Integración de punta a punta: `@SpringBootTest` + `@ActiveProfiles("test")` contra el
  PostgreSQL 18 local (base `mi_bolsillo_test` o esquema `pruebas`, sin contenedores). Si
  limpian datos, usan `support/persistence/DatabaseCleaner`, que se niega a borrar fuera de
  ellos.
- Las pruebas de `service`, `controller` y de configuración no necesitan base de datos.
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
