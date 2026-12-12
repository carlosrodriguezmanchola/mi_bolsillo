# Implementation Plan: Categorías, ingresos y gastos

**Branch**: `feat/002-categories-transactions` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-categories-transactions/spec.md`

**Casos de uso de origen**: CU-01 "Registrar ingreso", CU-02 "Registrar gasto" y CU-03
"Registrar categoría".

## Summary

Se construyen en `backend-mi-bolsillo/` los módulos `category` (categorías y subcategorías),
`income` y `expense` (con el consumo del presupuesto), con capas `controller`, `dto`,
`service`, `persistence` y `model`, y el paquete `shared` con la paginación propia
(`PageResponse<T>`), el filtro por mes, el `PATCH` tipo merge patch, el usuario actual y la
lectura estricta de la fecha. Son 21 operaciones (GET, POST, PUT y PATCH) definidas primero en
`contracts/openapi.yaml`. Toda consulta filtra por el usuario del token. No se adopta una base
genérica de controladores: el ahorro neto estimado es nulo
([research R14](research.md#r14-fábrica-o-base-genérica-para-get-post-put-y-patch)). Sin
dependencias nuevas. Detalle de decisiones en [research.md](research.md).

## Technical Context

**Language/Version**: Java 25, Spring Boot 4.2.0 (Hibernate 7.4, Jakarta Persistence 3.2, Jackson 3.1)

**Primary Dependencies**: las ya presentes en `pom.xml` (`webmvc`, `data-jpa`, `security`, `validation`, `security-oauth2-resource-server`, `postgresql`). Ninguna nueva.

**Storage**: PostgreSQL 18 local; esquema generado por las entidades (`ddl-auto=update`). Cuatro tablas nuevas: `categories`, `subcategories`, `incomes`, `expenses` ([data-model.md](data-model.md)).

**Testing**: JUnit 5 + Mockito (`service`, `shared`), `@WebMvcTest` (`controller`), `@DataJpaTest` (`persistence`) y `@SpringBootTest` + MockMvc (integración); estas dos contra el PostgreSQL local, en el esquema `pruebas` de la base `mi_bolsillo` (decisión del 2026-12-03), sin contenedores.

**Target Platform**: servidor JVM (API REST); desarrollo en Windows.

**Project Type**: web-service (solo backend).

**Performance Goals**: cada página del historial en menos de 2 s con 1.000 movimientos en el mes (SC-005).

**Constraints**: dinero solo en `BigDecimal` (también al leer JSON); fecha y hora sin zona, truncada a segundos; zona de la aplicación `America/Bogota` configurable (`APP_TIME_ZONE`); `page` desde 0, `size` 20 por defecto y 100 máximo; mensajes en español.

**Scale/Scope**: 21 operaciones, 4 entidades, 3 módulos y `shared`. Uso personal: decenas de categorías y miles de movimientos por usuario. Sin borrado, totales ni balance.

## Constitution Check

*GATE: debe pasar antes de la Fase 0 y se revalida tras la Fase 1.*

| Principio | Cumple | Evidencia |
|---|---|---|
| I. Monorepo y Spec-Driven | ✅ | Spec en `specs/002-categories-transactions/` que cita CU-01, CU-02 y CU-03. |
| II. Contrato como fuente de verdad | ✅ | `contracts/openapi.yaml` 1.1.0 escrito antes que el código; cambio aditivo. Clientes web/mobile fuera de alcance. |
| III. Capas por módulo y `shared` | ✅ | Tres módulos por capas; `income` y `expense` usan `category` y `user` solo por sus servicios; sin ciclos. `shared` no depende de módulos de negocio ni define entidades, y no necesita `persistence/`. `BigDecimal(12,2)`, `icon` VARCHAR(255), `transaction_date` TIMESTAMP(0) con truncado. Los `@ManyToOne` entre módulos son el mapeo de llaves foráneas que pide `CLAUDE.md`; las búsquedas, la comprobación de dueño y los bloqueos sobre datos de otro módulo pasan por su servicio. |
| IV. Seguridad y aislamiento | ✅ | Endpoints privados por defecto (`SecurityConfig` no cambia); `userId` del `sub` del token hasta el repositorio; recurso ajeno = inexistente. |
| V. Pruebas y contrato | ⚠️ Parcial | Unitarias e integración con PostgreSQL real: sí. Validación automática de respuestas contra el OpenAPI en CI: no (ver Complejidad). |
| VI. Idioma y nombres | ✅ | Código y rutas en inglés, comentarios y mensajes en español, tablas y columnas según la tabla de equivalencias. |
| VII. Simplicidad | ✅ | Sin dependencias nuevas ni base genérica; cada pieza de `shared` tiene al menos dos usos o resuelve una regla transversal. |

**Resultado**: pasa con una desviación justificada. Revalidado tras la Fase 1: el diseño añade
la columna técnica `name_key` (research R10), que se reflejará en el MER en esta misma rama; no
introduce capas ni dependencias.

## Project Structure

### Documentation (this feature)

```text
specs/002-categories-transactions/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/README.md      # apunta a /contracts/openapi.yaml
├── checklists/requirements.md
└── tasks.md                 # lo crea /speckit-tasks
```

### Source Code (repository root)

```text
contracts/openapi.yaml                       # 1.1.0

