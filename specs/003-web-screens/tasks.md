---

description: "Lista de tareas de 003-web-screens: pantallas de la web"
---

# Tasks: Pantallas de la web

**Input**: documentos de diseño en `/specs/003-web-screens/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/routes.md](contracts/routes.md), [contracts/actions.md](contracts/actions.md), [quickstart.md](quickstart.md) y el contrato [`contracts/openapi.yaml`](../../contracts/openapi.yaml) (fuente única de rutas y datos; **no cambia** en esta spec).

**Pruebas**: incluidas (constitución, principio V). En cada historia se escriben primero y deben fallar antes de implementar. Los Server Components no se prueban con Vitest: sus escenarios van en Playwright.

**Backend**: ninguno. No se toca `backend-mi-bolsillo/` (plan, "Cambios en el backend"), así que no aplica la skill `java-springboot`.

**Skills y documentación obligatorias para `/speckit-implement`**:

- Invocar la skill `vercel-react-best-practices` antes de escribir componentes, carga de datos o rendimiento, y leer las reglas que se citan en `research.md` R9.
- Leer la guía local de Next.js 16 en `web/node_modules/next/dist/docs/` antes de usar una API de Next (`web/AGENTS.md`: "This is NOT the Next.js you know"). Las API que importan aquí: `proxy`, `cookies`, `headers`, `connection`, Server Actions, `revalidatePath`, `<Suspense>`/`loading.tsx`, Cache Components.

## Formato: `[ID] [P?] [Story] Descripción`

- **[P]**: se puede ejecutar en paralelo (archivos distintos, sin dependencias pendientes).
- **[Story]**: historia de la spec (US1 a US5).

## Rutas y convenciones (aplican a todas las tareas)

- `web/` = carpeta de la aplicación; `…/src/` = `web/src/`; `…/tests/` = `web/tests/`. El resto de rutas son relativas a la raíz del monorepo. Comandos de npm desde Git Bash, o `npm.cmd` en PowerShell (los scripts `.ps1` están bloqueados).
- Código, rutas, archivos y componentes en **inglés**; comentarios, JSDoc, mensajes de commit y **todos los textos visibles en español** (principio VI). Commits con Conventional Commits en español, alcance `web`, `contracts` o `docs`.
- Tipos de la API solo con `import type { components, paths } from "@api-client/schema"`; **no se redeclara** ninguna entidad de la API. Las rutas (`/api/v1/...`) son literales en el código; la dirección base solo sale de `API_BASE_URL` (`web/.env`).
- Módulos que tocan sesión o API llevan `import "server-only"`. Ningún token, clave ni respuesta completa de la API llega a un componente de cliente ni a `console.*`. Sin variables de módulo con datos de la petición (`server-no-shared-module-state`).
- Sin archivos `index.ts` que re-exporten. Íconos de Font Awesome solo por archivo (`@fortawesome/free-solid-svg-icons/faXxx`).
- `transactionDate` es texto de punta a punta: nunca `new Date(...)` sobre un valor de la API ni del formulario.
- Todo campo opcional de una edición se envía siempre (`PUT` reemplaza): `budgetLimit`, `subcategoryId`, `icon` (con `null` cuando está vacío).
- Los mensajes de la API (`detail`, `errors[].message`) se muestran sin traducir; los textos propios son en español.
- Estilos: Tailwind 4, móvil primero (se diseña para 360 px y se amplía con `sm:`/`md:`/`lg:`); contraste WCAG 2.2 AA; etiquetas `<label>`, errores con `aria-describedby` y `role="alert"`.

---

## Phase 1: Setup (monorepo, dependencias y herramientas)

**Propósito**: rama, paquete del cliente generado y herramientas de la web.

- [X] T001 Crear la rama `feat/003-web-screens` a partir de `dev` (`git switch dev && git switch -c feat/003-web-screens`), como pide la constitución; el nombre ya figura en `specs/003-web-screens/plan.md`.
- [X] T002 Crear `packages/api-client/package.json` (`name: "@mi-bolsillo/api-client"`, `private: true`, `types: "src/schema.d.ts"`, devDependency `openapi-typescript` `7.13.0`, scripts `generate` = `openapi-typescript ../../contracts/openapi.yaml -o src/schema.d.ts` y `check` = `node scripts/check.mjs`) y ejecutar `npm install` en esa carpeta.
- [X] T003 [P] Crear `packages/api-client/scripts/check.mjs`: script de Node (sin `diff` ni `mktemp`, que no existen en Windows) que regenera el esquema a un archivo temporal de `os.tmpdir()` ejecutando el CLI de `openapi-typescript`, lo compara con `packages/api-client/src/schema.d.ts` y sale con código 1 y el mensaje "El contrato cambió: ejecuta npm run generate" si difieren.
- [X] T004 Ejecutar `npm run generate` en `packages/api-client` para crear y versionar `packages/api-client/src/schema.d.ts` (generado, no se edita a mano) y comprobar que `npm run check` sale con 0.
- [X] T005 En `web/` instalar las dependencias del plan con versiones exactas: `openapi-fetch@0.17.0`, `server-only`, `@fortawesome/free-solid-svg-icons@7.3.1`; de desarrollo `vitest@5.1.2`, `@vitejs/plugin-react@6.3.1`, `jsdom@31.2.0`, `@testing-library/react@16.3.3`, `@testing-library/dom`, `@playwright/test@1.66.0`, `yaml` (solo para T034). Actualiza `web/package.json` y `web/package-lock.json`. Sin SWR, Zod, `react-fontawesome` ni librería de i18n.
- [X] T006 En `web/package.json` añadir los scripts `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:watch` (`vitest`) y `e2e` (`playwright test`); en `web/tsconfig.json` añadir el alias `@api-client/*` → `../packages/api-client/src/*` en `paths` y `../packages/api-client/src/**/*.d.ts` en `include`.
- [X] T007 [P] En `web/eslint.config.mjs` añadir `no-restricted-imports` que prohíba importar desde `@fortawesome/free-solid-svg-icons` (raíz del paquete; solo se permiten las rutas `@fortawesome/free-solid-svg-icons/faXxx`) con el mensaje "Importa cada ícono por archivo (bundle-barrel-imports)".
- [X] T008 [P] Crear `web/vitest.config.ts` (`@vitejs/plugin-react`, alias `@/` → `src/` y `@api-client/` → `../packages/api-client/src/`, alias de `server-only` a un módulo vacío `web/tests/stubs/server-only.ts`, `include: ["tests/**/*.test.{ts,tsx}"]`, entorno `node` por defecto y `// @vitest-environment jsdom` en las pruebas de componentes) y `web/tests/setup.ts` con la limpieza de Testing Library.
- [X] T009 [P] Crear `web/playwright.config.ts` (solo Chromium, `baseURL` desde `E2E_BASE_URL` con `http://localhost:3000` por defecto, `testDir: "tests/e2e"`, sin `webServer`: la web y el backend los levanta quien ejecuta, ver `quickstart.md`).
- [X] T010 [P] Crear `web/.env.example` con `API_BASE_URL=http://localhost:8080` y un comentario en español: solo el origen del backend, sin barra final ni `/api/v1`, variable de servidor sin prefijo `NEXT_PUBLIC_`; el `web/.env` real no se versiona (ya lo cubre el `.gitignore` raíz; no crear `.gitignore` en `web/`).
- [X] T011 Verificación **S3**: crear `web/src/lib/api/types.ts` con `export type { paths, components } from "@api-client/schema";`, ejecutar `npm run typecheck` y `npm run build` en `web/` en Windows y anotar el resultado en `specs/003-web-screens/research.md` R4. Si falla, aplicar la alternativa del plan: copiar el esquema a `web/src/lib/api/generated/schema.d.ts` con el mismo script de generación y ajustar el alias.

