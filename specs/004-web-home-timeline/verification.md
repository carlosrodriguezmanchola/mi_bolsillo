# Verificación: Página de inicio con la línea de tiempo del mes

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Tareas**: [tasks.md](tasks.md)

## Línea base (T002, antes de cambiar nada)

Rama `feat/004-web-home-timeline` creada desde `dev`.

| Proyecto | Comando | Resultado |
|---|---|---|
| `web/` | `npm run lint` y `npm run typecheck` | sin errores |
| `web/` | `npm test` | 216 pruebas en 23 archivos, todas pasan |
| `packages/api-client/` | `npm run check` | el esquema generado coincide con `contracts/openapi.yaml` |
| `backend-mi-bolsillo/` | `./mvnw test` con `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas` | 334 pruebas, 0 fallos, 0 errores |

## Backend (T005 a T023)

| Comprobación | Resultado |
|---|---|
| `./mvnw test` con `TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas` | 382 pruebas, 0 fallos, 0 errores (antes: 334) |
| B1: columna `created_at` sobre tablas con filas | se agrega nullable, `TIMESTAMP(0)`; las filas viejas quedan en `null` |
| B2: sumas con 100.000 filas por tabla | unos 33 ms (ingresos) y 35 ms (gastos); barrido secuencial, sin necesidad de índice nuevo |

## Web (hasta ahora)

| Comprobación | Resultado |
|---|---|
| `npm run lint` y `npm run typecheck` en `web/` | sin errores |
| `npm test` en `web/` | 267 pruebas en 29 archivos, todas pasan (antes: 216 en 23) |
| Pruebas nuevas | formato de día, hora y saldo; `buildTimeline` (orden total de FR-024, hoy sin movimientos, mes vacío); lectura de todas las páginas y `getBalance`; `TodayControl`; `BalanceSummary` (incluido el reinicio al ocultarse con Activity) |

## Pendiente (necesita la web y el backend levantados)

Escritas pero **todavía sin ejecutar**: `tests/e2e/home-timeline.spec.ts` (historias 1 a 4),
`tests/e2e/home-balance.spec.ts` (historia 5) y el ajuste de `tests/e2e/session.spec.ts`.

Faltan, y dependen de poder levantar un servidor de Next sin pisar el `next dev` que ya corre en el
puerto 3000 (compartiría la carpeta `.next`):

- Spikes **S1** (datos frescos y vuelta a hoy tras un detalle; aislamiento tras cerrar sesión) y
  **S2** (parpadeo al situar hoy y barra fija sobre el encabezado), con `npm run build && npm run start`.
- Ejecutar los E2E: T034, T040, T041, T043, T046, T047, T049, T050, T053, T054, T056 y T058.
- Pasada de accesibilidad y 360 px (T061), `npm run build` (T062), `npm run e2e` completo (T064) y
  mediciones de SC-009 (T065).
- Comprobación a mano de `GET /api/v1/balance` con un token y de la pantalla de error con el
  backend detenido.

