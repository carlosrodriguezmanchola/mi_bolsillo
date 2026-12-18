# Verificación: Identidad visual unificada (006)

Fecha: 2026-12-17. Rama: `feat/006-unified-visual-identity`.

## Línea base (T001, antes de cambiar nada)

| Comando | Resultado |
|---|---|
| `web`: `npm run lint`, `npm run typecheck` | sin errores |
| `web`: `npm test` | 33 archivos, 304 pruebas, todas pasan |

## Resultados finales

| Comando | Resultado |
|---|---|
| `web`: `npm run lint` / `npm run typecheck` | sin errores |
| `web`: `npm test` | **39 archivos, 389 pruebas, todas pasan** (6 archivos y 85 pruebas nuevas) |
| `web`: `npm run build` | correcto; el CSS minificado conserva las reglas de `.budget-progress` y no contiene `prefers-color-scheme` |
| `grep -rn "prefers-color-scheme\|dark:" web/src` | sin resultados |
| `web`: `npx playwright test --workers=1` | **37 de 43 pasan**; los 6 fallos son de `home-timeline.spec.ts` (ver abajo) |
| `web`: `npx playwright test tests/e2e/identity.spec.ts tests/e2e/budget.spec.ts` | 7 de 7 pasan |

No cambia el backend, `contracts/openapi.yaml` (sigue en 1.3.0) ni `packages/api-client`, así que no se
corrieron sus pruebas.

El e2e se corrió contra el backend (puerto 8081) y la web de desarrollo (puerto 3000) que ya estaban
levantados. La web de desarrollo recarga el código en caliente, así que ejecuta el código de esta rama.

## E2E completo: 6 fallos en `home-timeline.spec.ts` (spec 004)

Los 6 son de `home-timeline.spec.ts`, que esta rama no toca:

- **4 se explican por el ayudante `descripcionesDeHoy`**, que usa el selector
  `a > span:nth-of-type(2) > span`. En `movement-row.tsx` ese selector apunta a la etiqueta
  «Gasto/Ingreso» y no a la descripción. La estructura de elementos de `movement-row.tsx` es idéntica en
  `HEAD` y en esta rama (aquí solo cambian las clases). Es la misma causa que anotó
  `specs/005-delete-income-expense/verification.md`.
- **2 no se explican por ese ayudante y no se investigaron a fondo**:
  - «otra cuenta no ve los movimientos…»: `page.content()` contiene la descripción de la primera cuenta
    tras cerrar sesión y volver atrás, en la web de desarrollo.
  - «recorre los días…»: el recorrido con `Tab` espera el botón «Ir a hoy», que desaparece cuando la
    página de hoy entra en pantalla, y agota los 240 s. Se comprobó que **no** lo causa el borde de 1 px
    que ganó la insignia «Gasto» (que hace las filas 2 px más altas): quitándolo, el escenario falla igual.

**Ninguno se ejecutó sobre la línea base**, así que no está demostrado que ya fallaran antes. Conviene
confirmarlos en `dev` antes de integrar.

Con varios trabajadores en paralelo (el valor por defecto de Playwright) hubo 14 fallos, varios de ellos
porque, tras crear la cuenta, la web llevaba a `/login?registered=1` en lugar de `/`. Repetidos con
`--workers=1` pasan, salvo los 6 de arriba. Conviene correr la suite con `--workers=1`.

## Criterios de éxito

| Criterio | Cómo se comprobó |
|---|---|
| SC-001: ninguna pantalla usa colores fuera de la paleta | `tests/unit/palette.test.ts` busca en todo `web/src` colores literales, utilidades de la paleta por defecto de Tailwind y nombres antiguos. Comprobado con una infracción temporal que la prueba detectó |
| SC-002: cambiar un color en un solo lugar | `--color-primary` cambiado a `#7A1E8C` en `globals.css`: el e2e leyó `rgb(122, 30, 140)` en el botón y la prueba de paleta señaló el valor y los contrastes. Se revirtió |
| SC-003: 5 personas, en menos de 5 segundos | **Pendiente: requiere personas.** No se hizo (T063) |
| SC-004: contraste WCAG 2.1 AA | `palette.test.ts` calcula el contraste de unos 27 pares: 4,5:1 para texto y 3:1 para bordes y barras |
| SC-005: el estado nunca solo con color | Revisión en escala de grises de `/budget`, un formulario con errores y el diálogo de eliminar: cada estado se reconoce por ícono y texto. Pruebas de componente de la insignia y de `InlineError` |
| SC-006: foco teal | `identity.spec.ts`: contorno de 3 px en `rgb(30, 122, 140)` |
| SC-007: un gasto normal no se pinta de alerta | `movement-row.test.tsx` y `balance-summary.test.tsx`; `identity.spec.ts` lee el color calculado de «Gasto» y del total de gastos |
| SC-008: las pruebas existentes siguen pasando | 304 pruebas de la línea base más las nuevas, todas pasan; los demás e2e pasan; los 6 de `home-timeline.spec.ts` no están demostrados como anteriores (ver arriba) |

## Escenarios de `quickstart.md`

| Escenario | Resultado |
|---|---|
| 1. Estado de presupuesto | Capturas de `/budget` con una categoría en cada estado y e2e `budget.spec.ts` |
| 2. Pantalla por pantalla | `identity.spec.ts` (login, registro, categorías, inicio) y capturas de `/`, `/budget` y formularios |
| 3. Formularios | `identity.spec.ts`: foco, errores con ícono y texto, diálogo de eliminar |
| 4. Cambiar un color | Hecho con `--color-primary` (SC-002) |
| 5. Sin modo oscuro | `identity.spec.ts` con `emulateMedia({ colorScheme: "dark" })`: mismos colores y `color-scheme: light` |
| 6. Barra de progreso | Capturas: pista gris y relleno verde oscuro o naranja oscuro según el estado; `budget-row.test.tsx` comprueba `data-state` |

La revisión con una herramienta de contraste en el navegador (T061) se sustituyó por la prueba de
paleta, que calcula los mismos contrastes sobre los tokens. No se midió el contraste de cada pantalla en
el panel de accesibilidad del navegador.

## Cambios respecto al plan

- **Barra de progreso**: la primera versión del CSS agrupaba los pseudoelementos de WebKit y de Firefox
  en una misma lista de selectores por estado. Un navegador descarta toda la regla si no reconoce uno de
  los selectores, así que las barras salían con el verde por defecto del navegador. Se separaron las
  reglas y el color se pasa por una variable (`--bar`) que cambia según `data-state`. Quedó documentado
  en el propio CSS.
- **`InlineError`**: componente nuevo en `components/ui/inline-error.tsx` (ya anotado en `plan.md`).
- **Diagnóstico aparte**: la consola de desarrollo muestra errores de Next.js sobre `Date.now()` y datos
  sin caché fuera de `Suspense` en `/`, `/categories` y `/expenses/[expenseId]`. Son de Cache Components,
  no de esta spec, y no se corrigieron.
