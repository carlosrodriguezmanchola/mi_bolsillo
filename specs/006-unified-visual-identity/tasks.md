---

description: "Lista de tareas de 006-unified-visual-identity: paleta única y tokens de color para toda la web"
---

# Tasks: Identidad visual unificada (paleta blueprint)

**Input**: documentos de diseño en `/specs/006-unified-visual-identity/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/design-tokens.md](contracts/design-tokens.md), [contracts/api-changes.md](contracts/api-changes.md) y [quickstart.md](quickstart.md).

**Alcance**: solo `web/`. Sin cambios de backend, de `contracts/openapi.yaml` (sigue en `1.3.0`), de `packages/api-client/`, de `docs/` ni de la app móvil. Sin dependencias nuevas. Solo presentación: ni la lógica de negocio, ni los datos, ni los textos, ni la tipografía, ni la disposición cambian (FR-020).

**Pruebas**: incluidas (constitución, principio V). Dentro de cada historia se escriben primero y deben fallar antes de implementar. Los Server Components no se prueban con Vitest: sus escenarios van en Playwright.

**Skills y documentación obligatorias para `/speckit-implement`**:

- Invocar la skill `vercel-react-best-practices` antes de escribir o cambiar componentes de React.
- Leer `web/AGENTS.md` y la guía local `web/node_modules/next/dist/docs/app/getting-started/css.md` antes de tocar `globals.css` (este cambio no usa APIs nuevas de Next: solo CSS, clases y componentes).
- Backend, base de datos y contrato: no se tocan. No leer ni imprimir `.env`.

## Formato: `[ID] [P?] [Story] Descripción`

- **[P]**: se puede ejecutar en paralelo (archivos distintos, sin dependencias pendientes).
- **[Story]**: historia de la spec (US1 a US5). Setup, Foundational y Polish no llevan historia.

## Rutas y convenciones (aplican a todas las tareas)

- Rutas relativas a la raíz del monorepo. `web/` = aplicación web (`web/src/`, `web/tests/`). Comandos de npm desde Git Bash, o `npm.cmd` en PowerShell (los scripts `.ps1` están bloqueados).
- Código, archivos, componentes y tokens en **inglés**; comentarios, JSDoc y mensajes de commit en **español**; **textos visibles al usuario en español** (principio VI). Commits en Conventional Commits en español, alcance `web` o `docs`.
- Cada archivo conserva su estilo de sangría (la mayoría usa tabulaciones; `app/layout.tsx`, `app/error.tsx` y `app/not-found.tsx` usan espacios).
- **Prohibido** escribir un color a mano: ni `#hex`, `rgb()`, `hsl()` u `oklch()`, ni una utilidad de color de Tailwind que no sea un token (`bg-red-500`, `bg-black`, `text-white`), ni `dark:`, ni `prefers-color-scheme`. Todo color sale de un token de [contracts/design-tokens.md](contracts/design-tokens.md).
- Los íconos son de `@fortawesome/free-solid-svg-icons` y se dibujan con `web/src/components/ui/svg-icon.tsx` (`SvgIcon`); no se añaden otras bibliotecas de íconos.
- Reglas de color (resumen de `contracts/design-tokens.md`): naranja (`alert*`) solo para alertas, errores y acciones destructivas; verde (`positive*`) solo para ingresos, presupuesto dentro del límite y confirmaciones; `text-primary` solo sobre `bg` y `surface` (sobre fondos tenues el texto es `text-text`); el estado nunca va solo en color.

### Tabla de renombrado de utilidades (aplica a la fase Foundational)

| Utilidad actual | Utilidad nueva |
|-----------------|----------------|
| `bg-background` | `bg-surface` (tarjetas, campos, diálogos, encabezado, botón secundario); `bg-bg` solo en la barra fija de `balance-summary.tsx` |
| `text-foreground` | `text-text` |
| `text-muted`, `placeholder:text-muted` | `text-text-muted`, `placeholder:text-text-muted` |
| `border-border` | `border-border` (mismo nombre, valor nuevo) |
| `hover:bg-surface` | `hover:bg-primary-surface` |
| `bg-surface` como selección (opción elegida, filtro activo) | `bg-primary-surface` |
| `bg-surface` como relleno de un botón normal ("Ver", "Ir") | `bg-surface` (se queda; ahora es blanco) |
| `bg-surface` como esqueleto de carga | `bg-surface-muted` |
| `bg-primary`, `border-primary`, `text-primary` | igual |
| `text-primary-foreground` | `text-on-primary` |
| `hover:opacity-90` | `hover:bg-primary-hover` (botón primario) |
| `text-danger`, `border-danger`, `bg-danger` | `text-alert-strong`, `border-alert-strong`, `bg-alert-strong` |
| `bg-danger-surface`, `bg-warning-surface` | `bg-alert-surface` |
| `text-warning`, `border-warning` | `text-alert-strong`, `border-alert-strong` |
| `text-success` | `text-positive-strong` |
| `border-success` | `border-positive` |
| `bg-success-surface` | `bg-positive-surface` |
| `text-info`, `border-info`, `bg-info-surface` | `text-text` (con el ícono en `text-primary`), `border-primary`, `bg-primary-surface` |
| `bg-black/50` | `bg-text/50` |
| `opacity-60` en controles deshabilitados | `bg-surface-muted text-text-disabled` |

---

## Phase 1: Setup

**Propósito**: confirmar la rama y una línea base limpia.

