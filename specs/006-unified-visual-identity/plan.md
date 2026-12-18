# Implementation Plan: Identidad visual unificada (paleta blueprint)

**Branch**: `feat/006-unified-visual-identity` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-unified-visual-identity/spec.md`

## Summary

Toda la web usa una sola paleta (fondo `#F4F4F0`, superficie `#FFFFFF`, primario `#1E7A8C`, texto
`#2B2F36`, positivo `#3BAA7A`, alerta `#F26B1D`) definida **una sola vez** como tokens de color con
nombres semánticos. Cada componente y página toma sus colores de esos tokens; ninguno escribe un
valor de color propio. El modo oscuro desaparece, y el estado de presupuesto por categoría se
muestra con cuatro estados (dentro del límite, por superarse, superado, sin límite) que se
distinguen por color, ícono, texto y énfasis.

Enfoque técnico (decisiones y alternativas en [research.md](research.md)):

- **Tokens en un solo lugar: `web/src/app/globals.css`.** Un bloque `@theme static` de Tailwind 4.3
  declara cada token como `--color-*`. Tailwind lo publica en `:root` como variable CSS y, a la vez,
  genera las utilidades (`bg-bg`, `text-text`, `bg-surface`, `text-alert-strong`...). Es la forma de
  tener variables CSS en `:root` **y** conectarlas al tema de Tailwind sin declarar cada valor dos
  veces. Se verificó compilando con Tailwind 4.3.3 (research R1).
- **Nombres pedidos**: `--color-bg`, `--color-surface`, `--color-primary`, `--color-text`,
  `--color-positive`, `--color-alert`, más las variantes accesibles `--color-positive-strong` y
  `--color-alert-strong`, los fondos tenues `*-surface` y los grises derivados del carbón
  (`--color-text-muted`, `--color-border`, `--color-surface-muted`, `--color-text-disabled`).
  Lista completa y contrastes en [contracts/design-tokens.md](contracts/design-tokens.md).
- **La paleta por defecto de Tailwind se elimina** (`--color-*: initial`): `bg-red-500`, `bg-black` o
  `text-white` dejan de existir, así que no se puede salir de la paleta sin que se note.
- **Migración mecánica de nombres**: los componentes ya usan utilidades por nombre
  (`bg-background`, `text-foreground`, `text-danger`, `bg-success-surface`...). Se renombran a los
  tokens nuevos (tabla en research R2). Los únicos colores "escritos a mano" son `bg-black/50` del
  diálogo y el `<progress>` nativo con los colores del navegador.
- **Cambios de comportamiento visual** (no solo de nombre): gastos y saldos pasan a color de texto
  normal; los ingresos y las confirmaciones, a positivo; los errores y las acciones destructivas, a
  alerta accesible con ícono; tarjetas, filas, diálogos y campos pasan a color de superficie; los
  controles deshabilitados dejan `opacity-60` por colores propios; el diálogo usa un telón derivado
  del carbón.
- **Estado de presupuesto**: una función pura `getBudgetState` (en `web/src/lib/budget/`) decide
  `none | within | near | exceeded` con el `limit`, el `usedPercentage` y el `exceeded` que ya
  entrega la API (umbral 80 %); un componente `BudgetStateBadge` lo dibuja con ícono de Font Awesome
  y texto; `BudgetConsumption` (usado en la pantalla de presupuestos y en el formulario de gasto)
  lo muestra. La barra `<progress>` se pinta con CSS por estado.
- **Modo oscuro**: se borra el bloque `prefers-color-scheme: dark`; `:root` declara
  `color-scheme: light` para que los controles nativos (selector de fecha, barras de scroll) también
  salgan claros.
- **Control de calidad automático**: una prueba de Vitest verifica los seis valores base, los
  contrastes de cada par texto/fondo y que ningún archivo de `web/src` escriba un color fuera de los
  tokens (SC-001, SC-002, SC-004).
- **Sin dependencias nuevas**, sin cambios de backend, de contrato ni de datos.

## Technical Context

**Language/Version**: TypeScript 5 (strict), Node.js 24, React 19.3.1, Next.js 16.5.0 (App Router, `src/`, Cache Components activado). `web/AGENTS.md` obliga a leer `node_modules/next/dist/docs/` antes de tocar APIs de Next; este cambio solo toca CSS, clases y componentes, no APIs de Next.

