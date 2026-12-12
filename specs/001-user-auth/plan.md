# Implementation Plan: Registro e inicio de sesión de usuarios

**Branch**: `feat/001-user-auth` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-user-auth/spec.md`

**Casos de uso de origen**: CU-05 "El usuario se registra" y CU-04 "El usuario inicia sesión".

## Summary

Se construyen en `backend-mi-bolsillo/` los módulos `user` y `auth` (capas `controller`,
`dto`, `service`, `persistence`, `model`) con tres endpoints públicos bajo `/api/v1/auth`
(`register`, `login`, `refresh`) y seguridad Bearer para todo lo demás. La sesión son dos JWT
HS256 emitidos y verificados con Nimbus (vía `spring-boot-starter-security-oauth2-resource-server`, sin
librerías de terceros): token de acceso de 1 hora y token de renovación de 1 semana,
distinguidos por el claim `token_type`; renovar solo emite un token de acceso nuevo, así que el
token de renovación nunca extiende su vigencia. Las contraseñas se guardan con BCrypt en
`users.password_hash`. La configuración se lee de `backend-mi-bolsillo/.env` mediante
`spring.config.import`, con plantilla `.env.example` versionada. El contrato se define primero
en `contracts/openapi.yaml`. Las pruebas usan JUnit 5, Mockito, `@WebMvcTest` y una base de datos
de pruebas en el PostgreSQL 18 local (sin contenedores por ahora). Detalle de decisiones en [research.md](research.md).

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.2.0 (Spring Framework 7, Spring Security 7.2, Hibernate Validator 9.1, Jackson 3)

**Primary Dependencies**: ya en el `pom.xml`: `spring-boot-starter-webmvc`, `-data-jpa`, `-security`, `postgresql`. Se agregan (justificadas en [research.md](research.md#r2-dependencias-nuevas-claudemd-exige-justificarlas)): `spring-boot-starter-validation` y `spring-boot-starter-security-oauth2-resource-server`. Sin Testcontainers, Lombok, MapStruct ni librerías JWT de terceros.

**Storage**: PostgreSQL 18 local (sin contenedores); esquema generado por las entidades JPA (`ddl-auto=update`, ver research R8). Una tabla: `users`.

**Testing**: JUnit 5 + Mockito (`service`), `@WebMvcTest` (`controller`), `@DataJpaTest` (`persistence`) y `@SpringBootTest` + MockMvc (integración), estas dos contra una base de datos de pruebas (`mi_bolsillo_test`) en el PostgreSQL 18 local.

**Target Platform**: servidor JVM (API REST); desarrollo en Windows con PostgreSQL 18 instalado localmente; sin Docker.

**Project Type**: web-service (solo backend; web y mobile quedan fuera de esta spec).

**Performance Goals**: sin metas formales. Registro e inicio de sesión en menos de 1 minuto de interacción humana (SC-001); BCrypt con costo por defecto (10).

**Constraints**: JWT HS256 con clave de ≥ 32 bytes; tolerancia de reloj 0 s para rechazar tokens vencidos; ninguna clave ni token en registros ni respuestas; configuración solo desde `.env` o variables de entorno; mensajes de error al usuario en español.

**Scale/Scope**: 3 endpoints, 1 entidad, 2 módulos. Sin revocación de tokens, cierre de sesión, recuperación de clave ni verificación de email (fuera de alcance según la spec).

## Constitution Check

*GATE: debe pasar antes de la Fase 0 y se revalida tras la Fase 1.*

| Principio | Cumple | Evidencia |
|---|---|---|
| I. Monorepo y Spec-Driven | ✅ | Spec en `specs/001-user-auth/` cita CU-05 y CU-04; sin segunda instalación de Spec Kit. |
| II. Contrato como fuente de verdad | ✅ | `contracts/openapi.yaml` escrito antes que el código; las tareas siguen contrato → backend. Clientes web/mobile no existen aún (fuera de alcance). |
| III. Capas por módulo | ✅ | `user/` y `auth/` con `controller → service → persistence → model`; `auth` usa `user` solo vía `UserService`; ningún controlador devuelve entidades; SQL/JPA solo en `persistence`. Seguridad y errores en `config/` y `common/`. |
| IV. Seguridad y aislamiento | ✅ | BCrypt en `password_hash`; endpoints privados por defecto, solo los tres de `auth` son públicos; secretos en `.env` no versionado; usuario autenticado desde el `Jwt`. Sin datos de otros usuarios en esta spec. |
| V. Pruebas y contrato | ⚠️ Parcial | Pruebas unitarias e integración con PostgreSQL real (local, v18): sí. Validación automática de respuestas contra el OpenAPI: no (ver Complejidad). |
| VI. Idioma y nombres | ✅ | Código, rutas y DTO en inglés; comentarios y Javadoc en español; mensajes al usuario en español; `users`, `name`, `password_hash`, `@Table`/`@Column` explícitos. |
| VII. Simplicidad | ✅ | Cada dependencia nueva está justificada; sin Flyway, Lombok, MapStruct ni `/me`; sin `jti`/`iss`. |

**Resultado**: pasa con una desviación justificada. Revalidado tras la Fase 1: sin cambios;
el diseño (`data-model.md`, `contracts/openapi.yaml`) respeta las convenciones de nombres del
MER y no introdujo capas ni dependencias adicionales.

## Project Structure

### Documentation (this feature)

```text
specs/001-user-auth/
├── plan.md              # Este archivo
├── research.md          # Fase 0: decisiones y justificación de dependencias
├── data-model.md        # Fase 1: entidad User, validaciones, claims de los tokens, DTOs
├── quickstart.md        # Fase 1: guía de validación de punta a punta
├── contracts/
│   └── README.md        # Apunta al contrato canónico en /contracts/openapi.yaml
└── tasks.md             # Fase 2 (/speckit-tasks; no lo crea este comando)
```

### Source Code (repository root)

```text
contracts/
└── openapi.yaml                      # Contrato canónico (constitución, principio II)