- [X] T001 Comprobar que la rama actual es `feat/006-unified-visual-identity` (`git branch --show-current`) y la línea base antes de cambiar nada: en `web/` `npm run lint`, `npm run typecheck` y `npm test`. Todo debe pasar. Si algo falla, anotarlo en `specs/006-unified-visual-identity/verification.md` (sección "Línea base"; se completa en T066) y no seguir hasta entenderlo.
- [X] T002 Leer `web/AGENTS.md` y `web/node_modules/next/dist/docs/app/getting-started/css.md`, e invocar la skill `vercel-react-best-practices`. No hay entregable; confirma que el cambio solo toca CSS y clases.

---

## Phase 2: Foundational (bloquea todas las historias)

**Propósito**: definir la paleta una sola vez y mover **todos** los archivos de `web/src` a los tokens nuevos, de modo que al terminar la fase la web ya se vea con la paleta y ningún archivo conserve un nombre o un color viejo. Las cinco historias parten de aquí.

**⚠️ CRÍTICO**: ninguna historia empieza hasta cerrar esta fase. Entre T004 y T031 la web se ve incompleta (las utilidades viejas ya no existen): no se hace commit hasta el checkpoint.

### Pruebas primero (deben fallar antes de T004)

- [X] T003 [P] Crear `web/tests/unit/palette.test.ts` (Vitest, entorno node; usa `node:fs`, sin dependencias nuevas) con la **parte de definición**: (a) lee `web/src/app/globals.css`, extrae el bloque `@theme static` y comprueba los seis valores base exactos `--color-bg #F4F4F0`, `--color-surface #FFFFFF`, `--color-primary #1E7A8C`, `--color-text #2B2F36`, `--color-positive #3BAA7A`, `--color-alert #F26B1D` (FR-001); (b) comprueba que existen todos los tokens de [contracts/design-tokens.md](contracts/design-tokens.md) con sus valores (resolviendo `--color-on-primary: var(--color-surface)`); (c) comprueba que el archivo no contiene `prefers-color-scheme` (FR-021); (d) calcula el contraste WCAG 2.1 (luminancia relativa) de **cada fila** de la tabla "Pares permitidos" del contrato (los pares se codifican en el propio test, no se lee el Markdown) y exige 4,5 para texto y 3 para bordes, anillo, barras y gráficas (SC-004). Comentarios en español. Debe fallar porque `globals.css` aún tiene la paleta vieja.

### Definición de la paleta

- [X] T004 Reescribir `web/src/app/globals.css` (antes de editar, leer el archivo actual): conservar `@import "tailwindcss";`; **borrar** el bloque `:root` con las variables viejas, el bloque `@media (prefers-color-scheme: dark)` y el `@theme inline`; añadir un solo bloque `@theme static { ... }` con `--color-*: initial;` y estos tokens exactos: `--color-bg: #F4F4F0; --color-surface: #FFFFFF; --color-primary: #1E7A8C; --color-text: #2B2F36; --color-positive: #3BAA7A; --color-alert: #F26B1D; --color-primary-hover: #216B7B; --color-primary-surface: #E9F2F4; --color-on-primary: var(--color-surface); --color-positive-strong: #2B7B58; --color-positive-surface: #E7F5EF; --color-alert-strong: #B84A0B; --color-alert-strong-hover: #9C4514; --color-alert-surface: #FDEDE4; --color-text-muted: #676A6E; --color-border: #85888A; --color-surface-muted: #E0E0DD; --color-text-disabled: #909293; --color-chart-1: #1E7A8C; --color-chart-2: #245865; --color-chart-3: #2B2F36; --color-chart-4: #6B6D72;`, más `--font-sans: var(--font-geist-sans); --font-mono: var(--font-geist-mono);` (esas dos líneas se conservan tal cual estaban en el `@theme inline` viejo, dentro de un `@theme inline` aparte porque referencian variables de fuente). Después: `:root { color-scheme: light; accent-color: var(--color-primary); }`; `body { background: var(--color-bg); color: var(--color-text); font-family: var(--font-geist-sans), Arial, Helvetica, sans-serif; }`; `:focus-visible { outline: 3px solid var(--color-primary); outline-offset: 2px; }` y el bloque `prefers-reduced-motion` tal como está. Sustituir el comentario de cabecera por uno en español que diga que ese bloque es la única definición de la paleta y que `contracts/design-tokens.md` documenta sus usos. Comprobar que T003 pasa: `npm test -- tests/unit/palette.test.ts` en `web/`.

### Migración mecánica de nombres (aplicar la tabla de renombrado a cada archivo)

> Cada tarea cambia solo los nombres de utilidad según la tabla. Los cambios de comportamiento (gastos neutros, tarjetas en superficie, íconos de error, estados de presupuesto) van en las historias. Archivos distintos, así que todas son [P].