backend-mi-bolsillo/
├── .env.example                             # + APP_TIME_ZONE
├── CLAUDE.md                                # + shared/ y APP_TIME_ZONE
└── src/
    ├── main/java/com/mibolsillo/backend/
    │   ├── config/
    │   │   ├── TimeProperties.java          # app.time-zone (ZoneId)
    │   │   └── TimeConfig.java              # registra TimeProperties
    │   ├── common/
    │   │   ├── GlobalExceptionHandler.java  # 404, 409, 422 y mensajes en español
    │   │   └── exception/                   # ResourceNotFound, DuplicateName,
    │   │                                    # BusinessRule, InvalidFields
    │   ├── shared/
    │   │   ├── controller/CurrentUser.java
    │   │   ├── dto/PageResponse.java
    │   │   ├── dto/StrictLocalDateTimeDeserializer.java
    │   │   └── service/                     # MergePatcher, PageRequests,
    │   │                                    # MonthRange, CurrentMonth
    │   ├── user/service/UserService.java    # + obtener el usuario autenticado
    │   ├── category/
    │   │   ├── controller/                  # CategoryController, SubcategoryController
    │   │   ├── dto/                         # peticiones y respuestas
    │   │   ├── service/                     # CategoryService, SubcategoryService
    │   │   ├── persistence/                 # CategoryRepository, SubcategoryRepository
    │   │   └── model/                       # Category, Subcategory, CategoryType
    │   ├── income/
    │   │   ├── controller/IncomeController.java
    │   │   ├── dto/
    │   │   ├── service/IncomeService.java
    │   │   ├── persistence/IncomeRepository.java
    │   │   └── model/Income.java
    │   └── expense/
    │       ├── controller/                  # ExpenseController, CategoryBudgetController
    │       ├── dto/                         # incluye BudgetStatus
    │       ├── service/                     # ExpenseService, BudgetService
    │       ├── persistence/ExpenseRepository.java
    │       └── model/Expense.java
    ├── main/resources/application.properties # app.time-zone y opciones de Jackson (R6)
    └── test/java/com/mibolsillo/backend/
        ├── support/                         # limpieza de la base de pruebas
        ├── shared/  category/  income/  expense/
        └── auth/AuthFlowIntegrationTest.java # usa la limpieza en orden

docs/MER/MER_mi_bolsillo.puml                # + nombre_clave en categoria y subcategoria
```

**Structure Decision**: se mantiene la organización por módulo y capa de 001. `shared` se
subdivide solo en `controller`, `dto` y `service`.

## Orden de construcción

1. Contrato (hecho en este plan).
2. Base: excepciones y manejador de errores, configuración de zona y Jackson, `shared`,
   limpieza de pruebas.
3. `category`: categorías (US1) y después subcategorías (US5).
4. `expense` (US2) e `income` (US3).
5. Historial (US4) y presupuesto (US6).
6. Documentos: MER, `.env.example`, `CLAUDE.md` y recorrido de [quickstart.md](quickstart.md).

Antes de crear o modificar Java se invoca la skill `java-springboot` (`CLAUDE.md` del backend).

## Riesgos y pendientes heredados

- Una sola base, `mi_bolsillo`, para desarrollo y pruebas (decisión del 2026-12-03): las
  pruebas usan el esquema `pruebas` con `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas` en
  el `.env` local. Sin `currentSchema`, `create-drop` borraría las tablas de desarrollo. T003
  de 001 sigue sin marcar.
- La traducción de los errores de la clase base (research R11) cubre la tarea T060 de 001.
- `spring.jackson.deserialization.accept-float-as-int=false` y `secondPrecision = 0` se
  confirman con sus pruebas (research R6 y R8).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| V: sin validación automática de respuestas contra el OpenAPI en CI | No hay CI en el repositorio todavía; es la misma desviación de 001 | Añadir una librería de validación y un flujo de CI excede esta funcionalidad; las pruebas de controlador e integración comprueban los campos del contrato |
