# Implementation Plan: Pantallas de la web

**Branch**: `feat/003-web-screens` (aún no creada; la rama actual es `dev`) | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-web-screens/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Construir en `web/` las pantallas para usar la API que ya expone el backend: registro e inicio
de sesión con sesión persistente, categorías y subcategorías con logo y límite de presupuesto,
registro, consulta y modificación de ingresos y gastos, historial mensual paginado y resumen de
presupuesto con alertas. Todo en español, con fecha y hora sin zona (America/Bogota).

Enfoque técnico (detalle en [research.md](research.md)):

- **Navegador → servidor de Next.js → backend**. El navegador nunca llama al backend: la sesión
  son dos cookies `httpOnly` y el servidor de Next llama a la API con el token. No requiere CORS
  ni ningún cambio en el backend.
- **Renovación del acceso en `proxy.ts`**, de forma transparente y sin perder los formularios.
- **Tipos y cliente generados** desde `contracts/openapi.yaml` (`openapi-typescript` +
  `openapi-fetch`), en `packages/api-client/`, con comprobación de deriva y `tsc --noEmit`.
- **Server Components** para leer (en paralelo, con `Suspense`) y **Server Actions** para
  escribir, con un validador compartido en español; sin librería de datos en el cliente.
- **Íconos de Font Awesome** importados uno por uno, dibujados desde el servidor como SVG sin
  JavaScript de cliente; el identificador guardado es el nombre kebab-case del ícono.

## Technical Context

**Language/Version**: TypeScript 5 (strict), Node.js 24, React 19.3, Next.js 16.5 (App Router, `src/`, `cacheComponents` y `partialPrefetching` ya activos en `web/next.config.ts`)

**Primary Dependencies**: Next.js 16.5, React 19.3, Tailwind CSS 4.3 (ya instalados); nuevas, justificadas más abajo: `openapi-fetch` 0.17, `server-only`, `@fortawesome/free-solid-svg-icons` 7.3; de desarrollo: `openapi-typescript` 7.13 (en `packages/api-client`), `vitest` 5.1, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react` 16, `@playwright/test` 1.66

**Storage**: N/A en la web. La sesión vive en dos cookies `httpOnly` (`mb_access`, `mb_refresh`); los datos están en el backend (PostgreSQL), sin caché de datos en la web

**Testing**: Vitest + Testing Library (unitarias, componentes y contrato), Playwright contra el backend real (escenarios de aceptación), `tsc --noEmit` y `next build`

**Target Platform**: navegadores web actuales, escritorio y ventanas angostas (desde 360 px); servidor Node.js de Next.js que alcanza el backend por `API_BASE_URL`

**Project Type**: aplicación web (frontend Next.js que consume una API REST existente)

**Performance Goals**: cada página de historial o formulario visible en menos de 2 s en una conexión doméstica (SC-008); navegación con cáscara estática y esqueletos mientras llegan los datos; JavaScript de cliente mínimo (solo formularios, selector de ícono y selector de subcategoría)

**Constraints**: la dirección del backend sale solo de `web/.env` (`API_BASE_URL`, variable de servidor, sin valor por defecto y con error claro si falta), mientras que las rutas (`/api/v1/...`) van en el código; textos en español; mensajes de error de la API mostrados sin traducir; fecha y hora como texto sin zona ni milisegundos, sin pasar por `Date`; sin borrado, sin balance, sin móvil; ningún cambio en `contracts/openapi.yaml` ni en el backend; tokens nunca expuestos a JavaScript del navegador

**Scale/Scope**: 13 pantallas privadas y 2 públicas, 1 Route Handler, 11 Server Actions, 1 proxy; un usuario con decenas de categorías y cientos de movimientos al mes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Evaluación | Estado |
|---|---|---|
| I. Monorepo y Spec-Driven | La spec cita CU-01 a CU-05; sigue `specify → plan → tasks → implement`. Una sola instalación de Spec Kit. Las tareas cubren las capas que toca: contrato (sin cambios), `packages/api-client`, `web`. No se crea Spec Kit dentro de `web/`. | ✅ |
| II. Contrato como fuente de verdad | Ninguna ruta ni forma de datos se escribe a mano: tipos con `openapi-typescript`, llamadas tipadas por `openapi-fetch`; `check` de deriva y `tsc --noEmit`. Orden contrato → backend → regenerar → web. Sin cambio de contrato, por tanto sin ruptura que declarar. | ✅ |
| III. Backend por capas | No se toca el backend. | ✅ N/A |
| IV. Seguridad y aislamiento (NON-NEGOTIABLE) | Privado por defecto (proxy + `requireSession()` en cada acción y Route Handler); tokens en cookies `httpOnly`; clave sin guardar ni registrar; datos del usuario solo desde la API autenticada; `API_BASE_URL` es variable de servidor, sin secretos en el repositorio. | ✅ |
| V. Pruebas y verificación | Escenarios de aceptación → Vitest y Playwright; `tsc --noEmit` y `next build` tras regenerar el cliente; el validador se contrasta con el contrato. | ✅ |
| VI. Idioma y nombres (NON-NEGOTIABLE) | Código, rutas, archivos, componentes y campos en inglés; comentarios, JSDoc y commits en español; textos visibles y mensajes en español. Nombres de DB: N/A. | ✅ |
| VII. Simplicidad | Sin librería de datos ni de estado en el cliente, sin librería de i18n, sin librería de validación, sin `react-fontawesome`. Cada dependencia nueva está justificada abajo. | ✅ |

Flujo de trabajo: la rama se creará a partir de `dev` con prefijo `feat/`; commits en español con
Conventional Commits (alcance `web`, `contracts` o `docs`); un único `.gitignore` en la raíz.

**Re-evaluación tras el diseño (Fase 1)**: sin cambios. El diseño no añade capas ni
contradice ningún principio. Los puntos que dependen de un comportamiento aún por confirmar
(S1 a S4) tienen alternativa definida que tampoco toca el backend ni el contrato.

## Cambios en el backend

**Ninguno.** El spec pedía declarar en el plan cualquier cambio mínimo de backend (FR-036).
Con el diseño elegido (el navegador no llama al backend), no hace falta habilitar CORS ni
agregar rutas. Tampoco cambia `contracts/openapi.yaml`.

Si en el futuro se quisiera que el navegador llame a la API directamente, haría falta una spec
propia de backend (CORS en `SecurityConfig`, pruebas de integración, y la skill `java-springboot`
antes de modificar cualquier `.java`). Ver [research.md](research.md) R2 y R12.

## Project Structure

### Documentation (this feature)

```text
specs/003-web-screens/
├── plan.md              # Este archivo (salida de /speckit-plan)
├── spec.md              # Especificación (con sesión de aclaraciones)
├── research.md          # Fase 0: sesión, llamadas a la API, cliente generado, íconos, rendimiento
├── data-model.md        # Fase 1: sesión, estado de URL y formularios, catálogo de íconos, errores
├── quickstart.md        # Fase 1: guía para levantar y validar de punta a punta
├── contracts/
│   ├── routes.md        # Rutas de la web, acceso, parámetros y operaciones de la API que usa cada una
│   └── actions.md       # Server Actions, estado de formularios, cookies de sesión, `next` seguro
├── checklists/
│   ├── requirements.md  # Calidad de la spec
│   └── ux-security.md   # Calidad de los requisitos (del revisor)
└── tasks.md             # Fase 2 (/speckit-tasks; NO lo crea /speckit-plan)
```

### Source Code (repository root)

```text
contracts/
└── openapi.yaml                     # sin cambios (fuente de verdad)