- [X] T005 [P] `web/src/components/ui/button.tsx`: `primary` = `bg-primary text-on-primary hover:bg-primary-hover`; `secondary` = `border border-border bg-surface text-text hover:bg-primary-surface`; `danger` = `bg-alert-strong text-on-primary hover:bg-alert-strong-hover`. En la clase base reemplazar `disabled:opacity-60` por `disabled:bg-surface-muted disabled:text-text-disabled`.
- [X] T006 [P] `web/src/components/ui/alert.tsx`: en `variants` usar `error` = `border-alert-strong bg-alert-surface text-alert-strong`; `warning` = igual que `error`; `success` = `border-positive bg-positive-surface text-positive-strong`; `info` = `border-primary bg-primary-surface text-text`. El ícono de `info` pasa a `text-primary` (envolver `SvgIcon` con `className` que incluya `text-primary`; los otros íconos heredan el color del aviso). Línea del cuerpo: `text-foreground` → `text-text`. El texto de cada aviso se mantiene.
- [X] T007 [P] `web/src/components/ui/field.tsx`: `controlClass` = `min-h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-base text-text placeholder:text-text-muted aria-[invalid=true]:border-alert-strong disabled:bg-surface-muted disabled:text-text-disabled`; `text-muted` → `text-text-muted` (obligatorio y pista); el `<p role="alert">` del error: `text-danger` → `text-alert-strong` (el ícono llega en T041).
- [X] T008 [P] `web/src/components/ui/error-summary.tsx`: `border-danger bg-danger-surface ... text-foreground` → `border-alert-strong bg-alert-surface ... text-text`, y el título `text-danger` → `text-alert-strong`.
- [X] T009 [P] `web/src/components/ui/confirm-dialog.tsx`: `bg-background ... text-foreground backdrop:bg-black/50` → `bg-surface ... text-text backdrop:bg-text/50`.
- [X] T010 [P] `web/src/components/ui/skeleton.tsx`: `bg-surface` → `bg-surface-muted`.
- [X] T011 [P] `web/src/components/budget/budget-consumption.tsx` y `web/src/components/budget/budget-row.tsx`: `text-muted` → `text-text-muted`; en el botón "Reintentar" `hover:bg-surface` → `hover:bg-primary-surface`.
- [X] T012 [P] `web/src/components/forms/category-form.tsx` y `web/src/components/forms/subcategory-form.tsx`: `text-muted` → `text-text-muted`; en `category-form.tsx` el `<p role="alert">` del error `text-danger` → `text-alert-strong`.
- [X] T013 [P] `web/src/components/forms/icon-picker.tsx`: contenedor `border-border` igual; opción elegida `border-primary bg-surface font-semibold` → `border-primary bg-primary-surface font-semibold`; `text-muted` → `text-text-muted`; error `text-danger` → `text-alert-strong`.
- [X] T014 [P] `web/src/components/forms/login-form.tsx` y `web/src/components/forms/register-form.tsx`: `text-muted` → `text-text-muted`; el enlace `text-primary` se queda.
- [X] T015 [P] `web/src/components/forms/transaction-form.tsx`: `text-muted` → `text-text-muted`; `hover:bg-surface` → `hover:bg-primary-surface`; el enlace `text-primary` se queda.
- [X] T016 [P] `web/src/components/forms/delete-transaction.tsx`: `text-muted` → `text-text-muted` (el `border-border` se queda).
- [X] T017 [P] `web/src/components/home/balance-summary.tsx`: `buttonClass` activo `border-primary bg-primary text-on-primary`, inactivo `border-border bg-surface text-text hover:bg-primary-surface`; barra fija `bg-background` → `bg-bg`; `text-muted` → `text-text-muted`; `text-success` → `text-positive-strong`; el `text-danger` del total de gastos pasa a `text-text` aquí mismo (los gastos no son alerta, FR-007).
- [X] T018 [P] `web/src/components/home/movement-row.tsx`: aplicar la tabla (`hover:bg-surface` → `hover:bg-primary-surface`, `text-muted` → `text-text-muted`) y sustituir `KIND` por `income: { label: "Ingreso", tone: "bg-positive-surface text-positive-strong" }` y `expense: { label: "Gasto", tone: "border border-border text-text" }`.
- [X] T019 [P] `web/src/components/home/timeline.tsx`: `text-muted` → `text-text-muted`.
- [X] T020 [P] `web/src/components/home/today-control.tsx`: `text-primary-foreground ... hover:opacity-90` → `text-on-primary ... hover:bg-primary-hover`; `shadow-lg` → `shadow-lg shadow-text/25` (sombra derivada del carbón, no negra).
- [X] T021 [P] `web/src/components/list/month-picker.tsx` y `web/src/components/list/pagination.tsx`: `hover:bg-surface` → `hover:bg-primary-surface`; el botón con `${linkClass} bg-surface` se queda igual (ahora es blanco); `text-muted` → `text-text-muted`; en `pagination.tsx` la clase de deshabilitado: quitar `opacity-60` y usar `bg-surface-muted text-text-disabled`; el campo de página `bg-background ... text-foreground` → `bg-surface ... text-text`.
- [X] T022 [P] `web/src/components/list/transaction-list.tsx`: `bg-primary ... text-primary-foreground` → `bg-primary ... text-on-primary`; `hover:bg-surface` → `hover:bg-primary-surface`; `text-muted` → `text-text-muted`.
- [X] T023 [P] `web/src/app/(private)/layout.tsx`: `hover:bg-surface` → `hover:bg-primary-surface` (enlaces y `summary`); `border-border` se queda.
- [X] T024 [P] `web/src/app/(private)/page.tsx`: nada que renombrar salvo confirmar que `border-border` sigue válido; si el archivo no usa otros nombres viejos, solo verificarlo y dejarlo igual.
- [X] T025 [P] `web/src/app/(private)/categories/page.tsx`: botón "Nueva" `text-primary-foreground` → `text-on-primary`; filtro activo `border-primary bg-surface font-semibold` → `border-primary bg-primary-surface font-semibold`; `hover:bg-surface` → `hover:bg-primary-surface`; `text-muted` → `text-text-muted`.
- [X] T026 [P] `web/src/app/(private)/categories/[categoryId]/page.tsx`: `hover:bg-surface` → `hover:bg-primary-surface` (2 sitios); `text-muted` → `text-text-muted`.
- [X] T027 [P] `web/src/app/(private)/categories/[categoryId]/subcategories/new/page.tsx` y `web/src/app/(private)/categories/[categoryId]/subcategories/[subcategoryId]/page.tsx`: verificar que `text-primary` (enlace "volver") se queda; no hay otros nombres viejos.
- [X] T028 [P] `web/src/app/(private)/expenses/page.tsx`, `web/src/app/(private)/expenses/new/page.tsx`, `web/src/app/(private)/incomes/page.tsx` y `web/src/app/(private)/incomes/new/page.tsx`: en cada enlace con aspecto de botón `text-primary-foreground` → `text-on-primary`.
- [X] T029 [P] `web/src/app/(private)/budget/page.tsx`: `text-primary-foreground` → `text-on-primary`.
- [X] T030 [P] `web/src/app/error.tsx` y `web/src/app/not-found.tsx`: `text-muted` → `text-text-muted`; `text-primary-foreground` → `text-on-primary`.
- [X] T031 [P] `web/src/components/list/deleted-notice.tsx`, `web/src/app/(public)/login/page.tsx`, `web/src/app/(public)/register/page.tsx` y `web/src/app/layout.tsx`: abrir cada archivo y confirmar que no usan nombres viejos ni colores a mano; si alguno los usa, aplicar la tabla.

