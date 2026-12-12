# Quickstart: validar registro, inicio de sesión y renovación

**Feature**: `001-user-auth` | Contrato: [`contracts/openapi.yaml`](../../contracts/openapi.yaml) |
Modelo: [`data-model.md`](data-model.md)

Esta guía comprueba de punta a punta que la funcionalidad cumple la spec. Los comandos son de
PowerShell, desde `backend-mi-bolsillo/`.

## Requisitos previos

- JDK 25 (`java -version`). Si no es 25: `$env:JAVA_HOME = "$env:USERPROFILE\.jdks\temurin-25.0.5.1"`.
- PostgreSQL 18 instalado y en ejecución en local (por defecto `localhost:5432`). No se usan contenedores.
- Dos bases de datos vacías en ese servidor: una de desarrollo (por ejemplo `mi_bolsillo`) y una de pruebas (`mi_bolsillo_test`). El esquema lo crea la aplicación. Ejemplo: `psql -U postgres -c "CREATE DATABASE mi_bolsillo;"` y lo mismo con `mi_bolsillo_test`.

## 1. Configurar el entorno (US5)

```powershell
Copy-Item .env.example .env
```

Editar `.env` (no se versiona) con valores reales para `DB_NAME`, `DB_USERNAME`,
`DB_PASSWORD`, `SERVER_PORT` y `JWT_SECRET` (mínimo 32 caracteres). `DB_HOST` y `DB_PORT` son
opcionales (por defecto `localhost` y `5432`). `TEST_DB_NAME` también es opcional (por defecto
`mi_bolsillo_test`) y nunca debe ser igual a `DB_NAME`: las pruebas recrean su esquema.

Comprobaciones:

- `git status` no muestra `.env`; sí está versionado `.env.example`, sin secretos.
- Borrar `DB_NAME` de `.env` y ejecutar `.\mvnw spring-boot:run` → el arranque falla y el
  error nombra `DB_NAME`. Restaurar el valor.
- Un `JWT_SECRET` de menos de 32 caracteres → el arranque falla con un mensaje claro.

## 2. Pruebas automatizadas

```powershell
.\mvnw test-compile      # compila código y pruebas
.\mvnw test              # todas las pruebas (requiere PostgreSQL 18 local con la base de pruebas)
```

Las pruebas de `service` y `controller` no necesitan base de datos; las de `persistence` e
integración usan `mi_bolsillo_test`. Resultado esperado: todas en verde. Las pruebas cubren los escenarios de aceptación de las
historias 1 a 4 de [`spec.md`](spec.md).

## 3. Recorrido manual con la API levantada

```powershell
.\mvnw spring-boot:run
```

Sustituir `8080` por el valor de `SERVER_PORT`.

| Paso | Solicitud | Resultado esperado |
|---|---|---|
| Registro | `POST /api/v1/auth/register` con `{"name":"Ana","email":" Ana@Correo.com ","password":"unaClaveSegura1"}` | `201` con `id`, `name`, `email` = `ana@correo.com`; sin clave |
| Email repetido | Repetir con `ana@correo.com` | `409`, detalle en español |
| Datos inválidos | Registro con `email` sin formato o `password` de 5 caracteres | `400` con `errors[]` indicando el campo |
| Inicio de sesión | `POST /api/v1/auth/login` con `{"email":"ana@correo.com","password":"unaClaveSegura1"}` | `200` con `accessToken`, `refreshToken`, `accessTokenExpiresIn: 3600`, `refreshTokenExpiresIn: 604800` |
| Clave incorrecta | Inicio de sesión con clave errada, y con un email inexistente | `401` con el mismo mensaje "Email o clave incorrectos" |
| Sin token | `GET /api/v1/anything` | `401` |
| Token de acceso | Mismo `GET` con `Authorization: Bearer <accessToken>` | `404` (pasó la autenticación; la ruta no existe) |
| Token de renovación como acceso | Mismo `GET` con `Bearer <refreshToken>` | `401` |
| Renovación | `POST /api/v1/auth/refresh` con `{"refreshToken":"<refreshToken>"}` | `200` con un `accessToken` nuevo y sin `refreshToken` |
| Acceso como renovación | `POST /api/v1/auth/refresh` con el `accessToken` | `401` |

## 4. Comprobaciones de datos y seguridad

- En PostgreSQL: `SELECT id, name, email, password_hash FROM users;` → `password_hash`
  empieza con `$2a$` o `$2b$` (BCrypt); la clave no aparece en ningún lugar.
- Los registros de la aplicación no contienen claves ni tokens.
- Las respuestas de los tres endpoints no incluyen `password` ni `passwordHash`.
- La vigencia de 1 semana del token de renovación y el rechazo de tokens vencidos o firmados
  con otra clave se comprueban en las pruebas automatizadas (relojes fijos); no hace falta
  esperar horas ni días.
