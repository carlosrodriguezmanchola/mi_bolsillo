# Data Model: Registro e inicio de sesión de usuarios

**Feature**: `001-user-auth` | **Fuente**: `docs/MER/MER_mi_bolsillo.puml` (entidad `usuario`) y
constitución, principio VI.

## Entidad `User` → tabla `users`

Único dato persistido de esta spec. La sesión (tokens) no se almacena.

| Campo Java | Columna | Tipo SQL | Restricciones | Origen en el MER |
|---|---|---|---|---|
| `id` (`Long`) | `id` | `bigint` | PK, `GenerationType.IDENTITY` | `id` |
| `name` (`String`) | `name` | `varchar(100)` | `NOT NULL` | `nombre` |
| `email` (`String`) | `email` | `varchar(150)` | `NOT NULL`, único (`uk_users_email`) | `email` |
| `passwordHash` (`String`) | `password_hash` | `varchar(255)` | `NOT NULL` | `clave` |

- `password_hash` guarda el hash BCrypt (60 caracteres hoy). Se declara `length = 255` como en el MER, para admitir otro algoritmo adaptativo sin cambiar el esquema.
- `email` se guarda **normalizado**: sin espacios al inicio o al final y en minúsculas. La
  restricción única sobre la columna ya cubre las variantes de mayúsculas (SC-002).
- `name` no es único; puede repetirse entre usuarios.
- Anotaciones obligatorias (principio VI): `@Table(name = "users", uniqueConstraints = ...)` y
  `@Column(name = "...")` en cada campo. Constructor sin argumentos `protected` para JPA.
- Sin relaciones en esta spec. Las entidades de categorías, ingresos y gastos añadirán
  `user_id` hacia `users.id` en specs posteriores.

### Reglas de validación (en el DTO de entrada, no en la entidad)

| Campo | Regla | Mensaje (español) |
|---|---|---|
| `name` | no vacío, ≤ 100 caracteres | "El nombre es obligatorio" / "El nombre no puede superar los 100 caracteres" |
| `email` | no vacío, formato válido, ≤ 150 caracteres; se recortan los espacios | "El email es obligatorio" / "El email no tiene un formato válido" / "El email no puede superar los 150 caracteres" |
| `password` (registro) | 8 a 72 caracteres y ≤ 72 bytes UTF-8 | "La clave debe tener entre 8 y 72 caracteres" |
| `password` (login) | no vacío | "La clave es obligatoria" |
| `refreshToken` | no vacío | "El token de renovación es obligatorio" |

### Transiciones de estado

`User` solo se crea (registro). No hay edición, baja ni cambio de clave en esta spec.

## Consultas en `persistence` (`UserRepository`)

| Método | Uso |
|---|---|
| `boolean existsByEmail(String email)` | Rechazo rápido de un email repetido al registrar. |
| `Optional<User> findByEmail(String email)` | Inicio de sesión. |
| `Optional<User> findById(Long id)` | (heredado de `JpaRepository`) Renovación: comprobar que el usuario sigue existiendo. |

Estas consultas no filtran por `user_id` porque `User` es la entidad dueña de los demás datos,
no un dato que pertenezca a otro usuario (principio IV).

## Sesión (objeto efímero, no persistido)

Dos JWT firmados con HS256 que comparten el `sub` = `User.id`.

| Claim | Token de acceso | Token de renovación |
|---|---|---|
| `sub` | id del usuario (texto) | id del usuario (texto) |
| `token_type` | `access` | `refresh` |
| `iat` | instante de emisión | instante del inicio de sesión |
| `exp` | `iat` + 1 hora | `iat` + 7 días; **no cambia** al renovar |

Vigencias en `app.security.jwt.access-token-ttl=PT1H` y `refresh-token-ttl=P7D` (valores de
la spec con valor por defecto en `application.properties`, no variables de entorno).

## DTOs (capa `dto`, `record`)

| Módulo | Record | Campos |
|---|---|---|
| `auth` | `RegisterRequest` | `name`, `email`, `password` |
| `auth` | `LoginRequest` | `email`, `password` |
| `auth` | `RefreshRequest` | `refreshToken` |
| `auth` | `LoginResponse` | `accessToken`, `refreshToken`, `tokenType`, `accessTokenExpiresIn`, `refreshTokenExpiresIn` |
| `auth` | `RefreshResponse` | `accessToken`, `tokenType`, `accessTokenExpiresIn` |
| `user` | `UserResponse` | `id`, `name`, `email` (con `UserResponse.from(User)`) |

Ningún DTO de salida contiene `password` ni `passwordHash`. La forma exacta está en
`contracts/openapi.yaml`.