### Guarda de la paleta (cierra la migración)

- [X] T032 Ampliar `web/tests/unit/palette.test.ts` con la **parte de guarda** (SC-001, FR-004, FR-021): recorrer recursivamente `web/src/**/*.{ts,tsx,css}` y fallar, indicando archivo y línea, si, fuera del bloque `@theme static` de `globals.css`, aparece (a) un color literal (`#RRGGBB` o `#RGB`, `rgb(`, `rgba(`, `hsl(`, `hsla(`, `oklch(`), (b) una utilidad de color (`bg-|text-|border-|ring-|outline-|fill-|stroke-|accent-|from-|via-|to-|divide-|shadow-|placeholder:text-`) cuyo color sea de la paleta por defecto de Tailwind (`red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|black|white`, con o sin número); no se marcan las utilidades que no son de color (`text-sm`, `text-base`, `text-2xl`, `border-b`, `border-t`, `shadow-lg`, `outline-offset-2`...), ni `transparent`, `current`, `inherit`, ni los tokens de la paleta; (c) un nombre viejo (`background`, `foreground`, `danger`, `warning`, `success`, `info`, `primary-foreground`, `muted` sin el prefijo `text-`), (d) `dark:` o `prefers-color-scheme`. Añadir también que todo `var(--color-x)` usado en el CSS de `src` existe en el tema (nada colgando). Ejecutar: `npm test -- tests/unit/palette.test.ts` debe pasar entero.
- [X] T033 Ejecutar en `web/`: `npm run typecheck`, `npm run lint` y `npm test` completos. Las pruebas existentes (`tests/component/*`, `tests/contract/*`) deben seguir pasando sin cambiar su resultado funcional (SC-008). Corregir lo que falle por un renombrado.

**Checkpoint**: la web usa la paleta nueva en todos los archivos, no hay modo oscuro, y `palette.test.ts` pasa. Se puede hacer commit `feat(web): definir la paleta blueprint como tokens y migrar los componentes`. Las historias pueden empezar.

---

## Phase 3: User Story 1 - Ver de un vistazo qué categoría superó su presupuesto (Priority: P1) 🎯 MVP

**Goal**: cada categoría de gasto muestra su estado de presupuesto (dentro del límite, por superarse, superado, sin límite) con color, ícono, texto y énfasis, en la pantalla de presupuestos y en el formulario de gasto tras guardar.

**Independent Test**: con una cuenta con una categoría en cada estado (tabla de [quickstart.md](quickstart.md)), abrir `/budget` y señalar las superadas en menos de 5 segundos, también en escala de grises; registrar un gasto que lleve una categoría a 80 % y ver el mismo estado en el formulario.

### Tests for User Story 1 (escribir primero; deben fallar)

- [X] T034 [P] [US1] `web/tests/unit/budget-state.test.ts`: pruebas de `getBudgetState` (importada de `@/lib/budget/state`) con una tabla de casos: `limit: null` → `none` (aunque `exceeded` sea `true`); `usedPercentage: 79.99, exceeded: false` → `within`; `80` → `near`; `99.99` → `near`; `100, exceeded: false` → `near`; `100.01, exceeded: true` → `exceeded`; `exceeded: true` manda aunque `usedPercentage` sea `75` → `exceeded`; `usedPercentage: null` con límite → `none`. Verificar también que `NEAR_LIMIT_PERCENT` vale `80`.
- [X] T035 [P] [US1] `web/tests/component/budget-state-badge.test.tsx` (primera línea `// @vitest-environment jsdom`): `BudgetStateBadge` con `state="exceeded"` muestra el texto "Superado", un ícono SVG (`aria-hidden`), clases `bg-alert-strong text-on-primary font-bold` y **sin** `role`; `near` muestra "Por superarse", `border-2 border-alert-strong text-alert-strong`, sin `font-bold` y `role="status"`; `within` muestra "Dentro del límite", `border-positive-strong text-positive-strong` y `role="status"`; `none` no renderiza nada.
- [X] T036 [US1] `web/tests/component/budget-row.test.tsx`: mantener los 5 casos existentes sin cambiar su resultado y añadir: `90 %` sin `exceeded` muestra "Por superarse" y sigue sin `role="alert"`; `40 %` muestra "Dentro del límite"; `exceeded: true` muestra "Superado" además del aviso con el texto exacto de la API; sin límite no muestra ninguna insignia de estado ni `progressbar`.
- [X] T037 [P] [US1] `web/tests/component/transaction-form.test.tsx`: añadir un caso (escenario 7 de la historia 1) en que el gasto guardado deja `usedPercentage: 85, exceeded: false` y el formulario muestra "Por superarse" con `role="status"` y sin `role="alert"`; en el caso existente de `90 %` comprobar además que aparece "Por superarse"; en el de `110 %` que aparece "Superado". No cambiar los asserts existentes.

### Implementation for User Story 1

