# Mi Bolsillo

Aplicación de finanzas personales para registrar ingresos y gastos, organizarlos por categorías y
controlar el presupuesto de cada categoría de gasto.

El repositorio es un monorepo que reúne la API, los clientes web y móvil, el contrato de la API y
la documentación. El desarrollo sigue *Spec-Driven Development* con Spec Kit: cada funcionalidad
se especifica y planifica antes de programarse.

## Qué hace

La API ya permite:

- **Cuenta y sesión:** registrarse, iniciar sesión y renovar la sesión.
- **Categorías:** crear, consultar y modificar categorías de ingreso o de gasto, cada una con su
  logo. Las de gasto admiten un límite de presupuesto opcional.
- **Subcategorías:** dividir una categoría en subcategorías.
- **Ingresos y gastos:** registrarlos, consultarlos y modificarlos con descripción, valor, fecha y
  hora, categoría, subcategoría opcional y método de pago o de recepción.
- **Historial mensual:** listar los ingresos o los gastos de un mes, paginados y del más reciente
  al más antiguo. Por defecto muestra el mes actual.
- **Presupuesto:** consultar cuánto se ha gastado de una categoría en un mes y recibir una alerta
  al superar su límite.

Cada usuario solo puede ver y usar sus propios datos.

La web ya tiene las pantallas de estas funciones. Todavía no hay pantallas en el móvil, ni
consulta del balance, ni borrado de registros.

## Carpetas del proyecto

| Carpeta | Para qué sirve | Estado |
|---|---|---|
| [`backend-mi-bolsillo/`](backend-mi-bolsillo/) | API REST con la lógica de negocio y la base de datos | En funcionamiento |
| [`web/`](web/) | Cliente web | Pantallas de sesión, categorías, ingresos, gastos, historial y presupuesto |
| [`mobile/`](mobile/) | Aplicación móvil | Proyecto base, sin pantallas propias |
| [`contracts/`](contracts/) | Contrato de la API | Cubre las funciones de la lista anterior |
| [`packages/api-client/`](packages/api-client/) | Tipos de la API generados desde el contrato | Los usa la web |
| [`docs/`](docs/) | Casos de uso y modelo entidad-relación | Documentación |
| [`specs/`](specs/) | Especificación, plan y tareas de cada funcionalidad | Documentación |

### `backend-mi-bolsillo/`

API REST hecha con Java 25, Spring Boot 4.2, Spring Security (tokens JWT), Spring Data JPA,
PostgreSQL 18 y Maven.

El código está en `src/main/java/com/mibolsillo/backend/`, organizado por módulo:

| Paquete | Funcionalidad |
|---|---|
| `auth` | Registro, inicio de sesión y renovación de la sesión |
| `user` | Cuentas de usuario |
| `category` | Categorías y subcategorías |
| `income` | Ingresos y su historial mensual |
| `expense` | Gastos, su historial mensual y el presupuesto por categoría |
| `balance` | Totales de ingresos y gastos de un mes, saldo del mes y saldo acumulado |
| `shared` | Lógica común entre módulos: paginación, filtro por mes y modificaciones parciales |
| `common` | Manejo de errores y validaciones propias |
| `config` | Configuración de seguridad y de zona horaria |

Los módulos de negocio se dividen en capas: `controller` (endpoints), `dto` (datos de entrada y
salida), `service` (reglas de negocio), `persistence` (consultas) y `model` (entidades). Las
pruebas están en `src/test/java/`.

Rutas principales, todas bajo `/api/v1`:

| Ruta | Uso |
|---|---|
| `/auth/register`, `/auth/login`, `/auth/refresh` | Cuenta y sesión (las únicas públicas) |
| `/categories` | Categorías |
| `/categories/{categoryId}/subcategories` | Subcategorías |
| `/categories/{categoryId}/budget` | Consumo del presupuesto en un mes |
| `/incomes` | Ingresos |
| `/expenses` | Gastos |
| `/balance` | Totales y saldos de un mes (el del mes y el acumulado) |

Para ejecutarla hacen falta JDK 25, PostgreSQL 18 con la base de datos creada y un archivo `.env`
copiado de [`.env.example`](backend-mi-bolsillo/.env.example) con tus valores. Después, dentro de
la carpeta:

```powershell
.\mvnw spring-boot:run    # levanta la API en el puerto SERVER_PORT
.\mvnw test               # ejecuta las pruebas
```

