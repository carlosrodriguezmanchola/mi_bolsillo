# Verificación: Eliminar un ingreso o un gasto (005)

Fecha: 2026-12-11. Rama: `feat/005-delete-income-expense`.

## Línea base (T001, antes de cambiar nada)

| Comando | Resultado |
|---|---|
| `web`: `npm run typecheck`, `npm run lint` | sin errores |
| `web`: `npm test` | 29 archivos, 271 pruebas, todas pasan |
| `packages/api-client`: `npm run check` | el esquema coincide con el contrato |
| `backend-mi-bolsillo`: `./mvnw test` (`TEST_DB_NAME=mi_bolsillo?currentSchema=pruebas`) | 382 pruebas, 0 fallos |

## Resultados finales

| Comando | Resultado |
|---|---|
| `backend-mi-bolsillo`: `./mvnw test` | **417 pruebas, 0 fallos** (35 nuevas) |
| `packages/api-client`: `npm run check` | el esquema generado coincide con `contracts/openapi.yaml` (1.3.0) |
| `web`: `npm run typecheck` / `npm run lint` | sin errores |
| `web`: `npm test` | **33 archivos, 304 pruebas, todas pasan** (33 nuevas) |
| `web`: `npm run build` | correcto |
| PlantUML de CU-01 y CU-02 | sintaxis válida (jar de la extensión de VS Code, `-checkonly`) |
| `web`: `npx playwright test tests/e2e/delete-transaction.spec.ts` | **3 de 3 pasan** |
| `web`: `npx playwright test tests/e2e/history-edit.spec.ts` | 2 de 2 pasan |

El e2e se corrió contra un backend propio (puerto 8082, código de esta rama) y una web de producción
propia (puerto 3100, `API_BASE_URL=http://localhost:8082`), no contra los servidores que ya estaban
levantados, que ejecutan código anterior.

## E2E completo: 7 fallos que no son de esta spec

Al correr `npx playwright test` completo hubo 38 escenarios: 30 pasaron y 8 fallaron. Después de
corregir el de esta spec, quedan 7, todos de la spec 004 (`home-timeline.spec.ts` y
`home-balance.spec.ts`), cuyos archivos no se tocaron en esta rama:

- `home-timeline`: el helper `descripcionesDeHoy` usa el selector `a > span:nth-of-type(2) > span`,
  que en el componente confirmado (`movement-row.tsx`) apunta a la etiqueta "Ingreso/Gasto" y no a la
  descripción. Recibe `["Ingreso", "Gasto", "Gasto"]`.
- `home-balance`: el escenario "alternar no hace consultas" detecta peticiones `_rsc` de prefetch, que
  `next start` (producción) hace y `next dev` no.

**No se verificaron contra la línea base ejecutándolos**: la conclusión sale de leer el código. Conviene
confirmarlos en `dev` antes de integrar.

## Criterios de éxito

| Criterio | Cómo se comprobó |
|---|---|
| SC-001 y SC-002: eliminar y volver a la lista del mes con el aviso | `delete-transaction.spec.ts` (gasto, otro mes e ingreso) |
| SC-003: totales, saldo y presupuesto sin el registro | `BalanceIntegrationTest`, `BudgetIntegrationTest`, e2e del gasto (110 % → 50 %, sin alerta) |
| SC-004: cada usuario solo borra lo suyo; mismo "no encontrado" para ajeno, inexistente y ya borrado | `DeleteTransactionIntegrationTest` |
| SC-005: ningún error del servidor al borrar dos veces o a la vez | 50 repeticiones de `204` y luego `404`; 20 rondas de dos `DELETE` simultáneos (`204` + `404`) |
| SC-006: categoría y subcategoría intactas | pruebas de integración de gastos e ingresos y `DeleteTransactionIntegrationTest` |

## Cambios respecto al plan

- La acción, cuando la API responde `404`, **no revalida nada**. El plan decía revalidar la lista y el
  detalle, pero Next vuelve a pintar la página actual tras revalidar y el detalle ya no existe, así
  que tapaba el aviso de "ya no existe" con la pantalla de "No encontrado". La lista se pide de nuevo
  al navegar a ella.
- El `404` del reintento cuenta como eliminado solo si el intento anterior terminó en error o sin
  respuesta (FR-015). Un `404` en el primer intento muestra "ya no existe". El doble clic se evita
  además en el cliente, con un candado mientras hay un envío en curso.