- [X] T038 [US1] Crear `web/src/lib/budget/state.ts`: exportar `NEAR_LIMIT_PERCENT = 80`, el tipo `BudgetState = "none" | "within" | "near" | "exceeded"` y `getBudgetState(budget: Pick<BudgetStatus, "limit" | "usedPercentage" | "exceeded">): BudgetState` con las reglas de [data-model.md](data-model.md), **en este orden**: `limit === null` o `usedPercentage === null` → `none`; `exceeded === true` → `exceeded`; `usedPercentage >= NEAR_LIMIT_PERCENT` → `near`; si no → `within`. `BudgetStatus` se importa de `@/lib/api/form-state`. Comentarios en español. T034 debe pasar.
- [X] T039 [US1] Crear `web/src/components/budget/budget-state-badge.tsx` (componente de servidor, sin `"use client"`): recibe `state: BudgetState` y devuelve `null` si es `none`. Dibuja un `<span>` con `SvgIcon` (`faCircleExclamation`, `faTriangleExclamation` o `faCircleCheck`, importados de `@fortawesome/free-solid-svg-icons/<nombre>` como en `alert.tsx`) y el texto, con las clases del contrato: `exceeded` → `inline-flex items-center gap-1.5 rounded-md bg-alert-strong px-2 py-0.5 text-sm font-bold text-on-primary`, texto "Superado", sin `role`; `near` → `inline-flex items-center gap-1.5 rounded-md border-2 border-alert-strong bg-surface px-2 py-0.5 text-sm text-alert-strong`, texto "Por superarse", `role="status"`; `within` → `inline-flex items-center gap-1.5 rounded-md border border-positive-strong bg-surface px-2 py-0.5 text-sm text-positive-strong`, texto "Dentro del límite", `role="status"`. T035 debe pasar.
- [X] T040 [US1] `web/src/components/budget/budget-consumption.tsx`: calcular `const state = getBudgetState(budget)`; mostrar `<BudgetStateBadge state={state} />` justo antes de la lista `<dl>` y después del `Alert` de "Presupuesto superado" (el `Alert` con el texto exacto de la API se conserva: no cambia). No tocar el cálculo ni el formato de los valores (la web no calcula nada; el porcentaje y la alerta vienen de la API). T036 y T037 deben pasar.
- [X] T041 [US1] `web/src/components/budget/budget-row.tsx`: tarjeta en superficie (`bg-surface` además de la clase actual) y borde según el estado: llamar a `getBudgetState` solo cuando `result.ok`; `exceeded` → `border-alert-strong`, `near` → `border-alert`, cualquier otro caso → `border-border`. El borde de `near` usa el naranja base porque es solo acento: el texto y el ícono de la insignia llevan la información.
- [X] T042 [US1] `web/tests/e2e/budget.spec.ts`: en el escenario de resumen del mes añadir una categoría de gasto con límite `100` y un gasto de `40` (por ejemplo "Hogar") para tener un caso "dentro del límite"; actualizar el conteo de `article` (de 3 a 4) y verificar por fila: Hogar "Dentro del límite", Comida (90 %) "Por superarse" sin `alert`, Transporte (150 %) "Superado" con su `alert` de la API, Ocio (sin límite) sin ninguna de las tres insignias. Los asserts existentes de importes, porcentajes y cambio de mes se mantienen.

**Checkpoint**: la historia 1 funciona sola. `npm test` en verde; con el backend levantado, `npm run e2e -- budget.spec.ts` en verde.

---

## Phase 4: User Story 2 - Una sola identidad en toda la aplicación (Priority: P1)

**Goal**: fondo, superficies, primario y texto idénticos en todas las pantallas; los gastos y saldos en color de texto normal; los ingresos en positivo; sin modo oscuro.

**Independent Test**: recorrer todas las pantallas (lista del escenario 2 de [quickstart.md](quickstart.md)) y confirmar fondo `#F4F4F0`, tarjetas y diálogos blancos, teal en botones y enlaces, carbón en texto; con el sistema en modo oscuro todo se ve igual.

### Tests for User Story 2 (escribir primero; deben fallar)

- [X] T043 [P] [US2] `web/tests/component/movement-row.test.tsx` (nuevo, `// @vitest-environment jsdom`): un movimiento de tipo `expense` muestra el texto "Gasto" en una insignia **sin** clases `alert` ni `positive` (`border border-border text-text`) y el importe sin clases de color de estado; uno de tipo `income` muestra "Ingreso" con `bg-positive-surface text-positive-strong`; en ambos la fila es un enlace a `movement.href` y la tarjeta tiene `bg-surface`. Construir el `Movement` con el tipo de `@/lib/timeline/build-timeline`.
- [X] T044 [P] [US2] `web/tests/component/balance-summary.test.tsx`: añadir un caso que verifica que el valor de "Gastos" y el del saldo (positivo y negativo) no llevan clases `text-alert*` ni `text-positive*`, que el de "Ingresos" lleva `text-positive-strong`, y que un saldo negativo conserva su signo menos en el texto. No tocar los asserts existentes.
- [X] T045 [P] [US2] `web/tests/e2e/identity.spec.ts` (nuevo; mismo estilo y helpers que `tests/e2e/layout.spec.ts`): (a) en `/login` y `/register`, el `body` tiene `background-color` `rgb(244, 244, 240)` y el título `h1` `color` `rgb(43, 47, 54)`; (b) repetir (a) con `page.emulateMedia({ colorScheme: "dark" })` y comprobar que los valores son idénticos (FR-021); (c) tras `crearSesion`, en `/categories` el `body` y un botón primario ("Nueva categoría") cumplen `background-color: rgb(30, 122, 140)` con texto `rgb(255, 255, 255)`; (d) en `/` el contenedor de una fila de movimiento (si hay datos creados con `crearCategoria` y `registrarMovimientos`) tiene `background-color: rgb(255, 255, 255)`.