backend-mi-bolsillo/
├── .env.example                      # NUEVO, versionado: plantilla sin secretos
├── .env                              # local, NO versionado (ya ignorado por el .gitignore raíz)
├── CLAUDE.md                         # se actualiza: variables DB_* y sección de configuración
├── pom.xml                           # + validation, oauth2-resource-server
└── src/
    ├── main/
    │   ├── java/com/mibolsillo/backend/
    │   │   ├── BackendMiBolsilloApplication.java
    │   │   ├── config/
    │   │   │   ├── SecurityConfig.java            # filtros, rutas públicas, PasswordEncoder
    │   │   │   ├── JwtConfig.java                 # clave, JwtEncoder, decodificador de acceso, RefreshTokenDecoder, Clock
    │   │   │   ├── TokenType.java                 # enum access/refresh y nombre del claim token_type
    │   │   │   ├── JwtProperties.java             # record @ConfigurationProperties validado
    │   │   │   └── ProblemDetailAuthenticationEntryPoint.java   # 401 JSON en español
    │   │   ├── common/
    │   │   │   ├── GlobalExceptionHandler.java    # @RestControllerAdvice → ProblemDetail
    │   │   │   └── exception/{EmailAlreadyRegisteredException,InvalidCredentialsException,InvalidTokenException}.java
    │   │   ├── user/
    │   │   │   ├── dto/UserResponse.java
    │   │   │   ├── service/UserService.java       # register, findByEmail, findById
    │   │   │   ├── persistence/UserRepository.java
    │   │   │   └── model/User.java
    │   │   └── auth/
    │   │       ├── controller/AuthController.java
    │   │       ├── dto/{RegisterRequest,LoginRequest,RefreshRequest,LoginResponse,RefreshResponse}.java
    │   │       └── service/
    │   │           ├── AuthService.java           # register (delega), login, refresh
    │   │           └── TokenService.java          # emite y valida JWT
    │   └── resources/application.properties       # import de .env, datasource, jwt, jpa
    └── test/
        ├── java/com/mibolsillo/backend/
        │   ├── user/service/UserServiceTest.java
        │   ├── user/persistence/UserRepositoryTest.java          # @DataJpaTest (PostgreSQL local)
        │   ├── auth/service/{AuthServiceTest,TokenServiceTest}.java
        │   ├── auth/controller/AuthControllerTest.java           # @WebMvcTest
        │   ├── auth/AuthFlowIntegrationTest.java                 # @SpringBootTest (PostgreSQL local)
        │   └── config/{JwtConfigTest,JwtPropertiesTest}.java
        └── resources/application-test.properties
```

**Structure Decision**: proyecto web-service único dentro de `backend-mi-bolsillo/`, con la
estructura "módulo → capa" de la constitución (principio III). Los módulos `category`,
`income` y `expense` no se crean. `BackendMiBolsilloApplicationTests.contextLoads` (existente,
falla hoy por falta de datasource) se actualiza para usar el perfil `test` y la base de pruebas local.

## Complexity Tracking

| Violación | Por qué se necesita | Alternativa más simple rechazada porque |
|---|---|---|
| Principio V: las respuestas no se validan automáticamente contra `contracts/openapi.yaml` | No existe CI ni se pidió una librería de validación; `swagger-request-validator` es un tercero cuya compatibilidad con Spring Framework 7 y Jackson 3 no está verificada. Las pruebas afirman estado, tipo de contenido y campos exactos de cada respuesta del contrato. | Añadir la librería ahora: suma una dependencia y un riesgo de compatibilidad sin que lo pida la solicitud (principio VII). Se retomará en la spec que introduzca CI. |
| `CLAUDE.md` del backend menciona `${DB_URL}`; este plan usa `DB_NAME`, `DB_HOST` y `DB_PORT` | La solicitud fija esas variables y la URL JDBC se construye con ellas. | Mantener `DB_URL`: contradice la solicitud. Se actualiza `CLAUDE.md` en el mismo cambio (no contradice la constitución). |
| `ddl-auto=update` sin herramienta de migraciones | La constitución dice que las entidades generan el esquema y solo hay una tabla. | Flyway/Liquibase: dependencia nueva sin necesidad hoy. Deberá resolverse antes del primer despliegue con datos reales. |
