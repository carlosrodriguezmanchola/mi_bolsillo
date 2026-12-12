# Quickstart: validar categorías, ingresos y gastos

Guía para comprobar de punta a punta la funcionalidad una vez implementada. La forma de las
peticiones está en [`/contracts/openapi.yaml`](../../contracts/openapi.yaml) y las reglas en
[data-model.md](data-model.md).

## Requisitos

- JDK 25 y PostgreSQL 18 local en ejecución, sin contenedores.
- Base `mi_bolsillo` y `backend-mi-bolsillo/.env` creado desde `.env.example`.
- Para las pruebas: una base aparte (`mi_bolsillo_test`) o, como en este equipo, el esquema
  `pruebas` de `mi_bolsillo` (`CREATE SCHEMA pruebas;` y
  `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`). Las pruebas borran sus tablas: nunca deben
  apuntar al esquema de desarrollo.
- Opcional: `APP_TIME_ZONE` en `.env` (por defecto `America/Bogota`).

## Pruebas automáticas

```powershell
cd backend-mi-bolsillo
$env:JAVA_HOME = "$env:USERPROFILE\.jdks\temurin-25.0.5.1"
.\mvnw test-compile
.\mvnw test
```

Resultado esperado: todo en verde, incluidas las pruebas anteriores de autenticación.

## Recorrido manual

Con `.\mvnw spring-boot:run` en otra terminal, y en PowerShell 7 (`pwsh`):

```powershell
$api = "http://localhost:8080/api/v1"   # puerto de SERVER_PORT
$user = @{ name = "Ana"; email = "ana@correo.com"; password = "unaClaveSegura1" } | ConvertTo-Json
Invoke-RestMethod "$api/auth/register" -Method Post -ContentType application/json -Body $user
$login = Invoke-RestMethod "$api/auth/login" -Method Post -ContentType application/json -Body $user
$h = @{ Authorization = "Bearer $($login.accessToken)" }

function Send-Api($method, $path, $body) {
  $request = @{ Uri = "$api$path"; Method = $method; Headers = $h
                SkipHttpErrorCheck = $true; StatusCodeVariable = "code" }
  if ($body) { $request.Body = $body | ConvertTo-Json; $request.ContentType = "application/json" }
  $response = Invoke-RestMethod @request
  Write-Host "HTTP $code"
  $response
}

$cat = Send-Api Post /categories @{ name = "Comida"; type = "EXPENSE"; icon = "restaurant"; budgetLimit = 100 }
$sub = Send-Api Post "/categories/$($cat.id)/subcategories" @{ name = "Almuerzos" }
$now = Get-Date -Format "yyyy-MM-ddTHH:mm:ss"
$gasto = @{ categoryId = $cat.id; subcategoryId = $sub.id; description = "Almuerzo"
            amount = 40; paymentMethod = "Efectivo"; transactionDate = $now }
$e1 = Send-Api Post /expenses $gasto
```

| Paso | Comando | Resultado esperado |
|---|---|---|
| Presupuesto sin exceder | `$e1.budget` | `spent` 40.00, `usedPercentage` 40.00, `exceeded` falso |
| Exceder | `$gasto.amount = 70; (Send-Api Post /expenses $gasto).budget` | 110.00, 110.00, verdadero, con `alert` |
| Duplicado | `Send-Api Post /categories @{ name = " comida "; type = "EXPENSE"; icon = "x" }` | 409 |
| Tipo que no coincide | `Send-Api Post /incomes @{ categoryId = $cat.id; description = "x"; amount = 1; receiptMethod = "x"; transactionDate = $now }` | 422 |
| Fecha con zona | `$gasto.transactionDate = "$($now)Z"; Send-Api Post /expenses $gasto` | 400 en `transactionDate` |
| Fracciones | `$gasto.transactionDate = "2026-11-30T23:59:59.999"; (Send-Api Post /expenses $gasto).transactionDate` | `2026-11-30T23:59:59` |
| Quitar subcategoría | `Send-Api Patch "/expenses/$($e1.id)" @{ subcategoryId = $null }` | `subcategory` nulo, resto igual |
| Historial actual | `(Send-Api Get /expenses).content` | solo el mes actual, del más reciente al más antiguo |
| Historial de otro mes | `Send-Api Get "/expenses?month=2026-11&size=1"` | `totalElements` 1 |
| Parámetro no válido | `Send-Api Get "/expenses?size=101"` | 400 con mensaje en español |
| Consumo | `Send-Api Get "/categories/$($cat.id)/budget"` | consumo del mes actual |
| Aislamiento | repetir `GET /expenses/{id}` con el token de otro usuario | 404 |

Los pasos de presupuesto suponen que no hay otros gastos de la categoría en el mes actual.

## Esquema

Con `psql` sobre la base de desarrollo:

```sql
select table_name, datetime_precision from information_schema.columns
 where column_name = 'transaction_date';                    -- 0 en incomes y expenses
select indexname from pg_indexes where tablename in ('categories','subcategories','incomes','expenses');
```

## Rendimiento (SC-005)

Cargar 1.000 gastos en un mes (con `generate_series` en `psql`) y pedir una página de 100:
debe responder en menos de 2 segundos.