### Implementation for User Story 2

- [X] T046 [US2] Ajustes de superficie (FR-005) y estado: en `web/src/components/home/movement-row.tsx` añadir `bg-surface` a la clase del enlace-tarjeta y dejar el importe en `font-semibold` sin color (T043 debe pasar); en `web/src/components/list/transaction-list.tsx` añadir `bg-surface` a la sección vacía (`rounded-md border border-border p-6`) y a cada fila (`flex min-h-14 ... p-4`); en `web/src/app/(private)/categories/page.tsx` añadir `bg-surface` a la sección vacía y a cada fila de categoría y a los filtros inactivos; en `web/src/app/(private)/categories/[categoryId]/page.tsx` añadir `bg-surface` a las filas de subcategorías y al botón "Nueva subcategoría"; en `web/src/app/(private)/budget/page.tsx` añadir `bg-surface` a la sección vacía; en `web/src/app/(private)/page.tsx` añadir `bg-surface` al `<p role="status">` con borde; en `web/src/components/forms/icon-picker.tsx` añadir `bg-surface` al contenedor de opciones y a las opciones sin elegir; en `web/src/app/(private)/layout.tsx` añadir `bg-surface` al `<header>`. No cambiar tamaños, márgenes ni disposición.
- [X] T047 [US2] `web/src/components/home/balance-summary.tsx`: confirmar que "Ingresos" usa `text-positive-strong`, "Gastos" y los saldos `text-text` (T044 debe pasar) y que la barra fija mantiene `bg-bg`; si falta algo respecto de T017, completarlo. Ejecutar `npm test` y `npm run e2e -- identity.spec.ts` (con la web y el backend levantados) hasta que T045 pase.

**Checkpoint**: las historias 1 y 2 funcionan. `grep -rn "prefers-color-scheme\|dark:" web/src` no devuelve nada.

---

## Phase 5: User Story 3 - Formularios con foco y errores claros (Priority: P2)

**Goal**: foco teal en todos los controles; errores de validación con la variante accesible del naranja, ícono y mensaje de texto, con el mismo estilo en todos los formularios; la acción destructiva con la variante de alerta y "Cancelar" neutro.

**Independent Test**: en cada formulario recorrer con `Tab` (foco teal) y enviarlo vacío (borde, ícono y texto en naranja oscuro); abrir el diálogo de eliminar y ver el botón destructivo en alerta oscura con "Cancelar" neutro.

### Tests for User Story 3 (escribir primero; deben fallar)

- [X] T048 [P] [US3] `web/tests/component/inline-error.test.tsx` (nuevo, jsdom): `InlineError` con `id="x-error"` y texto "Falta el nombre." renderiza un `<p role="alert">` con el texto, un SVG `aria-hidden` y las clases `text-alert-strong font-medium`; el `id` se conserva (lo usa `aria-describedby`).
- [X] T049 [P] [US3] `web/tests/component/field.test.tsx` (nuevo, jsdom): `Field` con `error="Obligatorio"` marca el control con `aria-invalid="true"` y `aria-describedby` apuntando al mensaje, muestra el mensaje con ícono y `role="alert"`; sin error no muestra ícono; `controlClass` contiene `aria-[invalid=true]:border-alert-strong`, `disabled:bg-surface-muted` y `disabled:text-text-disabled`. Añadir en el mismo archivo casos de `ErrorSummary` (muestra "Revisa el formulario" con ícono y `role="alert"` cuando hay errores y nada cuando no los hay) y de `Button` (`danger` contiene `bg-alert-strong text-on-primary`; `secondary` contiene `bg-surface text-text`; con `disabled` queda `disabled` y la clase base contiene `disabled:bg-surface-muted`).

### Implementation for User Story 3

- [X] T050 [US3] Crear `web/src/components/ui/inline-error.tsx`: componente `InlineError({ id, children })` que devuelve `<p id={id} role="alert" className="flex items-start gap-1.5 text-sm font-medium text-alert-strong">` con `SvgIcon` (`faCircleExclamation` de `@fortawesome/free-solid-svg-icons/faCircleExclamation`, `className="mt-0.5 size-4 shrink-0"`, decorativo) y `<span>{children}</span>`. Comentario JSDoc en español: mensaje de error de un campo, con ícono y texto, nunca solo color. T048 debe pasar.
- [X] T051 [P] [US3] Usar `InlineError` en los tres sitios que hoy escriben `<p role="alert" className="text-sm font-medium text-alert-strong">`: `web/src/components/ui/field.tsx` (error del campo), `web/src/components/forms/category-form.tsx` (error del logo, cerca de la línea 110) y `web/src/components/forms/icon-picker.tsx` (error, cerca de la línea 118), conservando el `id` y el texto. T049 debe pasar para `Field`.
- [X] T052 [P] [US3] `web/src/components/ui/error-summary.tsx`: poner `SvgIcon` con `faCircleExclamation` (decorativo) junto al título "Revisa el formulario" (`flex items-center gap-2 font-semibold text-alert-strong`); el `ref`, `tabIndex`, `role="alert"` y el enfoque cuando cambia `signal` no se tocan. T049 debe pasar para `ErrorSummary`.
- [X] T053 [US3] Ampliar `web/tests/e2e/identity.spec.ts`: (a) en `/login`, pulsar `Tab` hasta el campo de email y comprobar que el `outline-color` calculado es `rgb(30, 122, 140)` y `outline-width` `3px`; (b) enviar `/login` vacío (botón "Ingresar") y comprobar que el mensaje de error de un campo tiene `color: rgb(184, 74, 11)`, contiene un `svg` y su campo tiene `border-color: rgb(184, 74, 11)`; (c) en el detalle de un gasto abrir el diálogo "Eliminar gasto" (con datos creados con los helpers) y comprobar que el botón de confirmar tiene `background-color: rgb(184, 74, 11)` y `color: rgb(255, 255, 255)`, y que "Cancelar" tiene fondo `rgb(255, 255, 255)`.