**Primary Dependencies**: las ya instaladas: Tailwind CSS 4.3.3 con `@tailwindcss/turbopack` (cargador configurado en `next.config.ts`) y `@fortawesome/free-solid-svg-icons` 7.3.1. **Ninguna dependencia nueva.**

**Storage**: N/A (presentación pura).

**Testing**: Vitest 5.1 + Testing Library (jsdom) para la función de estado, los componentes y la prueba de guarda de la paleta; Playwright 1.66 contra la web y el backend levantados para los estilos calculados y el recorrido por pantallas; `tsc --noEmit`, `eslint` y `next build`.

**Target Platform**: navegadores web actuales, escritorio y desde 360 px de ancho.

**Project Type**: aplicación web (Next.js) dentro del monorepo; solo se toca `web/`.

**Performance Goals**: sin cambio medible; el CSS final se reduce al quitar la paleta por defecto y el modo oscuro.

**Constraints**: solo presentación (FR-020): ni lógica de negocio, ni datos, ni textos, ni tipografía, ni disposición cambian; textos visibles en español; nombres de código en inglés y comentarios en español (constitución VI); contraste WCAG 2.1 AA y se mantienen las garantías de la spec 003 (2.2 AA, teclado, lector de pantalla).

**Scale/Scope**: 35 archivos de `web/src/` usan utilidades de color: componentes de `ui/`, `forms/`, `home/`, `list/` y `budget/`, y las páginas de login, registro, inicio, listas, detalles, categorías, subcategorías, presupuestos, `error.tsx` y `not-found.tsx`. 1 función nueva, 1 componente nuevo, 1 prueba de guarda.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Evaluación |
|-----------|------------|
| I. Monorepo y Spec-Driven | ✅ Spec en `specs/006-...`, plan en curso. La constitución pide citar el caso de uso que se implementa: esta spec declara que no cambia ninguno (cambio de presentación sobre CU-01 a CU-05) y por tanto no toca `docs/`. No se crea otra instalación de Spec Kit. |
| II. Contrato como fuente de verdad | ✅ No cambia `contracts/openapi.yaml`, ni el cliente generado; solo se leen campos que ya existen (`limit`, `usedPercentage`, `exceeded`, `alert`). Ver [contracts/api-changes.md](contracts/api-changes.md). |
| III. Backend por capas | ✅ No se toca el backend. |
| IV. Seguridad y aislamiento | ✅ No cambia ningún endpoint ni dato. |
| V. Pruebas y verificación | ✅ Pruebas unitarias, de componente y E2E nuevas o ajustadas; la web debe compilar sin errores de tipos. Las pruebas existentes siguen pasando sin cambiar su resultado funcional (SC-008). |
| VI. Idioma y nombres | ✅ Tokens, utilidades, componentes y archivos en inglés; comentarios y textos de interfaz en español. Los nombres de token son los pedidos por la persona. |
| VII. Simplicidad | ✅ Sin dependencias ni capas nuevas. Dos adiciones justificadas: la prueba de guarda de la paleta (es la única forma automática de cumplir SC-001 y SC-002 a futuro) y los 4 tokens de gráfica que pide FR-002 (hoy sin uso; ver Complexity Tracking). |
| Flujo de trabajo | ✅ Rama `feat/006-unified-visual-identity` creada desde `dev`; commits en Conventional Commits y en español. |

**Re-check tras el diseño (Phase 1)**: sin cambios; ningún artefacto de diseño añade una dependencia,
una capa o un cambio de contrato.

## Project Structure

### Documentation (this feature)

```text
specs/006-unified-visual-identity/
├── plan.md                    # Este archivo
├── research.md                # Fase 0: decisiones, contrastes y alternativas
├── data-model.md              # Fase 1: paleta (tokens) y estado de presupuesto
├── quickstart.md              # Fase 1: cómo verificar la funcionalidad
├── contracts/
│   ├── api-changes.md         # Sin cambios al contrato OpenAPI
│   └── design-tokens.md       # Contrato de la interfaz: tokens, usos y pares permitidos
├── checklists/requirements.md
└── tasks.md                   # Fase 2 (/speckit-tasks; no lo crea /speckit-plan)
```