packages/
└── api-client/                      # nuevo: tipos generados, compartibles con mobile
    ├── package.json                 # scripts: generate, check (openapi-typescript)
    ├── scripts/check.mjs            # regenera a un temporal y compara (sin diff/mktemp: funciona en Windows)
    └── src/
        └── schema.d.ts              # GENERADO desde contracts/openapi.yaml y versionado

web/
├── .env.example                     # plantilla versionada; el `web/.env` real no se versiona (el .gitignore raíz ya lo cubre)
├── next.config.ts                   # ya existe; se mantiene cacheComponents y partialPrefetching
├── tsconfig.json                    # alias @api-client/* -> ../packages/api-client/src/*
├── eslint.config.mjs                # + no-restricted-imports (íconos solo por archivo)
├── vitest.config.ts · playwright.config.ts
├── src/
│   ├── proxy.ts                     # acceso privado por defecto + renovación del acceso
│   ├── app/
│   │   ├── layout.tsx               # <html lang="es">, fuente, estilos globales
│   │   ├── not-found.tsx · error.tsx
│   │   ├── (public)/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (private)/
│   │   │   ├── layout.tsx           # menú (estático) y botón "Cerrar sesión"
│   │   │   ├── page.tsx             # pantalla principal: solo el menú
│   │   │   ├── categories/
│   │   │   │   ├── page.tsx · loading.tsx
│   │   │   │   ├── new/page.tsx
│   │   │   │   └── [categoryId]/
│   │   │   │       ├── page.tsx     # edición + lista de subcategorías
│   │   │   │       └── subcategories/{new/page.tsx,[subcategoryId]/page.tsx}
│   │   │   ├── incomes/{page.tsx,loading.tsx,new/page.tsx,[incomeId]/page.tsx}
│   │   │   ├── expenses/{page.tsx,loading.tsx,new/page.tsx,[expenseId]/page.tsx}
│   │   │   └── budget/{page.tsx,loading.tsx}
│   │   └── api/categories/[categoryId]/subcategories/route.ts   # único Route Handler
│   ├── actions/                     # "use server": auth.ts, categories.ts, subcategories.ts, incomes.ts, expenses.ts
│   ├── components/
│   │   ├── forms/                   # componentes de cliente: formularios, selector de categoría/subcategoría, selector de ícono
│   │   ├── list/                    # historial, paginación, selector de mes (servidor)
│   │   ├── budget/                  # fila de consumo y alerta (servidor)
│   │   └── ui/                      # botones, campos, avisos, esqueletos, CategoryIcon (servidor)
│   └── lib/
│       ├── api/                     # createClient<paths>, fetch autenticado, normalización de errores, lecturas con React.cache
│       ├── session/                 # cookies, requireSession, safeNext
│       ├── validation/              # validador compartido cliente/servidor
│       ├── format/                  # dinero, fecha y hora (por texto), mes
│       ├── time/                    # getNowInBogota, mes actual
│       └── icons/                   # catálogo de íconos (importación por archivo) y reemplazo
└── tests/
    ├── unit/                        # validación, formato, tiempo, cookies, safeNext, errores, catálogo
    ├── component/                   # formularios y selectores (Testing Library)
    ├── contract/                    # límites del validador vs contracts/openapi.yaml
    └── e2e/                         # Playwright: historias 1 a 5