**Checkpoint**: formularios y diálogos cumplen FR-015, FR-016 y FR-018. `npm test` y `npm run e2e -- identity.spec.ts` en verde.

---

## Phase 6: User Story 4 - Cambiar un color en un solo lugar (Priority: P2)

**Goal**: cambiar un color de la paleta en su definición única actualiza toda la web; nada vuelve a escribir colores sueltos.

**Independent Test**: cambiar `--color-primary` en `globals.css` y comprobar que todos los elementos teal cambian (SC-002) y que `palette.test.ts` avisa de los pares que dejan de cumplir.

- [X] T054 [US4] Ejecutar el escenario 4 de [quickstart.md](quickstart.md): con la web en marcha, cambiar temporalmente `--color-primary` a `#7A1E8C` en `web/src/app/globals.css`, recorrer `/login`, `/`, `/expenses`, `/budget` y `/categories` comprobando que botones, enlaces, foco, hover y selección cambian en todas, y ejecutar `npm test -- tests/unit/palette.test.ts` comprobando que **falla** señalando el valor base y los contrastes. Revertir el cambio (`git diff web/src/app/globals.css` debe quedar igual que antes de la prueba) y anotar el resultado en `specs/006-unified-visual-identity/verification.md` (se crea en T066; si aún no existe, anotarlo allí al crearlo).
- [X] T055 [P] [US4] `web/tests/unit/palette.test.ts`: añadir un caso que, para cada token de la paleta, comprueba que algún archivo de `web/src` lo usa (como utilidad o como `var(--color-...)`) y falla si no, **excepto** `--color-chart-1` a `--color-chart-4`, reservados para las gráficas (FR-019). Si algún otro token resulta sin uso al implementar, se quita de `globals.css`, de `contracts/design-tokens.md` y de la prueba de T003: no se dejan tokens muertos.
- [X] T056 [P] [US4] `web/src/app/globals.css`: revisar que el comentario de cabecera explica en español cómo cambiar un color (editar solo el valor en `@theme static` y ejecutar `npm test -- tests/unit/palette.test.ts`) y que las reglas de uso de la paleta (naranja solo alertas, verde solo "va bien", `text-primary` solo sobre `bg` y `surface`) están resumidas en dos o tres líneas con referencia a `specs/006-unified-visual-identity/contracts/design-tokens.md`.

**Checkpoint**: la historia 4 queda demostrada y vigilada por la prueba de guarda.

---

## Phase 7: User Story 5 - Gráficas y visualizaciones por categoría coherentes (Priority: P3)

**Goal**: la barra de progreso del presupuesto usa la paleta (pista gris derivada, relleno verde oscuro o naranja oscuro según el estado) con el estado en texto; los tonos de gráficas de teal y carbón quedan definidos.

**Independent Test**: en `/budget`, cada barra tiene pista gris carbón claro y relleno del color del estado, con porcentaje y estado en texto al lado.

### Tests for User Story 5 (escribir primero; deben fallar)

- [X] T057 [P] [US5] `web/tests/component/budget-row.test.tsx`: añadir casos que verifican el atributo `data-state` del `progressbar`: `within`, `near` o `exceeded` según el estado, con `value` tope en 100 (150 % → `value="100"`) y `aria-label="Porcentaje del límite usado"` sin cambios.

### Implementation for User Story 5

- [X] T058 [US5] `web/src/components/budget/budget-consumption.tsx`: en el `<progress>` añadir `data-state={state}` (el estado que ya calcula T040) y reemplazar su clase por `h-2 w-full` más `budget-progress` (clase propia definida en `globals.css`). No cambiar `max`, `value` ni `aria-label`. T057 debe pasar.
- [X] T059 [US5] `web/src/app/globals.css`: añadir las reglas de `.budget-progress` (después de las de `body` y foco, con comentario en español): `appearance: none; border: 0; border-radius: 9999px; overflow: hidden; background: var(--color-surface-muted);` y para los pseudoelementos `::-webkit-progress-bar { background: var(--color-surface-muted); }`, `::-webkit-progress-value { border-radius: 9999px; }` y `::-moz-progress-bar { border-radius: 9999px; }`; el color de relleno por estado con `.budget-progress[data-state="within"]::-webkit-progress-value`, `...::-moz-progress-bar` → `background: var(--color-positive-strong)`, y `near` y `exceeded` → `background: var(--color-alert-strong)`. Solo variables de la paleta, ningún literal. `palette.test.ts` debe seguir pasando.
- [X] T060 [US5] Documentar en `specs/006-unified-visual-identity/contracts/design-tokens.md` la clase `budget-progress` y su `data-state` (una línea en la sección "Estado de presupuesto en pantalla"). Verificar visualmente `/budget` (escenario 6 de [quickstart.md](quickstart.md)).