### Source Code (repository root)

Solo cambia `web/`. No hay cambios en `backend-mi-bolsillo/`, `contracts/`, `packages/`, `mobile/` ni `docs/`.

```text
web/
├── src/
│   ├── app/
│   │   ├── globals.css                       # ÚNICA definición de la paleta (@theme static), :root
│   │   │                                     #   color-scheme: light, foco, <progress> por estado;
│   │   │                                     #   se elimina el bloque de modo oscuro
│   │   ├── error.tsx, not-found.tsx          # renombrar utilidades de color
│   │   ├── (public)/login, register          # renombrar utilidades de color
│   │   └── (private)/                        # layout, inicio, incomes, expenses, categories,
│   │                                         #   subcategories, budget: renombrar utilidades y
│   │                                         #   poner las tarjetas en color de superficie
│   ├── components/
│   │   ├── ui/                               # alert, button, confirm-dialog, error-summary,
│   │   │                                     #   field (con ícono en el error), skeleton;
│   │   │                                     #   NUEVO inline-error.tsx: mensaje de error con
│   │   │                                     #   ícono, usado por field, category-form e icon-picker
│   │   ├── forms/                            # category, subcategory, transaction, login,
│   │   │                                     #   register, icon-picker, delete-transaction
│   │   ├── home/                             # balance-summary (gastos en texto normal),
│   │   │                                     #   movement-row (gasto neutro, ingreso positivo),
│   │   │                                     #   timeline, today-control
│   │   ├── list/                             # month-picker, pagination, transaction-list,
│   │   │                                     #   deleted-notice
│   │   └── budget/
│   │       ├── budget-consumption.tsx        # usa el estado y la insignia
│   │       ├── budget-row.tsx                # tarjeta de superficie, borde por estado
│   │       └── budget-state-badge.tsx        # NUEVO: ícono + texto + énfasis por estado
│   └── lib/
│       └── budget/
│           └── state.ts                      # NUEVO: getBudgetState (umbral 80 %)
└── tests/
    ├── unit/
    │   ├── budget-state.test.ts              # NUEVO: límites 79,99 / 80 / 100 / exceeded / sin límite
    │   └── palette.test.ts                   # NUEVO: valores base, contrastes y guarda de colores
    ├── component/
    │   ├── budget-state-badge.test.tsx       # NUEVO: texto, ícono y énfasis por estado
    │   ├── budget-row.test.tsx               # ajustar: estados nuevos
    │   ├── balance-summary.test.tsx          # ajustar si afirma clases de color
    │   └── transaction-form.test.tsx         # ajustar: estado tras guardar
    └── e2e/
        ├── identity.spec.ts                  # NUEVO: estilos calculados y modo oscuro del sistema
        └── budget.spec.ts                    # ajustar: estados por categoría
```

**Structure Decision**: aplicación web existente (`web/`), sin estructura nueva salvo una carpeta
`lib/budget/` para la función pura de estado, siguiendo la convención de `lib/format/` y
`lib/timeline/`. La paleta vive solo en `globals.css`, que ya es el único archivo de colores de la
web.

## Complexity Tracking

> No hay violaciones de la constitución. Se registran dos decisiones que añaden algo no pedido de forma literal.

| Adición | Por qué se necesita | Alternativa más simple descartada porque |
|---------|---------------------|------------------------------------------|
| Prueba de guarda de la paleta (`palette.test.ts`) | SC-001 ("0 colores fuera de la paleta"), SC-002 y SC-004 exigen verificar de forma repetible; sin ella cualquier cambio futuro puede reintroducir un color suelto sin que nadie lo vea | Revisión manual pantalla por pantalla: no escala y no detecta regresiones |
| 4 tokens `--color-chart-1..4` sin uso inmediato | FR-002 y FR-019 piden definir los tonos de teal y carbón para gráficas; hoy solo hay barras de progreso | Definirlos cuando exista la primera gráfica: la regla de FR-019 quedaría sin valores y cada gráfica nueva inventaría los suyos |
