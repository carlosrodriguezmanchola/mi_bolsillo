# Mi Bolsillo Constitution

## Core Principles

### I. Monorepo y Spec-Driven Development
El repositorio es un único monorepo con una sola instalación de Spec Kit en la raíz.
Toda funcionalidad nueva MUST pasar por `/speckit-specify` → `/speckit-plan` →
`/speckit-tasks` → `/speckit-implement` antes de escribir código. Una funcionalidad es una
spec en `specs/NNN-nombre/` y sus tareas cubren todas las capas que toca (contrato, backend,
web, mobile). No se crean instalaciones de Spec Kit dentro de `backend-*`, `web/` ni `mobile/`.
Los casos de uso (`docs/casos_de_uso/`) y el MER (`docs/MER/`) son la fuente de los requisitos
de negocio y del modelo de datos; una spec MUST citar el caso de uso que implementa.

### II. Contrato de API como fuente de verdad
La forma de la API (rutas, DTOs, códigos de error) se define primero en
`contracts/openapi.yaml`. Backend y clientes MUST ajustarse a ese contrato; los tipos y el
cliente de API de web y mobile se generan desde él y NO se escriben a mano. Todo cambio de
API sigue el orden: contrato → backend → regenerar cliente → web y mobile. Un cambio que rompe
el contrato existente MUST declararse en la spec y versionarse.

### III. Backend: arquitectura por capas organizada por módulo
El backend (`backend-mi-bolsillo/`, Java 25, Spring Boot 4.2, paquete base
`com.mibolsillo.backend`) se organiza primero por módulo de negocio y dentro de cada módulo por
capa. Cada módulo MUST seguir esta estructura:

```text
com.mibolsillo.backend.<module>/
├── controller/    endpoints REST; reciben y devuelven solo DTOs, sin lógica de negocio
├── dto/           objetos de entrada y salida de la API (records cuando sea posible)
├── service/       lógica de negocio y transacciones
├── persistence/   todo el acceso a la base de datos: repositorios y consultas
└── model/         entidades JPA; definen las tablas de la base de datos
```

La capa `persistence/` es el único lugar donde se consulta o modifica la base de datos. Ahí
viven todas las consultas, se escriban como SQL nativo (`@Query(nativeQuery = true)`), como
JPQL, o con código Java (métodos derivados de Spring Data, `Specification`, Criteria API o
`JdbcTemplate`). Ninguna otra capa MUST contener SQL, JPQL, `EntityManager` ni
`JdbcTemplate`; el `service` pide los datos llamando a métodos de `persistence/`.

Ejemplos de módulo: `user`, `auth`, `category`, `income`, `expense`. Las dependencias van en
un solo sentido: `controller` → `service` → `persistence` → `model`. Un controlador MUST NOT
usar un repositorio directamente ni exponer una entidad. Un módulo usa otro solo a través de
su `service`. Lo transversal (seguridad, manejo global de errores, configuración) vive en
`com.mibolsillo.backend.common` o `com.mibolsillo.backend.config`.

La lógica reutilizable entre módulos (paginación, filtro por mes y utilidades genéricas de
endpoints) MUST vivir en `com.mibolsillo.backend.shared` y no duplicarse en cada módulo.
`shared` no es un módulo de negocio: cualquier módulo puede usarlo, y `shared` MUST NOT
depender de ningún módulo de negocio ni definir entidades. Se subdivide solo en las capas que
necesite y respeta sus reglas; en particular, todo código de consulta compartido vive en
`shared/persistence/`.

Las entidades de `model/` generan el esquema de la base de datos. Todo valor monetario MUST
usar `BigDecimal` con escala 2 (`precision = 12, scale = 2`); `float` y `double` están
prohibidos para dinero. El logo de categorías y subcategorías MUST guardarse en la columna
`icon` como `VARCHAR(255)`. Ingresos y gastos MUST guardar fecha y hora en la columna
`transaction_date` como `TIMESTAMP(0)`, sin milisegundos; el backend MUST truncar (no
redondear) las fracciones de segundo antes de guardar, para que un movimiento no cambie de
día ni de mes.

### IV. Seguridad y aislamiento de datos por usuario (NON-NEGOTIABLE)
Cada income, expense, category y subcategory pertenece a un user. Toda consulta y operación de
escritura MUST filtrarse por el usuario autenticado; ningún endpoint devuelve o modifica datos
de otro usuario. Las contraseñas se almacenan solo con un hash adaptativo (BCrypt o Argon2) en
la columna `password_hash`, nunca en texto plano ni en logs. Los endpoints son privados por
defecto; solo registro e inicio de sesión son públicos. Secretos y credenciales de base de
datos viven en variables de entorno, nunca en el repositorio.

### V. Pruebas y verificación del contrato
Cada spec define escenarios de aceptación que se convierten en pruebas. El backend MUST tener
pruebas unitarias de la lógica de negocio y pruebas de integración de los endpoints
(Spring Boot test con PostgreSQL real vía Testcontainers o equivalente). Las respuestas del
backend se validan contra `contracts/openapi.yaml` en CI. Web y mobile MUST compilar sin
errores de tipos tras regenerar el cliente. Una tarea no está terminada si sus pruebas no
pasan.