**Checkpoint**: las cinco historias funcionan.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T061 [P] Revisión de pantalla por pantalla con el escenario 2 de [quickstart.md](quickstart.md) y una herramienta de contraste (por ejemplo, las herramientas de desarrollo del navegador en el panel de accesibilidad), incluidas las pantallas de carga, de error y de "no encontrado": anotar cualquier texto bajo 4,5:1 o 3:1 y corregirlo con el token que corresponda, no con un color nuevo (SC-004).
- [X] T062 [P] Revisión en escala de grises (escenario 1, paso 5 de [quickstart.md](quickstart.md)) de `/budget`, `/`, un formulario con errores y el diálogo de eliminar: cada estado se reconoce por ícono y texto (SC-005, FR-013).
- [ ] T063 Prueba de los 5 segundos del escenario 1, paso 4 de [quickstart.md](quickstart.md) con al menos 5 personas (SC-003). Registrar cuántas aciertan y en cuánto tiempo.
- [X] T064 Ejecutar los escenarios 1 a 6 de [quickstart.md](quickstart.md) completos y confirmar el escenario 5 (sin modo oscuro): con el sistema en modo oscuro, `/login`, `/` y un formulario con selector de fecha se ven igual que en modo claro.
- [X] T065 Verificación final en `web/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` y `npm run e2e` (con el backend y la web levantados); `grep -rn "prefers-color-scheme\|dark:" web/src` sin resultados. Todo en verde y sin ningún resultado de pruebas existentes cambiado (SC-008).
- [X] T066 Crear `specs/006-unified-visual-identity/verification.md` (mismo formato que `specs/005-delete-income-expense/verification.md`) con: línea base de T001, resultado de cada comprobación automática y de cada escenario de `quickstart.md`, resultado de las pruebas de SC-003 y SC-005, tabla SC-001 a SC-008 con evidencia y las decisiones que se desviaron del plan (si las hubo).
- [X] T067 Actualizar la spec al terminar: en `specs/006-unified-visual-identity/spec.md` cambiar `**Status**: Draft` por `**Status**: Implemented` y marcar con `[X]` las tareas de este archivo.
- [X] T068 Commits (solo cuando la persona lo pida), en Conventional Commits y en español: `feat(web): definir la paleta blueprint como tokens y migrar los componentes` (fase 2), `feat(web): mostrar el estado del presupuesto por categoría` (fases 3 y 7), `feat(web): unificar superficies y colores de ingresos, gastos y saldos` (fase 4), `feat(web): foco y errores de formulario con la variante accesible de alerta` (fase 5), `test(web): proteger la paleta contra colores sueltos` (fase 6), `docs(specs): planificar, desglosar y verificar la identidad visual unificada` (documentos de `specs/006-unified-visual-identity/`).

---

## Dependencies & Execution Order

### Dependencias de fases

- **Setup (Phase 1)**: sin dependencias.
- **Foundational (Phase 2)**: depende de Setup y **bloquea todas las historias**. Orden interno: T003 → T004 → (T005 a T031 en paralelo) → T032 → T033.
- **US1 (Phase 3)** y **US2 (Phase 4)**: dependen solo de Foundational; son independientes entre sí. Comparten `movement-row.tsx`, `balance-summary.tsx` y las páginas con US2, no con US1: US1 toca solo `components/budget/*` y `lib/budget/*`.
- **US3 (Phase 5)**: depende de Foundational; comparte `field.tsx` y `icon-picker.tsx` con T007 y T013 (ya hechos) y con T046 (US2): si se hacen a la vez, T046 (superficies) va primero en `icon-picker.tsx`.
- **US4 (Phase 6)**: depende de Foundational y se cierra mejor después de US1 a US3 (T055 mira qué tokens se usan).
- **US5 (Phase 7)**: depende de US1 (usa el estado calculado en T040 y toca el mismo archivo).
- **Polish (Phase 8)**: después de las historias que se vayan a entregar.

### Dentro de cada historia

Pruebas primero (deben fallar) → implementación → pruebas en verde → checkpoint. Tareas que tocan el mismo archivo van en secuencia, no en paralelo (`budget-consumption.tsx`: T011 → T040 → T058; `globals.css`: T004 → T056 → T059; `palette.test.ts`: T003 → T032 → T055; `identity.spec.ts`: T045 → T053; `budget-row.test.tsx`: T036 → T057; `icon-picker.tsx`: T013 → T046 → T051; `field.tsx`: T007 → T051; `movement-row.tsx`: T018 → T046; `balance-summary.tsx`: T017 → T047).

### Oportunidades de paralelismo

- Toda la migración mecánica T005 a T031 (archivos distintos).
- Las pruebas de cada historia: T034, T035 y T037 (US1); T043, T044 y T045 (US2); T048 y T049 (US3).
- Una vez cerrada Foundational, US1, US2 y US3 pueden avanzar por personas distintas.

### Ejemplo de paralelismo (Foundational)

```text
En paralelo después de T004:
  T005 button.tsx   T006 alert.tsx      T007 field.tsx        T008 error-summary.tsx
  T009 confirm-dialog.tsx               T010 skeleton.tsx     T011 budget-*.tsx
  T012 category/subcategory-form        T013 icon-picker.tsx  T014 login/register-form
  T017 balance-summary.tsx              T018 movement-row.tsx T021 month-picker + pagination
  T025 categories/page.tsx              T028 expenses/incomes pages  ...
Luego en secuencia: T032 (guarda) → T033 (typecheck, lint y pruebas)
```

---

## Implementation Strategy

### MVP primero (US1 sobre la base)

1. Phase 1 y Phase 2 (paleta y migración). Sin esto no hay identidad.
2. Phase 3 (US1): el valor visible para el usuario: el estado del presupuesto de un vistazo. Probar y demostrar.
3. Detenerse a validar con la prueba de los 5 segundos antes de seguir.

### Entrega incremental

1. Foundational → la web ya se ve con la paleta (base de todo).
2. + US1 → estado de presupuesto (MVP funcional).
3. + US2 → superficies y colores semánticos de ingresos, gastos y saldos.
4. + US3 → formularios y diálogos con ícono y variante accesible.
5. + US4 y US5 → mantenimiento de la paleta y barras de progreso.

Cada historia suma valor sin romper las anteriores; las pruebas de guarda (T032) impiden que una historia reintroduzca un color suelto.