Las pruebas borran y recrean sus tablas, así que necesitan una base o un esquema aparte. La
configuración completa está en [`backend-mi-bolsillo/CLAUDE.md`](backend-mi-bolsillo/CLAUDE.md).

### `web/`

Cliente web con Next.js 16, React 19, TypeScript y Tailwind CSS 4. Tiene las pantallas de registro,
inicio de sesión, una página de inicio con la línea de tiempo del mes (ingresos y gastos por día,
con su saldo del mes y acumulado), categorías y subcategorías, ingresos y gastos, historial
mensual y presupuesto.
Necesita un archivo `web/.env` con `API_BASE_URL` (copia `web/.env.example`). Más detalles en
[`web/README.md`](web/README.md).

```powershell
cd web
npm install
copy .env.example .env
npm run dev
```

### `mobile/`

Aplicación móvil con React Native 0.88, Expo SDK 58 y TypeScript. Por ahora conserva la pantalla
inicial que genera Expo.

```powershell
npm install
npm start
```

### `contracts/`

[`openapi.yaml`](contracts/openapi.yaml) define las rutas, los datos y los errores de la API. Es la
fuente de verdad: un cambio en la API se hace primero aquí. De este archivo se generan los tipos
que usa la web, en [`packages/api-client/`](packages/api-client/). El móvil todavía no los usa.

### `docs/`

Los diagramas están en PlantUML.

**Casos de uso** (`docs/casos_de_uso/`):

| Código | Caso de uso | Archivo |
|---|---|---|
| CU-01 | El usuario registra un ingreso | [CU-01_registrar_ingreso.puml](docs/casos_de_uso/CU-01_registrar_ingreso.puml) |
| CU-02 | El usuario registra un gasto | [CU-02_registrar_gasto.puml](docs/casos_de_uso/CU-02_registrar_gasto.puml) |
| CU-03 | El usuario registra una categoría | [CU-03_registrar_categoria.puml](docs/casos_de_uso/CU-03_registrar_categoria.puml) |
| CU-04 | El usuario inicia sesión | [CU-04_iniciar_sesion.puml](docs/casos_de_uso/CU-04_iniciar_sesion.puml) |
| CU-05 | El usuario se registra | [CU-05_registrarse.puml](docs/casos_de_uso/CU-05_registrarse.puml) |

Cada archivo incluye el diagrama y una nota con actor, precondición, flujo principal, flujos
alternos y postcondición.

**Modelo entidad-relación (MER):** [MER_mi_bolsillo.puml](docs/MER/MER_mi_bolsillo.puml), con
usuario, categoría, subcategoría, ingreso y gasto.

**Cómo ver los diagramas:**

- **VS Code:** instalar la extensión *PlantUML* y presionar `Alt + D` con el archivo abierto.
- **En línea:** copiar el contenido del archivo en <https://www.plantuml.com/plantuml>.

### `specs/`

Una carpeta por funcionalidad, con su especificación (`spec.md`), plan (`plan.md`), modelo de
datos, guía de validación (`quickstart.md`) y tareas (`tasks.md`).

| Funcionalidad | Contenido | Tareas |
|---|---|---|
| [001-user-auth](specs/001-user-auth/) | Registro, inicio de sesión y renovación de la sesión | Quedan algunas pendientes |
| [002-categories-transactions](specs/002-categories-transactions/) | Categorías, ingresos, gastos y presupuesto | Completadas |
| [004-web-home-timeline](specs/004-web-home-timeline/) | Página de inicio con la línea de tiempo del mes, saldos y fecha de registro | En curso |

## Herramientas de desarrollo

| Ruta | Para qué sirve |
|---|---|
| `.specify/` | Plantillas y scripts de Spec Kit, y la [constitución](.specify/memory/constitution.md) del proyecto |
| `.claude/` | Configuración de Claude Code, con un control de los mensajes de commit |
| `skills-lock.json` | Lista de las skills de agentes usadas; las carpetas donde se instalan no se versionan |
| `.gitignore` | Único para todo el repositorio |

## Flujo de trabajo

1. Cada funcionalidad nueva pasa por `/speckit-specify`, `/speckit-plan`, `/speckit-tasks` y
   `/speckit-implement`.
2. Cada cambio se hace en una rama creada a partir de `dev` y se integra en `dev`.
3. Los commits siguen *Conventional Commits* y se escriben en español.

Las reglas completas están en la [constitución](.specify/memory/constitution.md).