### VI. Idioma y convenciones de nombres (NON-NEGOTIABLE)
- **Código en inglés.** Clases, métodos, variables, paquetes, rutas de la API, campos de DTOs,
  componentes de React y archivos se nombran en inglés, en backend, web y mobile.
- **Comentarios en español.** Comentarios, Javadoc/JSDoc y mensajes de commit se escriben en
  español (los commits además siguen Conventional Commits, ver Flujo de Trabajo).
- **Base de datos en inglés y `snake_case`.** Tablas y columnas en inglés con `snake_case`. La
  llave primaria de cada tabla es `id`; las llaves foráneas son `<entidad>_id`
  (por ejemplo `user_id`, `category_id`). Las entidades JPA MUST declarar los nombres
  explícitamente con `@Table(name = "...")` y `@Column(name = "...")`.
- **Textos visibles al usuario en español.** Mensajes de la interfaz y mensajes de error que
  ve el usuario final van en español.
- Convenciones Java estándar: `PascalCase` para clases, `camelCase` para métodos y atributos,
  paquetes en minúsculas.

Equivalencia del MER (en español) con el modelo en código y base de datos:

| MER | Entidad Java | Tabla | Columnas que cambian de nombre |
|---|---|---|---|
| usuario | `User` | `users` | nombre → `name`, clave → `password_hash` |
| categoria | `Category` | `categories` | tipo → `type` (`INCOME`/`EXPENSE`), limite_presupuesto → `budget_limit`, icono → `icon` |
| subcategoria | `Subcategory` | `subcategories` | icono → `icon` |
| ingreso | `Income` | `incomes` | descripcion → `description`, valor → `amount`, fecha → `transaction_date`, metodo_recepcion → `receipt_method` |
| gasto | `Expense` | `expenses` | descripcion → `description`, valor → `amount`, fecha → `transaction_date`, metodo_pago → `payment_method` |

### VII. Simplicidad
Se construye lo que la spec pide y nada más (YAGNI). Añadir una dependencia o capa de
abstracción nueva requiere justificarla en el plan.

## Estructura y Stack

Estructura del monorepo (las carpetas marcadas "planificada" aún no existen y se crean cuando
una spec las necesite):

- `backend-mi-bolsillo/`: API REST, Java 25, Spring Boot 4.2, JPA, Spring Security,
  PostgreSQL, Maven.
- `web/`: Next.js 16 (App Router, TypeScript, Tailwind, `src/`), npm. Consume la API a través
  del cliente generado.
- `mobile/`: React Native 0.88 con Expo SDK 58 (TypeScript), npm. Consume la API a través del
  cliente generado.
- `contracts/openapi.yaml` (planificada): contrato de la API.
- `packages/api-client/` (planificada): tipos y cliente generados, compartidos por web y
  mobile.
- `docs/`: casos de uso y MER en PlantUML. Se actualizan cuando cambia el negocio o el modelo.

Cada carpeta de aplicación puede tener su propio `CLAUDE.md` con convenciones de su stack; no
puede contradecir esta constitución.

## Flujo de Trabajo y Calidad

- Toda modificación MUST hacerse en una rama nueva creada a partir de `dev` e integrarse en
  `dev`. La rama la crea Spec Kit o lleva el prefijo `feat/`, `fix/` o `chore/`; cada
  funcionalidad tiene su propia rama.
- Todos los commits MUST seguir Conventional Commits y escribirse en español:
  `<tipo>(<alcance opcional>): <descripción en español>`. Los tipos son las palabras clave
  estándar (`feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `build`, `ci`,
  `perf`); la descripción, el cuerpo y las notas van en español. El alcance indica la parte
  del monorepo o el módulo (`backend`, `web`, `mobile`, `contracts`, `docs`, `auth`,
  `expense`...). Ejemplo: `feat(backend): agregar registro de gastos por usuario`.
  Un cambio incompatible se marca con `!` o con `BREAKING CHANGE:` en el pie.
- Una funcionalidad que toca varias capas se entrega completa (contrato, backend y clientes
  afectados) o se parte en specs separadas con dependencias explícitas.
- Antes de integrar: pruebas del backend en verde, contrato validado y clientes compilando.
- Cambios al MER o a un caso de uso se hacen en `docs/` en el mismo cambio que los requiere.
- Existe un único `.gitignore` en la raíz del monorepo. No se crean `.gitignore` dentro de las
  subcarpetas; toda regla nueva se añade en la raíz con la ruta de la carpeta a la que aplica.
  Las skills de agentes (`.agents/`, `.claude/skills/`) no se versionan; solo
  `skills-lock.json`.

## Governance

Esta constitución prevalece sobre cualquier otra práctica del proyecto. Las enmiendas se
hacen con `/speckit-constitution`, se commitean en un cambio propio y explican el motivo.
El versionado es semántico: MAJOR para eliminar o redefinir un principio de forma
incompatible, MINOR para añadir un principio o ampliar guía de forma material, PATCH para
aclaraciones de redacción. Todo plan (`/speckit-plan`) MUST pasar la verificación de
constitución, y cualquier desviación se justifica por escrito en la sección de complejidad
del plan. Las revisiones de código verifican el cumplimiento de estos principios.

**Version**: 1.2.0 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-02