**Checkpoint**: `npm run check` y `npm run typecheck` pasan; `npm test` corre (aunque sin pruebas todavía).

---

## Phase 2: Foundational (bloquea todas las historias)

**Propósito**: configuración, errores, sesión, proxy, tiempo, formato, validación base y piezas de interfaz comunes.

**⚠️ CRÍTICO**: ninguna historia empieza antes de terminar esta fase.

### Configuración, errores y cliente de la API

- [X] T012 [P] Escribir `web/tests/unit/api-config.test.ts`: `getApiBaseUrl()` falla con un mensaje que nombra `API_BASE_URL` si falta o no es una URL `http(s)` válida, quita una barra final y no admite valor por defecto.
- [X] T013 Implementar `web/src/lib/api/config.ts` (`import "server-only"`; lee `process.env.API_BASE_URL`; sin valor por defecto; error en español que nombra la variable).
- [X] T014 [P] Escribir `web/tests/unit/api-errors.test.ts` para `toApiProblem` (`data-model.md` §6): `400`→`validation` con `fields`, `401`→`unauthorized`, `404`→`not-found`, `409`→`conflict`, `422`→`business`; red caída, tiempo agotado (10 s), `5xx` y cuerpo que no es `ProblemDetail`→`unavailable`/`unknown` con "No pudimos comunicarnos con el servidor. Inténtalo de nuevo."; el `detail` y los `errors[].message` de la API pasan sin traducir.
- [X] T015 Implementar `web/src/lib/api/errors.ts` con `ApiProblem` (`kind`, `status`, `detail`, `fields`) y `toApiProblem(response|error)`; las creaciones que agotan el tiempo añaden "Antes de reintentar, revisa el historial: es posible que se haya guardado." (`contracts/actions.md`).
- [X] T016 [P] Escribir `web/tests/unit/form-state.test.ts` para `problemToFormState` y los tipos de `FormState` (`contracts/actions.md`): `errors[].field` va a `fieldErrors[campo]` si el campo existe en el formulario, si no a `formError`; sin `errors` el `detail` es `formError`; `values` se conserva.
- [X] T017 Implementar `web/src/lib/api/form-state.ts`: `FormState<TValues>` (`status`, `values`, `fieldErrors`, `formError`, `result`, `budget`) y `problemToFormState(problem, values, knownFields)`.
- [X] T018 [P] Escribir `web/tests/unit/safe-next.test.ts` para `safeNext`: devuelve el valor solo si empieza por exactamente una `/`, no empieza por `//` ni `/\`, no tiene esquema, host ni caracteres de control, y no empieza por `/login` ni `/register`; en otro caso `/`.
- [X] T019 Implementar `web/src/lib/session/safe-next.ts` (`safeNext(value)`), sin `server-only` (también lo usa el proxy).
- [X] T020 [P] Escribir `web/tests/unit/session-cookies.test.ts`: `setSessionCookies(login)` escribe `mb_access` con `Max-Age = accessTokenExpiresIn − 60` y `mb_refresh` con `Max-Age = refreshTokenExpiresIn`, ambas `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` solo en producción; `mb_refresh` no se reescribe al renovar; `clearSessionCookies()` borra ambas.
- [X] T021 Implementar `web/src/lib/session/cookies.ts` (`import "server-only"`; constantes de nombre y opciones, `setSessionCookies`, `setAccessCookie`, `clearSessionCookies`, `getAccessToken` con `React.cache`).
- [X] T022 [P] Escribir `web/tests/unit/require-session.test.ts` (con `next/headers` y `next/navigation` simulados): sin `mb_access` redirige a `/login?next=<x-mb-path>` pasando por `safeNext`; sin cabecera `x-mb-path`, `next` es `/`; la variante para Route Handler responde `401` JSON `{ "detail": … }` en vez de redirigir.
- [X] T023 Implementar `web/src/lib/session/require-session.ts` (`import "server-only"`): `requireSession()` devuelve el token o redirige; `requireSessionForRoute()` devuelve el token o una `Response` `401`; lee `x-mb-path` con `headers()`; nunca guarda estado en variables de módulo.
- [X] T024 Implementar `web/src/lib/api/client.ts` (`import "server-only"`): `createClient<paths>({ baseUrl })` de `openapi-fetch` con `fetch` que añade `Authorization: Bearer <mb_access>`, `AbortSignal.timeout(10_000)`, normaliza errores con `toApiProblem` y, ante un `401` con acceso presente, redirige a `/login?reason=expired&next=…` (usa `x-mb-path` + `safeNext`). No define ninguna ruta ni forma de datos propia. Depende de T013, T015, T021, T023.

### Proxy

- [X] T025 [P] Escribir `web/tests/unit/proxy.test.ts` con `NextRequest` simulados, una prueba por fila de `contracts/routes.md` ("Proxy"): estáticos fuera del `matcher`; `GET /login?reason=expired` borra cookies y pasa; ruta pública con `mb_refresh` sin `next-action` → 303 a `/`; ruta pública con `next-action` pasa sin tocar cookies; ruta privada sin `mb_refresh` → 303 a `/login?next=…`, excepto Server Action (pasa) y `/api/*` (`401` JSON); con `mb_refresh` y sin `mb_access` llama a `POST /api/v1/auth/refresh` (tiempo máximo 5 s): `200` guarda `mb_access` en respuesta y en la cabecera `cookie` reenviada, `401` → `/login?reason=expired&next=…`, red/`5xx` sigue sin cerrar sesión; con `mb_access` pasa sin llamar; toda ruta privada sobrescribe `x-mb-path` aunque el cliente la envíe.
- [X] T026 Implementar `web/src/proxy.ts` (convención Proxy de Next 16, `matcher` que excluye `_next/static`, `_next/image`, favicon y archivos con extensión) según `contracts/routes.md` y `research.md` R3; la llamada de renovación usa `API_BASE_URL` y `/api/v1/auth/refresh`; rutas públicas: solo `/login` y `/register` (todo lo demás es privado).

### Tiempo, formato y validación base

- [X] T027 [P] Escribir `web/tests/unit/time.test.ts` con reloj simulado: `formatBogota(date)` devuelve `AAAA-MM-DDTHH:mm` y el mes `AAAA-MM` de America/Bogota (UTC−5, sin horario de verano); `2026-12-01T04:59:00Z` es `2026-11-30T23:59`; `2026-12-01T05:00:00Z` es `2026-12-01T00:00`.
- [X] T028 Implementar `web/src/lib/time/bogota.ts` (`import "server-only"`): `formatBogota(date: Date)` (puro, `Intl.DateTimeFormat` creado una vez a nivel de módulo) y `getNowInBogota()` que hace `await connection()` (de `next/server`) antes de leer la hora, como exige Cache Components.
- [X] T029 [P] Escribir `web/tests/unit/format.test.ts`: dinero `45000.5` → `45.000,50` (`es-CO`, dos decimales); fecha `2026-12-02T14:30:00` → `02/12/2026 14:30` cortando la cadena, sin `Date`; `2026-12-31T23:59:59` se muestra `31/12/2026 23:59`; etiqueta de mes `2026-12` → `diciembre de 2026`.
- [X] T030 Implementar `web/src/lib/format/money.ts`, `web/src/lib/format/datetime.ts` y `web/src/lib/format/month.ts` (`Intl.NumberFormat`/`Intl.DateTimeFormat` creados una vez a nivel de módulo; la fecha y hora se formatean por texto).
- [X] T031 [P] Escribir `web/tests/unit/params.test.ts`: `parseMonth` acepta `^(?!0000)\d{4}-(0[1-9]|1[0-2])$` y devuelve `null` si es inválido; `parsePage` acepta enteros de 0 a 21474836 y `0` si no; `parseType` devuelve `INCOME`/`EXPENSE` o `null`.
- [X] T032 Implementar `web/src/lib/format/params.ts` (`parseMonth`, `parsePage`, `parseType`; la expresión regular se declara una vez a nivel de módulo).
- [X] T033 [P] Escribir `web/tests/unit/validation-core.test.ts`: `required`, `maxLength`, `email`, `passwordBytes` (8 a 72 caracteres **y como máximo 72 bytes en UTF-8**, con `TextEncoder`), `parseMoney` (acepta `.` o `,` como decimal; `12,5`→`12.5`; `1,234` y `12.345` fallan por más de 2 decimales; `0`, `-5`, texto y más de 10 enteros fallan; solo `> 0`, "hasta 10 dígitos enteros y 2 decimales"), `datetimeLocal` (`AAAA-MM-DDTHH:mm` o `…:ss`, sin zona ni milisegundos; se envía con `:00`); todos los mensajes en español.
- [X] T034 Implementar `web/src/lib/validation/core.ts` (funciones puras, sin dependencias) y `web/src/lib/validation/limits.ts` (constantes con los límites del contrato: nombre de usuario 100, email 150, clave 8–72, nombre de categoría y subcategoría 80, descripción 150, método 50, ícono 255, dinero 10 enteros y 2 decimales). Luego escribir `web/tests/contract/validation-limits.test.ts`, que lee `contracts/openapi.yaml` con `yaml` y comprueba que cada constante de `limits.ts` coincide con su `maxLength`/`minLength` del contrato.

### Interfaz común y verificación S1

- [X] T035 En `web/src/app/layout.tsx` poner `<html lang="es">`, metadatos en español y la fuente; en `web/src/app/globals.css` definir los tokens de color (contraste AA, también en modo oscuro), el anillo de foco visible y el tamaño mínimo táctil de 44 px; **no** pedir `cookies()` aquí (el layout raíz es estático).
- [X] T036 [P] Crear `web/src/components/ui/field.tsx` (`<label>` + control + mensaje de error con `aria-describedby`, `aria-invalid`) y `web/src/components/ui/button.tsx` (estado `pending` que deshabilita el botón y evita el doble envío).
- [X] T037 [P] Crear `web/src/components/ui/alert.tsx` (`role="alert"` para alertas y errores, `role="status"` para confirmaciones; ícono más texto, no solo color; las confirmaciones no desaparecen solas y se descartan con un botón) y `web/src/components/ui/error-summary.tsx` (resumen de errores del formulario que recibe el foco).
- [X] T038 [P] Crear `web/src/components/ui/skeleton.tsx` (esqueletos de lista y de formulario para `loading.tsx`/`<Suspense>`), `web/src/app/not-found.tsx` ("No encontrado", igual para un recurso ajeno que para uno inexistente) y `web/src/app/error.tsx` (componente de cliente con botón "Reintentar", mensaje genérico en español, sin detalle técnico).
- [X] T039 Verificación **S1**: con el backend levantado, crear una página y una Server Action **temporales** (`web/src/app/spike-s1/`) que lean `cookies()` y llamen a la API; borrar `mb_access` a mano y comprobar que la acción (POST) llega con el acceso ya renovado por `proxy.ts` y que el formulario no se pierde. Anotar el resultado en `specs/003-web-screens/research.md` R3. **Si falla**, aplicar la alternativa descrita en R3 (la acción renueva por sí misma y las lecturas pasan por un Route Handler `GET /session/refresh`) y añadir las tareas necesarias a `tasks.md`. Borrar `web/src/app/spike-s1/` al terminar.

**Checkpoint**: `npm test`, `npm run typecheck` y `npm run lint` pasan; S1 y S3 resueltas.

---

## Phase 3: User Story 1 — Entrar a la aplicación y mantener la sesión (Priority: P1) 🎯 MVP

**Goal**: registrarse, iniciar sesión, mantener la sesión abierta (renovación transparente, persistente entre visitas), proteger las pantallas privadas y cerrar sesión (CU-04, CU-05).

**Independent Test**: registrar una cuenta, iniciar sesión, llegar a la pantalla principal, abrir una pantalla privada sin sesión (lleva a login), cerrar el navegador y volver (sigue dentro), borrar `mb_access` (se renueva) y cerrar sesión (las pantallas privadas dejan de abrirse).

### Pruebas de US1 (escribir primero; deben fallar)

- [X] T040 [P] [US1] Escribir `web/tests/unit/auth-validation.test.ts`: registro — `name` "1 a 100 caracteres", `email` "formato de email, hasta 150 caracteres", `password` "8 a 72 caracteres y como máximo 72 bytes en UTF-8"; inicio de sesión — `email` válido hasta 150 y `password` no vacía; mensajes en español.
- [X] T041 [P] [US1] Escribir `web/tests/component/auth-forms.test.tsx` (`// @vitest-environment jsdom`): `LoginForm` y `RegisterForm` usan `noValidate`, muestran errores en español junto al campo, ponen el foco en el primer campo con error, deshabilitan el botón mientras envían, no muestran la clave por defecto (`type="password"`) y conservan lo escrito tras un error (excepto la clave).
- [X] T042 [P] [US1] Escribir `web/tests/e2e/session.spec.ts` (Playwright, email único `e2e-<marca de tiempo>@example.test`): escenarios 1 a 10 de la historia 1 de `spec.md` — registro y email repetido ("El email ya está registrado."), login correcto e incorrecto ("Email o clave incorrectos."), cookies `mb_access`/`mb_refresh` `HttpOnly` (no visibles en `document.cookie`), persistencia al cerrar y reabrir el contexto del navegador, renovación al borrar solo `mb_access`, `/expenses` sin sesión → `/login?next=%2Fexpenses` y vuelta tras iniciar sesión, `/login` con sesión → `/`, cerrar sesión borra ambas cookies; y (SC-010) tras cerrar sesión e iniciar con otra cuenta en el mismo contexto, ninguna pantalla ni la caché de rutas del cliente muestra datos de la cuenta anterior.

### Implementación de US1

- [X] T043 [US1] Implementar `web/src/lib/validation/auth.ts` (`validateRegister`, `validateLogin`) con las reglas de T040 y los límites de `limits.ts`.
- [X] T044 [US1] Implementar `web/src/actions/auth.ts` (`"use server"`): `registerAction` (valida, `register`, redirige a `/login?registered=1`), `loginAction` (valida, `login`, `setSessionCookies`, redirige a `safeNext(next)`), `logoutAction` (`clearSessionCookies()`, redirige a `/login`). `registerAction` y `loginAction` son públicas; los errores de la API pasan por `problemToFormState` sin traducir. La clave nunca se registra ni se devuelve en `values`.
- [X] T045 [P] [US1] Crear `web/src/components/forms/login-form.tsx` (cliente; título "Iniciar sesión" y botón "Ingresar" (CU-04); `useActionState(loginAction)`; `noValidate`; usa `validateLogin` al enviar; recibe por props los avisos `registered` y `reason=expired` y el `next` ya validado).
- [X] T046 [P] [US1] Crear `web/src/components/forms/register-form.tsx` (cliente; `useActionState(registerAction)`; `noValidate`; usa `validateRegister`; indica los límites de la clave: 8 a 72 caracteres).
- [X] T047 [P] [US1] Crear `web/src/app/(public)/login/page.tsx` y `web/src/app/(public)/register/page.tsx` (páginas que leen `searchParams` dentro de `<Suspense>`, con enlaces entre sí y textos en español).
- [X] T048 [US1] Crear `web/src/app/(private)/layout.tsx`: cáscara **estática** con el menú (Categorías, Ingresos, Gastos, Presupuesto) y el botón "Cerrar sesión" (formulario que invoca `logoutAction`), menú colapsable en anchos angostos sin depender de JavaScript (`<details>`), `{children}` dentro de `<Suspense>`; sin `await cookies()` en el layout.
- [X] T049 [US1] Crear `web/src/app/(private)/page.tsx` (pantalla principal: solo el menú de navegación, sin consultar datos propios) y eliminar la página de ejemplo `web/src/app/page.tsx`.
- [ ] T050 [US1] Verificación **S4**: ejecutar `npm run build` y `npm run dev` y comprobar que la validación de navegación instantánea no marca errores en `(private)` ni en `(public)`; si marca alguno por `searchParams`, mover la lectura a un componente bajo `<Suspense>` o, como último recurso, `export const instant = false` solo en esa ruta con comentario en español. Anotar el resultado en `specs/003-web-screens/research.md` R9.

**Checkpoint**: la historia 1 funciona de punta a punta y T040–T042 pasan. **MVP**.

---

## Phase 4: User Story 2 — Organizar categorías y subcategorías (Priority: P2)

**Goal**: listar, crear y modificar categorías (con logo y límite de presupuesto en las de gasto) y sus subcategorías (CU-03).

**Independent Test**: con sesión, crear una categoría de ingreso y una de gasto con límite, crear y editar una subcategoría, modificar la categoría, y comprobar el rechazo de nombres repetidos y el filtro por tipo.

### Pruebas de US2

- [X] T051 [P] [US2] Escribir `web/tests/unit/icon-catalog.test.ts`: cada `id` cumple `^[a-z0-9-]{1,64}$` y es único; hay entre 50 y 70 entradas; cada `label` en español no está vacío; existe el ícono de reemplazo `circle-question`; `getIcon(idDesconocido)` devuelve el de reemplazo sin lanzar.
- [X] T052 [P] [US2] Escribir `web/tests/unit/category-validation.test.ts`: categoría — `name` "1 a 80 caracteres, sin espacios extremos", `type` "INCOME o EXPENSE (solo al crear; después es de solo lectura)", `icon` "obligatorio, identificador del catálogo", `budgetLimit` "solo si type = EXPENSE; vacío = sin límite (null); valor > 0 con 10 enteros y 2 decimales"; subcategoría — `name` "1 a 80 caracteres", `icon` "opcional: identificador del catálogo o null".
- [X] T053 [P] [US2] Escribir `web/tests/component/category-forms.test.tsx` (`jsdom`): el campo de límite no aparece con el tipo ingreso; en edición el tipo se muestra pero no es editable; el selector de ícono es obligatorio en categorías y ofrece "Sin logo" en subcategorías; el selector es navegable con teclado y filtra por nombre.
- [X] T054 [P] [US2] Escribir `web/tests/e2e/categories.spec.ts`: escenarios 1 a 10 de la historia 2 de `spec.md` (estado vacío, crear con logo, límite, nombre repetido de categoría y de subcategoría con el mensaje de la API, modificar y quitar el límite, quitar el logo de una subcategoría, filtro por tipo).

### Implementación de US2

- [X] T055 [US2] Crear `web/src/lib/icons/catalog.ts` con el catálogo curado (≈60 entradas `IconEntry` de `data-model.md` §5: `id` kebab-case, `label` en español, `definition`), importando **cada ícono por archivo** (`import { faUtensils } from "@fortawesome/free-solid-svg-icons/faUtensils"`) y conservando el comentario de licencia (CC BY 4.0). Punto de partida de ids: `utensils`, `burger`, `pizza-slice`, `mug-hot`, `cart-shopping`, `basket-shopping`, `bus`, `car`, `taxi`, `motorcycle`, `plane`, `gas-pump`, `house`, `bolt`, `droplet`, `wifi`, `mobile-screen`, `tv`, `shirt`, `heart-pulse`, `pills`, `stethoscope`, `tooth`, `dumbbell`, `graduation-cap`, `book`, `school`, `gamepad`, `film`, `music`, `ticket`, `gift`, `cake-candles`, `paw`, `baby`, `briefcase`, `building-columns`, `money-bill-wave`, `coins`, `piggy-bank`, `wallet`, `credit-card`, `chart-line`, `hand-holding-dollar`, `sack-dollar`, `receipt`, `file-invoice-dollar`, `screwdriver-wrench`, `broom`, `spa`, `scissors`, `umbrella-beach`, `suitcase`, `laptop`, `handshake`, `truck`, `tree`, y el de reemplazo `circle-question`; exportar `getIcon(id)` y `iconCatalog`.
- [X] T056 [US2] Verificación **S2**: en una carpeta temporal fuera del repositorio (no tocar `mobile/`) instalar `@expo/vector-icons`, leer el mapa de glifos de `FontAwesome6` y comprobar que cada `id` de `catalog.ts` existe; quitar del catálogo los que no existan en ambos y anotar el resultado y la fecha en `specs/003-web-screens/research.md` R5. Repetir si T051 deja de cumplirse (mínimo 50 entradas).
- [X] T057 [P] [US2] Crear `web/src/components/ui/category-icon.tsx` (componente de **servidor**, sin JavaScript de cliente): pinta un `<svg>` en línea desde `getIcon(id)` con `aria-hidden="true"` y `focusable="false"`; el ícono de reemplazo cuando el `id` no está en el catálogo; el nombre accesible lo da el texto vecino.
- [X] T058 [US2] Crear `web/src/components/forms/icon-picker.tsx` (cliente): rejilla de botones tipo `radiogroup` navegable con teclado, búsqueda por `label`, prop `optional` que añade la opción "Sin logo" (valor `null`); se carga con `next/dynamic` desde los formularios de categoría y subcategoría (`bundle-dynamic-imports`).
- [X] T059 [US2] Implementar `web/src/lib/validation/category.ts` (`validateCategory`, `validateSubcategory`) con las reglas de T052 y `limits.ts`.
- [X] T060 [US2] Crear `web/src/lib/api/reads.ts` con lecturas del servidor envueltas en `React.cache` con argumentos primitivos: `getCategories(type)`, `getCategory(categoryId)`, `getSubcategories(categoryId)`, `getSubcategory(categoryId, subcategoryId)` (operaciones `listCategories`, `getCategory`, `listSubcategories`, `getSubcategory`); devuelven `ApiProblem` o datos, y un `404` se traduce con `notFound()`.
- [X] T061 [P] [US2] Implementar `web/src/actions/categories.ts` (`"use server"`, `requireSession()` primero): `createCategoryAction` (`createCategory`, redirige a `/categories?created=1`, `revalidatePath("/categories")`) y `updateCategoryAction(categoryId, …)` (`replaceCategory` con `PUT` y cuerpo completo: `name`, `icon` y `budgetLimit` número o `null`; para ingresos siempre `null`; `revalidatePath` de `/categories`, `/categories/[id]` y `/budget`).
- [X] T062 [P] [US2] Implementar `web/src/actions/subcategories.ts` (`"use server"`, `requireSession()` primero): `createSubcategoryAction(categoryId, …)` (`createSubcategory`, redirige a `/categories/[id]?created=1`) y `updateSubcategoryAction(categoryId, subcategoryId, …)` (`replaceSubcategory` con `PUT`; `icon` siempre enviado, `null` si "Sin logo"; `revalidatePath("/categories/[id]")`).
- [X] T063 [P] [US2] Crear `web/src/components/forms/category-form.tsx` (cliente; botón "Guardar" (CU-03); modos crear/editar; tipo como opción solo al crear; campo de límite solo con el tipo gasto; `IconPicker` obligatorio; `useActionState`; `noValidate`).
- [X] T064 [P] [US2] Crear `web/src/components/forms/subcategory-form.tsx` (cliente; modos crear/editar; `IconPicker` opcional con "Sin logo").
- [X] T065 [US2] Crear `web/src/app/(private)/categories/page.tsx` y `loading.tsx`: lista de categorías con `CategoryIcon`, nombre, tipo y límite, filtro por tipo vía `?type=` (`parseType`), estado vacío con invitación a crear la primera, aviso "Guardado" con `?created=1`.
- [X] T066 [US2] Crear `web/src/app/(private)/categories/new/page.tsx` (formulario de nueva categoría).
- [X] T067 [US2] Crear `web/src/app/(private)/categories/[categoryId]/page.tsx` y `loading.tsx`: lee `getCategory` y `getSubcategories` **en paralelo** (`Promise.all`), formulario de edición (tipo de solo lectura), lista de subcategorías con enlaces de edición y "Nueva subcategoría", aviso con `?created=1`.
- [X] T068 [P] [US2] Crear `web/src/app/(private)/categories/[categoryId]/subcategories/new/page.tsx` y `web/src/app/(private)/categories/[categoryId]/subcategories/[subcategoryId]/page.tsx` (formulario de subcategoría; la categoría padre se muestra pero no se puede cambiar).

**Checkpoint**: T051–T054 pasan; la historia 2 funciona sola sobre la 1.

---

## Phase 5: User Story 3 — Registrar ingresos y gastos (Priority: P3)

**Goal**: registrar un ingreso o un gasto (CU-01, CU-02) con categoría del tipo correcto, subcategoría opcional de esa categoría, fecha y hora en Bogotá, y mostrar la alerta de presupuesto que devuelve la API.

**Independent Test**: con categorías creadas, registrar un ingreso y un gasto, ver la confirmación con el mes, y registrar un gasto que supere el límite para ver la alerta sin que el gasto se trate como un error.

### Pruebas de US3

- [ ] T069 [P] [US3] Escribir `web/tests/unit/transaction-validation.test.ts`: `categoryId` "obligatorio; categoría propia del tipo del formulario"; `subcategoryId` "opcional (null); debe ser de la categoría elegida"; `description` "1 a 150 caracteres"; `amount` "> 0, hasta 10 dígitos enteros y 2 decimales (Money)"; `receiptMethod`/`paymentMethod` "1 a 50 caracteres"; `transactionDate` "AAAA-MM-DDTHH:mm o …:ss, sin zona ni milisegundos; se envía con segundos"; el cuerpo enviado siempre incluye `subcategoryId` (número o `null`).
- [ ] T070 [P] [US3] Escribir `web/tests/component/transaction-form.test.tsx` (`jsdom`, `fetch` simulado): solo se ofrecen las categorías recibidas; al elegir una categoría se pide `/api/categories/<id>/subcategories` **desde el manejador `onChange`** (no desde un efecto) y se guarda en un `Map` local; al cambiar de categoría la subcategoría se vacía y aparece el aviso "La subcategoría se quitó porque pertenece a otra categoría"; la fecha y hora vienen rellenas con la prop recibida; errores en español junto a cada campo; con `budget` y `alert` se muestra un bloque `role="alert"` con el texto exacto de la API, lo gastado, el límite y el porcentaje; sin alerta solo el porcentaje; el gasto guardado no se presenta como error.
- [ ] T071 [P] [US3] Escribir `web/tests/unit/subcategories-route.test.ts`: `GET /api/categories/[categoryId]/subcategories` responde `401` JSON sin sesión, `400` si `categoryId` no es un entero positivo, `200` con `[{ id, name }]` **solo** esos dos campos, `Cache-Control: no-store`, y no expone el token.
- [ ] T072 [P] [US3] Escribir `web/tests/e2e/transactions-create.spec.ts`: escenarios 1 a 10 de la historia 3 de `spec.md` — ingreso y gasto completos, categorías solo del tipo del formulario, subcategoría de la categoría elegida, fecha por defecto en Bogotá, errores en español (vacíos, `0`, `-5`, `1,234`, `12.345`), alerta al superar el límite (gasto de 90 y luego de 20 con límite 100), sin categorías → enlace a "Categorías", error de reglas que conserva lo escrito, la ruta de la API interceptada para simular el backend caído (mensaje genérico en español, formulario conservado y "Reintentar"), y un movimiento a las 23:59 del último día de un mes que aparece en ese mes aunque cambie la zona horaria del navegador.

### Implementación de US3

- [ ] T073 [US3] Implementar `web/src/lib/validation/transaction.ts` (`validateTransaction(kind, values)`) con las reglas de T069, `parseMoney` y `datetimeLocal`; devuelve el cuerpo (`IncomeRequest`/`ExpenseRequest`) con `transactionDate` ya con segundos (`:00`) y `amount` como número.
- [ ] T074 [P] [US3] Crear `web/src/app/api/categories/[categoryId]/subcategories/route.ts` (único Route Handler): `requireSessionForRoute()` primero, valida `categoryId`, llama a `listSubcategories`, devuelve solo `{ id, name }[]` con `Cache-Control: no-store`; errores con el mensaje de la API o el genérico (`contracts/routes.md`).
- [ ] T075 [P] [US3] Crear `web/src/components/budget/budget-consumption.tsx` (presentacional, sin estado): lo gastado, el límite y el porcentaje que entrega la API (no se calcula nada); si `alert` no es nulo, bloque `role="alert"` destacado con ícono y el texto exacto; sin límite muestra solo lo gastado.
- [ ] T076 [P] [US3] Implementar `web/src/actions/incomes.ts` (`"use server"`, `requireSession()` primero) con `createIncomeAction` (`createIncome`; éxito → `status: "success"` con `result`; `revalidatePath("/incomes")`).
- [ ] T077 [P] [US3] Implementar `web/src/actions/expenses.ts` (`"use server"`, `requireSession()` primero) con `createExpenseAction` (`createExpense`; éxito → `status: "success"` con `result` y `budget`; `revalidatePath("/expenses")` y `revalidatePath("/budget")`).
- [ ] T078 [US3] Crear `web/src/components/forms/transaction-form.tsx` (cliente; títulos "Registrar ingresos" y "Registrar gastos" y botones "Agregar ingreso" y "Agregar gasto" (CU-01, CU-02); `kind: "income" | "expense"`; recibe categorías `{id, name}` y la fecha y hora por defecto como props; `useActionState`; `noValidate`; selector de categoría y de subcategoría con carga en `onChange` y `Map` por categoría; valor como texto con `inputMode="decimal"`; método de pago o de recepción con sugerencias "Efectivo" y "Transferencia" sin restringir; panel de confirmación con enlace al mes donde quedó el registro, `BudgetConsumption` y opción "Registrar otro"). Las props llevan solo los campos que el cliente usa (`server-serialization`).
- [ ] T079 [P] [US3] Crear `web/src/app/(private)/incomes/new/page.tsx` y `web/src/app/(private)/expenses/new/page.tsx`: leen `getCategories("INCOME" | "EXPENSE")` y `getNowInBogota()` **en paralelo**; sin categorías del tipo muestran la explicación y el enlace a `/categories/new`.

**Checkpoint**: T069–T072 pasan; se pueden registrar movimientos y ver la alerta.

---

## Phase 6: User Story 4 — Historial de un mes y modificación (Priority: P4)

**Goal**: ver el historial de ingresos y de gastos de un mes (más reciente primero, paginado, mes actual por defecto, cambio de mes) y modificar un movimiento.

**Independent Test**: con movimientos en dos meses, ver el mes actual, cambiar de mes, paginar, abrir un movimiento, modificarlo (incluida su fecha y su categoría) y comprobar que el historial lo refleja en el mes correcto.

### Pruebas de US4

- [ ] T080 [P] [US4] Escribir `web/tests/unit/month-options.test.ts`: `buildMonthOptions(current, selected)` devuelve 36 meses hacia atrás y 12 hacia delante desde el mes actual, en orden, con etiquetas en español, y añade el mes seleccionado si queda fuera del rango; también `previousMonth`/`nextMonth` cruzando el cambio de año (`2026-01` → `2025-12`).
- [ ] T081 [P] [US4] Escribir `web/tests/component/history-controls.test.tsx` (`jsdom`): `MonthPicker` es un `<form method="get">` con un `<select name="month">`, enlaces anterior/siguiente y funciona sin JavaScript; cambiar de mes no conserva `page`; `Pagination` muestra "Página X de Y" y el total de registros, deshabilita anterior en la primera y siguiente en la última, y distingue "mes sin movimientos" de "No hay registros en esta página" (con enlace a la primera página).
- [ ] T082 [P] [US4] Escribir `web/tests/e2e/history-edit.spec.ts`: escenarios 1 a 10 de la historia 4 de `spec.md` — orden del más reciente al más antiguo, cambio de mes y URL `?month=`, paginación con más de 20 registros y `?page=999`, estado vacío, detalle completo, modificar valor/fecha/categoría/método, quitar la subcategoría, que cambiar la fecha a otro mes lo mueva de mes, alerta al modificar un gasto sobre el límite, `/expenses/999999` → "No encontrado", y ausencia de cualquier botón de borrado.

### Implementación de US4

- [ ] T083 [US4] Implementar `web/src/lib/format/month-options.ts` (`buildMonthOptions`, `previousMonth`, `nextMonth`) según T080.
- [ ] T084 [P] [US4] Crear `web/src/components/list/month-picker.tsx` (servidor o presentacional sin estado): formulario `GET` con `<select name="month">`, botón "Ver" y enlaces "Mes anterior"/"Mes siguiente"; indica el mes mostrado; no usa `<input type="month">`.
- [ ] T085 [P] [US4] Crear `web/src/components/list/pagination.tsx`: enlaces Anterior/Siguiente que conservan `month`, "Página X de Y" y el total, y el aviso de página fuera de rango.
- [ ] T086 [P] [US4] Crear `web/src/components/list/transaction-list.tsx` (servidor): por elemento, descripción, valor con `formatMoney`, fecha y hora con `formatDateTime` (por texto), categoría con su ícono, subcategoría si tiene, método y enlace al detalle; estado vacío con invitación a registrar uno; sin botón de borrado.
- [ ] T087 [US4] Ampliar `web/src/lib/api/reads.ts` con `getIncomes(month, page)`, `getExpenses(month, page)`, `getIncome(id)` y `getExpense(id)` (`listIncomes`, `listExpenses`, `getIncome`, `getExpense`; `React.cache` con argumentos primitivos; `404` → `notFound()`).
- [ ] T088 [US4] Crear (títulos de página "Mis ingresos" y "Mis gastos", CU-01 y CU-02) `web/src/app/(private)/incomes/page.tsx` y `loading.tsx` y `web/src/app/(private)/expenses/page.tsx` y `loading.tsx`: leen `searchParams` y `getNowInBogota()` dentro de `<Suspense>`, aplican `parseMonth`/`parsePage` (inválido → mes actual / página 0), muestran `MonthPicker`, `TransactionList` y `Pagination`, y el enlace "Registrar ingreso/gasto".
- [ ] T089 [P] [US4] Ampliar `web/src/actions/incomes.ts` con `updateIncomeAction(incomeId, …)` (`replaceIncome`, `PUT` con cuerpo completo, `subcategoryId` siempre presente; `revalidatePath("/incomes")`).
- [ ] T090 [P] [US4] Ampliar `web/src/actions/expenses.ts` con `updateExpenseAction(expenseId, …)` (`replaceExpense`, `PUT` con cuerpo completo; devuelve `budget`; `revalidatePath("/expenses")` y `revalidatePath("/budget")`).
- [ ] T091 [US4] Ampliar `web/src/components/forms/transaction-form.tsx` con el modo edición (valores iniciales, `id`, categoría y subcategoría precargadas, sin "Registrar otro", confirmación "Cambios guardados", `BudgetConsumption` y alerta en gastos) reutilizando la lógica de T078.
- [ ] T092 [US4] Crear `web/src/app/(private)/incomes/[incomeId]/page.tsx` y `web/src/app/(private)/expenses/[expenseId]/page.tsx`: leen el movimiento y las categorías del tipo **en paralelo**, luego las subcategorías de su categoría, y muestran el formulario de edición ya rellenado (detalle y edición son la misma pantalla); un identificador inexistente o ajeno muestra `not-found`.

**Checkpoint**: T080–T082 pasan; las historias 1 a 4 funcionan.

---

## Phase 7: User Story 5 — Gasto por categoría en un mes (Priority: P5)

**Goal**: ver para un mes lo gastado en cada categoría de gasto, con límite, porcentaje y alerta cuando se supera (CU-02, CU-03).

**Independent Test**: con una categoría con límite superado, una con límite sin superar y una sin límite, abrir el resumen y comprobar valores y alerta solo en la superada; cambiar de mes y ver que cambian.

### Pruebas de US5

- [ ] T093 [P] [US5] Escribir `web/tests/component/budget-row.test.tsx` (`jsdom`): fila con límite sin superar (gastado, límite, porcentaje, sin alerta); superada (porcentaje mayor que 100 y bloque `role="alert"` con el texto exacto de la API); sin límite (solo lo gastado, sin límite, porcentaje ni alerta); fila de error con "Reintentar" que no afecta a las demás filas; ningún porcentaje ni alerta se calculan en la web.
- [ ] T094 [P] [US5] Escribir `web/tests/e2e/budget.spec.ts`: escenarios 1 a 6 de la historia 5 de `spec.md` — lo gastado por categoría del mes actual, límite sin superar, límite superado con alerta, categoría sin límite, cambio de mes que recalcula, y estado vacío sin categorías de gasto.

### Implementación de US5

- [ ] T095 [P] [US5] Crear `web/src/components/budget/budget-row.tsx` (fila con `CategoryIcon`, nombre, `BudgetConsumption` y, en fallo, un estado de error de la fila con enlace "Reintentar" que conserva `month`).
- [ ] T096 [US5] Ampliar `web/src/lib/api/reads.ts` con `getCategoryBudget(categoryId, month)` (`getCategoryBudget`; `React.cache` con argumentos primitivos).
- [ ] T097 [US5] Crear `web/src/app/(private)/budget/page.tsx` y `loading.tsx`: lee `?month=` (`parseMonth`), obtiene `getCategories("EXPENSE")` y encadena, **por categoría**, `getCategoryBudget` con `Promise.allSettled` (`server-parallel-nested-fetching`: una categoría lenta o con error no bloquea a las demás), muestra `MonthPicker` y una `BudgetRow` por categoría, y el estado vacío con enlace a crear una categoría de gasto.

**Checkpoint**: T093–T094 pasan; las cinco historias funcionan.

---

## Phase 8: Polish y verificación transversal

**Propósito**: documentación, accesibilidad, rendimiento, seguridad y validación final.

- [ ] T098 [P] Escribir `web/README.md` (reemplaza el de ejemplo de `create-next-app`): para qué sirve la web, estructura de `src/`, cómo configurar `web/.env` (`API_BASE_URL`), cómo levantarla y probarla (enlace a `specs/003-web-screens/quickstart.md`), la regla de importar íconos por archivo, y la **atribución de Font Awesome Free** (íconos CC BY 4.0, código MIT).
- [ ] T099 [P] Actualizar `README.md` de la raíz: la fila y la sección de `web/` (hoy dicen "sin pantallas propias"), la mención de `packages/api-client/` (ya existe) y el estado de lo que falta; no tocar lo del backend.
- [ ] T100 [P] Revisión de accesibilidad y de diseño adaptable (FR-035, SC-011): recorrer cada pantalla solo con teclado (orden de foco, foco al primer error y al título tras navegar, objetivos de 44 px), a 360 px sin desplazamiento horizontal, contraste AA y que ningún estado dependa solo del color; corregir lo que falle en `web/src/components/` y `web/src/app/globals.css`.
- [ ] T101 Revisión de rendimiento con las reglas de `vercel-react-best-practices` citadas en `research.md` R9: sin lecturas en serie independientes, sin barriles de íconos (`grep` de `free-solid-svg-icons"` sin ruta), componentes de cliente con props mínimas, `next/dynamic` del selector de ícono, y `npm run build` sin avisos de navegación instantánea.
- [ ] T102 Revisión de seguridad (principio IV): ningún módulo de `web/src/lib/session/` ni `web/src/lib/api/` es importable desde un componente de cliente (`server-only`), ningún `NEXT_PUBLIC_` ni `console.*` con tokens o claves, `API_BASE_URL` solo en servidor, todas las acciones y el Route Handler llaman a `requireSession()` dentro de sí, y los datos de una cuenta no quedan tras cerrar sesión (SC-010).
- [ ] T103 Ejecutar la guía `specs/003-web-screens/quickstart.md` completa contra el backend real: las cinco historias, los casos transversales (backend caído, doble clic, otra cuenta en el mismo navegador) la medición manual de SC-001, SC-002 y SC-003 (sección "Cómo medir SC-001 a SC-003") y la de SC-008 (sembrar unos 300 movimientos en un mes, comprobar que cada página carga en menos de 2 s y que se llega a cualquier página en no más de 3 interacciones); anotar resultados y desvíos en las notas de `specs/003-web-screens/checklists/ux-security.md`.
- [ ] T104 Ejecutar el conjunto completo y dejarlo en verde: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` en `web/`; `npm run check` en `packages/api-client/`; y `npm run e2e` con el backend levantado (usuario único por ejecución; sin `./mvnw test` a la vez sobre el mismo esquema). Una tarea no está terminada si sus pruebas no pasan (principio V).
- [ ] T105 Cierre de la spec: revisar con `specs/003-web-screens/checklists/ux-security.md` que las decisiones del plan se cumplen en el código y dejar el resultado como notas; **no marcar** los ítems (los marca el revisor); confirmar que no hubo cambios en `contracts/openapi.yaml` ni en `backend-mi-bolsillo/`.

---

## Dependencies & Execution Order

### Orden de las fases

- **Phase 1 (Setup)**: sin dependencias. T001 → T002 → T004; T003 puede ir con T002; T005 a T006 en serie (ambos editan `web/package.json`); T007–T010 en paralelo tras T005; T011 tras T004 y T006.
- **Phase 2 (Foundational)**: depende de la Fase 1; **bloquea todas las historias**. Dentro: cada par prueba → implementación; T024 depende de T013, T015, T021, T023; T026 de T019 y T021; T039 (S1) de T026, T035 y T036–T038.
- **Fases 3 a 7 (historias)**: dependen de la Fase 2. Orden de prioridad: US1 → US2 → US3 → US4 → US5.
- **Phase 8 (Polish)**: depende de las historias que se vayan a entregar.

### Dependencias entre historias

- **US1 (P1)**: sin dependencias de otras historias; es el MVP y la base de sesión de todas.
- **US2 (P2)**: usa la sesión de US1; independiente en lo demás.
- **US3 (P3)**: necesita categorías (US2) para poder registrar (precondición de CU-01/CU-02); usa `BudgetConsumption` y el formulario creados aquí.
- **US4 (P4)**: necesita movimientos (US3); amplía `transaction-form.tsx`, `incomes.ts`, `expenses.ts` y `reads.ts` (T091, T089–T090, T087 después de sus pares de US3/US2).
- **US5 (P5)**: necesita categorías de gasto (US2) y gastos (US3); reutiliza `MonthPicker` (T084) y `BudgetConsumption` (T075).

### Dentro de cada historia

Pruebas (que fallan) → validación → lecturas/acciones → componentes → páginas. Los archivos compartidos (`reads.ts`, `incomes.ts`, `expenses.ts`, `transaction-form.tsx`) se amplían en serie, nunca en paralelo.

## Parallel Examples

```text
# Fase 1, tras T005:
T007 eslint.config.mjs · T008 vitest.config.ts · T009 playwright.config.ts · T010 web/.env.example

# Fase 2, pruebas de módulos distintos:
T012 api-config · T014 api-errors · T016 form-state · T018 safe-next · T020 session-cookies · T022 require-session · T025 proxy · T027 time · T029 format · T031 params · T033 validation-core

# Historia 1, pruebas a la vez:
T040 auth-validation · T041 auth-forms · T042 e2e session
# Historia 1, formularios y páginas:
T045 login-form · T046 register-form · T047 páginas login y register

# Historia 2:
T051 icon-catalog · T052 category-validation · T053 category-forms · T054 e2e categories
T061 actions/categories · T062 actions/subcategories · T063 category-form · T064 subcategory-form

# Historia 4:
T084 month-picker · T085 pagination · T086 transaction-list · T089 update income · T090 update expense
```

## Implementation Strategy

### MVP primero (solo la historia 1)

1. Fase 1 (Setup) y Fase 2 (Foundational), incluidas las verificaciones S1 y S3.
2. Fase 3 (US1): registro, inicio de sesión, sesión persistente y renovación, protección de pantallas, cierre de sesión.
3. **Parar y validar**: ejecutar T040–T042 y el recorrido de la historia 1 de `quickstart.md`. Es demostrable aunque aún no haya datos.

### Entrega incremental

1. Setup + Foundational → base lista.
2. US1 → sesión (MVP).
3. US2 → categorías (precondición de los movimientos).
4. US3 → registrar ingresos y gastos con alerta.
5. US4 → historial y edición.
6. US5 → resumen de presupuesto.
7. Polish → documentación, accesibilidad, rendimiento, seguridad y cierre.

Cada historia agrega valor sin romper las anteriores y puede validarse por separado con su prueba de Playwright.

## Notes

- `[P]` solo cuando los archivos son distintos y no hay dependencia pendiente.
- Las pruebas de cada historia se escriben primero y deben fallar antes de implementar.
- Confirmar cada tarea con sus pruebas; commits pequeños en español con Conventional Commits y alcance `web`/`contracts`/`docs`.
- Si S1 (T039) falla, `tasks.md` debe ampliarse con la alternativa de `research.md` R3 antes de seguir con las historias.
- Evitar: tareas vagas, dos tareas editando el mismo archivo a la vez, dependencias entre historias que rompan su independencia.