```

**Structure Decision**: aplicación web única en `web/` (Next.js, App Router, `src/`), más un
paquete mínimo `packages/api-client/` para el esquema generado, como prevé la constitución. No
hay carpetas por rol ni capa de repositorios: la lectura de datos se hace en los Server
Components a través de `lib/api/`, y las escrituras en `actions/`. No se crean archivos
`index.ts` que re-exporten (regla `bundle-barrel-imports`).

## Dependencias nuevas y su justificación (principio VII)

| Dependencia | Dónde | Por qué es necesaria | Alternativa más simple descartada |
|---|---|---|---|
| `openapi-typescript` 7.13 | dev, `packages/api-client` | Genera los tipos desde el contrato (principio II) | Escribir los tipos a mano (prohibido) |
| `openapi-fetch` 0.17 | `web` | Cliente tipado con los tipos generados, ~6 KB, sin rutas escritas a mano | `fetch` suelto con tipos manuales (viola el principio II); `@hey-api/openapi-ts` u `orval` (más código generado y más configuración) |
| `server-only` | `web` | Impide por compilación que los módulos de sesión y de API entren en el JavaScript del navegador | Convención sin garantía |
| `@fortawesome/free-solid-svg-icons` 7.3 | `web` | Los íconos predefinidos que pidió el usuario; nombres iguales a `FontAwesome6` de Expo (`mobile`) | `react-icons`/`lucide-react` (identificador no portable a móvil); `react-fontawesome` (se evita pintando el SVG desde el servidor) |
| `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react` (con su par `@testing-library/dom`), `yaml` | dev, `web` | Pruebas unitarias y de componentes de los escenarios de aceptación (principio V); `yaml` solo para que la prueba de contrato lea `contracts/openapi.yaml` y compare los límites del validador | Sin pruebas (viola V) |
| `@playwright/test` | dev, `web` | Escenarios de aceptación de punta a punta; los Server Components no se prueban con Vitest | Pruebas manuales únicamente |

No se añaden: librería de datos de cliente (SWR/TanStack Query), de estado, de validación
(Zod), de formularios, de internacionalización ni de componentes de UI.

## Verificaciones tempranas (spikes) y riesgos

Se hacen como las primeras tareas de `tasks.md`, antes de construir pantallas. Cada una tiene su
alternativa ya definida en [research.md](research.md).

| Spike | Qué se comprueba | Si falla |
|---|---|---|
| S1 | Que `cookies()` de una Server Action ve el `mb_access` renovado por `proxy.ts` en la **misma petición** (reescritura de la cabecera `cookie` reenviada) | La acción renueva por sí misma; las lecturas usan una redirección a un Route Handler de renovación (R3) |
| S2 | Que cada ícono del catálogo existe en `FontAwesome6` de `@expo/vector-icons` | Se quita del catálogo el que no exista en ambos |
| S3 | Que `next build` y `tsc` en Windows aceptan el alias `@api-client/*` hacia `../packages/` con importaciones solo de tipos | Copiar `schema.d.ts` a `web/src/lib/api/generated/` con el mismo script de generación |
| S4 | Que la validación de navegación instantánea (`next build`/`next dev`) acepta la estructura "layout estático + página bajo `<Suspense>`" para páginas que dependen de `searchParams` | `export const instant = false` solo en las rutas afectadas, con comentario |

Riesgos aceptados y declarados:

- Sin clave de idempotencia en el contrato, un envío cuya respuesta no llega puede dejar un
  registro guardado; el mensaje pide revisar el historial (R6).
- Edición concurrente desde dos pestañas: gana la última escritura (`PUT`).
- Si la sesión muere (no solo vence el acceso), el formulario en curso se pierde y se vuelve a la
  pantalla tras iniciar sesión.
- Cerrar sesión es local: el contrato no ofrece cierre en el servidor, así que el token de
  renovación sigue siendo válido hasta que venza (una semana) aunque se haya borrado la cookie.

## Complexity Tracking

> Sin violaciones de la constitución que justificar. Las dependencias nuevas están justificadas
> en la tabla anterior, como exige el principio VII.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
