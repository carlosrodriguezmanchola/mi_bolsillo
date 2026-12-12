# Investigación (Fase 0): Pantallas de la web

**Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md) | **Fecha**: 2026-12-11

No quedan `NEEDS CLARIFICATION`. Cada decisión indica lo investigado, la razón y las alternativas.
Lo que se verificó en la documentación local de Next.js 16 (`web/node_modules/next/dist/docs/`,
como exige `web/AGENTS.md`) se cita con su archivo. Las decisiones marcadas **[verificar]**
dependen de un comportamiento que la documentación no confirma del todo; el plan las convierte
en una verificación temprana (spikes S1 a S4) con alternativa ya definida.

---

## R1. Dónde se guarda la sesión (token de acceso y de renovación)

**Decisión**: dos cookies `httpOnly` que escribe el servidor de Next.js; JavaScript del
navegador nunca ve los tokens.

| Cookie | Contenido | `Max-Age` | Otros atributos |
|---|---|---|---|
| `mb_access` | token de acceso | `accessTokenExpiresIn − 60` s (la API entrega 3600) | `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` solo en producción |
| `mb_refresh` | token de renovación | `refreshTokenExpiresIn` s (la API entrega 604800), fijado **una sola vez al iniciar sesión** | igual |

- La renovación solo reemplaza `mb_access`. El contrato dice que `/auth/refresh` no entrega un
  nuevo token de renovación ni extiende el actual, así que `mb_refresh` no se reescribe nunca y
  la sesión muere exactamente una semana después de iniciar sesión (FR-006).
- Los 60 s de margen en `mb_access` evitan enviar un token que vence en vuelo.
- Cerrar sesión borra ambas cookies (FR-008). Persisten al cerrar el navegador porque tienen
  `Max-Age` y no son de sesión (FR-005b).
- No se guarda la clave en ningún sitio (FR-009): llega al servidor de Next solo dentro de la
  acción de inicio de sesión y se reenvía al backend.
- El aislamiento entre cuentas (FR-034, SC-010) se logra porque no hay estado del usuario en el
  navegador: nada en `localStorage`, ni caché de datos de cliente, ni estado global en módulos
  del servidor (`server-no-shared-module-state`). Cambiar de cuenta es cambiar de cookies.

**Razón**: la API entrega los tokens en el cuerpo JSON, así que alguien debe guardarlos. Una
cookie `httpOnly` es la única opción que un script inyectado (XSS) no puede leer, que sobrevive
al cierre del navegador y que viaja sola a las rutas del servidor de Next. Cumple FR-005b,
FR-008, FR-009 y FR-034 sin código de cliente.

**Alternativas**

| Alternativa | Por qué se descarta |
|---|---|
| `localStorage` | Lo lee cualquier script de la página: un XSS roba la sesión de una semana. Obliga a llamar a la API desde el navegador (ver R2). |
| `sessionStorage` | Se pierde al cerrar la pestaña: incumple FR-005b. Mismo riesgo de XSS. |
| Token de acceso en memoria + renovación en cookie | Más piezas y el acceso se pierde al recargar (cada recarga renueva). Solo tiene sentido si el navegador llama directo a la API. |
| Cookie cifrada con `iron-session`/similar | Cifrar un JWT que ya está firmado no aporta nada aquí; añade una dependencia y un secreto nuevo (principio VII). |

**Cookies y Cache Components**: leer `cookies()` es acceso en tiempo de petición; solo puede
vivir bajo `<Suspense>` (ver R9). `"use cache: private"` no se usa: los datos de la API son por
usuario y cambian con cada mutación, no se cachean (YAGNI).

---

## R2. Cómo se llama a la API desde el navegador

La pregunta literal es si el navegador llama al backend. **Decisión: no.** El navegador solo
habla con el servidor de Next.js (mismo origen); este llama al backend con el token de la
cookie. Las lecturas ocurren en Server Components, las escrituras en Server Actions y la única
lectura disparada por una interacción (subcategorías al cambiar de categoría) en un Route
Handler propio. Se basa en `app/guides/backend-for-frontend.md` y `app/getting-started/mutating-data.md`.

**Comparación**

| | A. Navegador → Next → backend (elegida) | B. Navegador → backend directo |
|---|---|---|
| Cambio en el backend | **Ninguno** | **Obligatorio**: no existe configuración CORS (`grep -ri cors backend-mi-bolsillo/src` no devuelve nada). Habría que declarar un origen permitido en `SecurityConfig`, lo que activa la skill `java-springboot` y pruebas de integración. |
| Dónde viven los tokens | Cookies `httpOnly` | `localStorage` o memoria: legibles por JS |
| Renovación al vencer el acceso | En el servidor, sin que el usuario lo note (R3) | En el navegador: interceptor, cola de peticiones, condiciones de carrera entre pestañas |
| JavaScript enviado al navegador | Casi ninguno para leer datos | Cliente de API + estado + caché en el navegador |
| Dirección del backend | Solo en `web/.env` (`API_BASE_URL`), variable de servidor no pública | Expuesta al navegador |
| Coste | Un salto más por petición (red local o interna) | Ninguno extra |

**Razón**: el contrato y la constitución (principio IV) piden que el secreto de sesión no quede
expuesto, y el spec pidió declarar cualquier cambio de backend mínimo en el plan. La opción A
no necesita ninguno. El salto extra es despreciable frente a SC-008 (menos de 2 s por página).

**Dónde va la dirección del backend y dónde van las rutas** (decisión del usuario):

| Qué | Dónde | Ejemplo |
|---|---|---|
| Dirección base del backend (cambia por entorno) | `web/.env` (no versionado; plantilla `web/.env.example`), variable `API_BASE_URL`, **solo de servidor** (sin prefijo `NEXT_PUBLIC_`) | desarrollo: `http://localhost:8080`; producción: la URL real |
| Rutas de la API | En el código, como literales tipados por el contrato generado | `client.POST("/api/v1/auth/register", …)` |

- El valor de `.env` es solo el origen (esquema, host y puerto, sin barra final ni `/api/v1`); la
  ruta completa la compone el cliente: `API_BASE_URL` + `/api/v1/auth/register`. Así el mismo
  código sirve en desarrollo y en producción.
- Se lee en un único módulo (`lib/api/config.ts`, con `import "server-only"`) que **falla al
  arrancar con un mensaje que nombra la variable** si falta o no es una URL `http(s)` válida
  (igual que el backend con sus variables obligatorias). No hay valor por defecto escondido en
  el código: el puerto real lo define `SERVER_PORT` del backend y cambia por máquina.
- `.env` queda fuera de git por las reglas que ya tiene el `.gitignore` raíz (`.env`, `.env.*`,
  con excepción de `.env.example`); no se crean `.gitignore` en `web/`.
- Como el navegador no llama al backend, esa dirección no llega nunca al JavaScript del
  cliente.

**Route Handlers y Server Actions son puntos de entrada públicos** (`backend-for-frontend.md`,
`server-auth-actions`): cada uno comprueba la sesión por su cuenta; no se confía en el proxy ni
en el layout. Los Route Handlers que se añadan figuran en `contracts/routes.md`.

---

## R3. Renovación del acceso sin perder lo que el usuario escribe

**Decisión**: la renovación vive en `src/proxy.ts` (en Next 16 el antiguo middleware se llama
Proxy, `getting-started/proxy.md`), antes de cualquier página, Server Action o Route Handler.

Reglas del proxy, de arriba abajo:

1. Se excluyen estáticos (`/_next/*`, `favicon.ico`, archivos con extensión) mediante `matcher`.
2. `GET /login?reason=expired`: borra ambas cookies y deja pasar (evita el bucle login → inicio).
3. Ruta pública (`/login`, `/register`) con `mb_refresh` presente: redirige a `/` (US1-10).

   **Las reglas 2 y 3 se aplican solo a peticiones sin la cabecera `next-action`** (es decir, no
   a un envío de formulario). Un Server Action publica a la URL actual de la página: si el
   proxy borrara las cookies o redirigiera ese POST, `loginAction` y el borrado del proxy
   escribirían `Set-Cookie` para los mismos nombres en la misma respuesta y el inicio de sesión
   recién hecho podría borrarse a sí mismo, o el POST se redirigiría y se perdería (el mismo
   problema que ya se evita en las rutas privadas). Las acciones públicas deciden por sí mismas.
4. Ruta privada (todo lo demás, privado por defecto: principio IV):
   - sin `mb_refresh`: redirige a `/login?next=<ruta>` con estado 303. Excepción: si la petición
     es una Server Action (cabecera `next-action`), deja pasar para que la propia acción
     redirija (`requireSession()`), porque un redirect del proxy a un POST rompe el flujo de la
     acción. Para `/api/*` responde `401` JSON en vez de redirigir.
   - con `mb_refresh` y sin `mb_access`: llama `POST /api/v1/auth/refresh` (tiempo máximo 5 s).
     - `200`: guarda el nuevo `mb_access` en la respuesta **y** en las cabeceras de la petición
       reenviada, para que `cookies()` del resto de la misma petición vea el token nuevo.
       Esto cubre las Server Actions: la acción llega con el acceso ya renovado en el mismo
       POST y el formulario no se pierde (edge case de la spec).
     - `401`: redirige a `/login?reason=expired&next=<ruta>` (FR-006).
     - Error de red o `5xx`: **no** se cierra la sesión (CHK019); la petición sigue sin
       `mb_access` y la página muestra el estado de error con "Reintentar" (FR-032).
   - con `mb_access`: deja pasar sin llamar a nada (el caso normal no cuesta nada).
5. Si el backend responde `401` a una llamada hecha con un `mb_access` aparentemente vigente
   (reloj desfasado, usuario borrado), la capa de datos redirige a `/login?reason=expired`, que
   por la regla 2 limpia las cookies.

**Cómo se arma `next` cuando la redirección sale de dentro de la aplicación** (US1-8): el proxy
conoce la ruta, pero `requireSession()` y la capa de datos (un `401` en un Server Component)
no. Mecanismo único: en cada petición privada el proxy **sobrescribe** la cabecera de petición
`x-mb-path` con la ruta y la consulta actuales (siempre sobrescribe, nunca confía en una que
traiga el cliente) y la reenvía "upstream" junto con la cookie. `requireSession()` y la capa de
datos la leen con `headers()` y el resultado pasa siempre por `safeNext` antes de ir a `?next=`.
En un Server Action la cabecera lleva la URL de la página que contiene el formulario, que es a
donde se quiere volver.

**Peticiones simultáneas con el acceso vencido** (edge case de la spec, decisión A de
`/speckit-analyze` I1: varias renovaciones simultáneas son inofensivas y no se deduplican): cada una renueva por
su cuenta; `/auth/refresh` no rota el token de renovación, así que varias renovaciones a la vez
son inofensivas y solo una (la última) queda en la cookie.

**S1 (resuelta, 2026-12-11)**: con una página y una Server Action temporales y Playwright contra el backend real, se borró `mb_access` (quedó solo `mb_refresh`), se envió el formulario y la acción llegó con `getAccessToken()` presente, la llamada a la API respondió `200`, el campo escrito se conservó y el navegador recibió el `mb_access` nuevo. Se probó con `next build` + `next start` (producción). No hace falta la alternativa de abajo; se borró el spike.

**Antes de la verificación (histórico)**: la documentación (`proxy.md`, "Setting Headers") confirma que
`NextResponse.next({ request: { headers } })` entrega cabeceras nuevas "upstream", y un patrón
común de la comunidad es reescribir la cabecera `cookie` así. No muestra un ejemplo de que
`cookies()` lo refleje en la misma petición. El spike S1 lo comprueba con una Server Action
real. **Alternativa si falla**: la acción detecta la ausencia de `mb_access` con `mb_refresh`
presente, llama `/auth/refresh` ella misma (las Server Actions sí pueden escribir cookies) y
reintenta; para lecturas (GET) el proxy redirige a un Route Handler `GET /session/refresh`, que
renueva y redirige de vuelta (no hay formulario que perder en un GET).

**Alternativas descartadas**: renovar solo en Server Components (no pueden escribir cookies:
`api-reference/functions/cookies.md`); decodificar el JWT en el proxy para ver `exp` (el
`Max-Age` de la cookie ya hace de reloj y evita código de decodificación); iron-session (R1).

**Limitación conocida del proxy**: la doc recomienda no hacer trabajo lento en el proxy
("optimistic checks"). La única llamada es una renovación (1 por hora y usuario) con tiempo
máximo de 5 s, no una consulta de datos.

---

## R4. Cliente de API generado

**Decisión**: `openapi-typescript` 7.13 genera los tipos y `openapi-fetch` 0.17 es el cliente
en tiempo de ejecución, tipado con esos tipos.

- **Qué es cada pieza**: `openapi-typescript` produce solo un `.d.ts` con `paths` y
  `components` (no hay cliente). `openapi-fetch` es una función `createClient<paths>()` de ~6 KB
  sin rutas ni formas escritas a mano: cada llamada `client.GET("/api/v1/expenses", …)` se
  comprueba contra el `.d.ts` generado, y una ruta o campo que no existe en el contrato no
  compila. Así se cumple el principio II ("se generan, NO se escriben a mano"): lo único
  escrito a mano es un wrapper de autenticación y errores (`lib/api/`), que no define ninguna
  ruta ni forma de datos.
- **Comprobado**: generar el contrato actual con `openapi-typescript@7.13.0` funciona (1 428
  líneas, tipos de `Money`, `budgetLimit: number | null`, `transactionDate`, etc.).
- **Dónde**: `packages/api-client/` (planificada en la constitución, compartida con mobile).
  Contiene `package.json` (script `generate`) y `src/schema.d.ts` **versionado**. Web lo importa
  con un alias de `tsconfig` (`@api-client/*` → `../packages/api-client/src/*`) y solo con
  `import type`, de modo que el compilador lo borra y el empaquetador nunca resuelve nada fuera
  de `web/` (`api-reference/turbopack.md`: "Files outside of the project root are not
  resolved"). El runtime (`openapi-fetch`) es dependencia de `web/` y no de `packages/`.
  **S3 (resuelta, 2026-12-11, Windows 11, Node 24.22, Next 16)**: con el alias `@api-client/*` y `web/src/lib/api/types.ts` (`export type { paths, components } from "@api-client/schema"`), `npm run typecheck` y `npm run build` terminan con código 0 y `npm run check` coincide con el contrato. Como solo se importan tipos, el empaquetador no resuelve nada fuera de `web/`; las pruebas de Vitest también resuelven el alias. No hizo falta la alternativa de copiar el esquema a `web/`.
- **Verificaciones (principio V)**:
  - `npm run generate` (en `packages/api-client`) regenera `schema.d.ts` desde
    `contracts/openapi.yaml`.
  - `npm run check` es un pequeño script de Node (`packages/api-client/scripts/check.mjs`; en
    Windows los scripts de npm corren con `cmd.exe`, donde `diff`/`mktemp` no existen) que
    regenera el esquema a un archivo temporal y lo compara con el versionado: falla si el
    contrato cambió y nadie regeneró (deriva).
  - `npm run typecheck` en `web/` (`tsc --noEmit`) debe pasar tras regenerar: si el contrato
    cambia un campo, el código que lo usa deja de compilar.
  - Orden de trabajo ante un cambio de API: contrato → backend → `generate` → web.

| Alternativa | Por qué no |
|---|---|
| `@hey-api/openapi-ts` 0.99 | Genera funciones por `operationId` (más parecido a "cliente generado") pero emite código fuente nuevo en el repo, trae su propio runtime y más configuración; no aporta nada que la web necesite más allá de tipos. |
| `orval` 8.53 | Orientado a hooks de React Query/SWR y a mocks; la web no usa librería de datos en cliente (R9). |
| Escribir los tipos y `fetch` a mano | Prohibido por el principio II. |

---

## R5. Íconos (logo de categorías y subcategorías)

**Decisión**: **Font Awesome Free (estilo sólido) 7.x**, con un **catálogo curado** de unos 60
íconos de finanzas y vida diaria, importados **uno por uno**, y un identificador guardado en
`icon` igual al **nombre del ícono en kebab-case sin prefijo** (por ejemplo `utensils`,
`bus`, `house`).

- **Importación**: `import { faUtensils } from "@fortawesome/free-solid-svg-icons/faUtensils"`.
  El paquete declara `exports["./*"]` y `sideEffects: false`, así que la importación por archivo
  funciona. **Font Awesome no está en la lista por defecto de `optimizePackageImports`** (solo
  `react-icons/*`, `lucide-react`, etc.), por lo que la importación por archivo es la forma de
  no cargar los miles de íconos del paquete (`bundle-barrel-imports`, impacto CRÍTICO). Una
  regla de ESLint (`no-restricted-imports`) prohíbe la importación desde la raíz del paquete.
- **Dibujo**: el catálogo guarda la definición del ícono (ancho, alto y trazo SVG). Un
  componente de servidor `CategoryIcon` pinta un `<svg>` en línea con esos datos: **cero
  JavaScript de cliente** en las listas. Así no hace falta `@fortawesome/react-fontawesome` ni
  `fontawesome-svg-core` (dos dependencias menos, principio VII). El selector de ícono del
  formulario es el único componente de cliente que usa el catálogo.
- **Identificador**: `^[a-z0-9-]{1,64}$`, único entre las entradas del catálogo, entra sin
  problema en los 255 caracteres del contrato. Es la clave `iconId → definición` del catálogo
  de la web. Un valor que no esté en el catálogo (dato creado por otro cliente, o catálogo
  reducido en el futuro) se dibuja con un ícono de reemplazo (`circle-question`) y no rompe la
  lista (FR-015, CHK014).
- **Por qué FA y no `react-icons`**: la app móvil usa Expo; `@expo/vector-icons` trae
  `FontAwesome6` con los **mismos nombres kebab-case**, así que un identificador `utensils`
  guardado desde la web se podrá dibujar en móvil sin traducción. `react-icons` identifica los
  íconos como `FaUtensils` (nombre de componente de una biblioteca web), lo que obligaría a un
  mapeo para móvil. **S2 (resuelta, 2026-12-11)**: los 58 ids del catálogo (`web/src/lib/icons/catalog.ts`) existen en
  `FontAwesome6Free` (estilo `solid`) de `@expo/vector-icons`, leído desde una carpeta temporal fuera
  del repositorio, y en `@fortawesome/free-solid-svg-icons` 7.3.1. No hubo que quitar ninguno.
- **Licencia**: los íconos gratuitos son CC BY 4.0 (el código del paquete, MIT). Al incluir el
  trazo SVG en el catálogo se conserva el comentario de licencia en el archivo y se menciona en
  `web/README.md` (tarea de documentación).
- **Subcategoría sin logo**: `icon` va como `null` (opción "Sin logo" del selector), nunca como
  texto en blanco.

| Alternativa | Por qué no |
|---|---|
| `react-icons` | Ya está optimizada por defecto, pero el identificador no se traduce a móvil sin un mapeo, y una importación desde la raíz de cada familia sigue siendo un barril grande. |
| `lucide-react` | También optimizada por defecto; los nombres no coinciden con ninguna biblioteca de móvil disponible en Expo sin añadir otra dependencia. |
| Texto libre / URL de imagen | Descartado por el usuario en `/speckit-clarify` (selección de íconos predefinidos). |

---

## R6. Formularios, validación y mensajes en español

**Decisión**: formularios de **Server Actions** con `useActionState` (`guides/forms.md`),
atributo `noValidate` y validación propia en español.

- Los globos de validación nativos del navegador salen en el idioma del navegador, no de la
  aplicación; para que FR-004, FR-019 y FR-031 se cumplan en español siempre, se usa
  `noValidate` y mensajes propios junto a cada campo (`aria-describedby`, `role="alert"` en el
  resumen de errores, foco en el primer campo con error: CHK015).
- **Un solo validador** (`lib/validation/`, función pura) se ejecuta dos veces: en el cliente al
  enviar (respuesta inmediata, sin viaje) y de nuevo en la Server Action antes de llamar al
  backend (los clientes no son de fiar). Sus reglas salen del contrato: largos máximos, formato
  de email, clave de 8 a 72 caracteres y 72 bytes en UTF-8, valor mayor que cero con 10 enteros
  y 2 decimales. Un test de contrato lee `openapi.yaml` y comprueba que los números del
  validador coinciden, para que no se desvíen.
- **Mensajes del servidor**: los `detail` y `errors[].message` de la API se muestran tal cual;
  `errors[].field` se asigna al campo con el mismo nombre. Un error sin campo identificable va
  en el resumen superior (FR-031, edge case).
- **React 19 reinicia los formularios no controlados tras una acción**: la acción devuelve los
  valores enviados y los campos usan `defaultValue` con ellos, así no se pierde lo escrito
  cuando hay un error (US3-10).
- **Doble envío**: el botón se deshabilita con el estado `pending` de la acción (FR-033).
- **Tiempo de espera** de cada llamada al backend: 10 s (`AbortSignal.timeout`) (CHK026). Si
  una **creación** agota el tiempo, el mensaje pide revisar el historial antes de reintentar,
  porque el contrato no ofrece una clave de idempotencia (CHK027, límite aceptado y declarado).
- **Valor monetario**: campo de texto con `inputMode="decimal"`; acepta `.` o `,` como
  separador decimal y no acepta separador de miles al escribir (CHK011). Se envía como número
  JSON. Se muestra con `Intl.NumberFormat("es-CO")`, dos decimales (`45.000,50`).
- **Edición con `PUT`**: el contrato dice que `PUT` reemplaza y que un campo opcional omitido
  queda vacío. Los formularios de edición siempre envían todos los campos (`budgetLimit`,
  `subcategoryId`, `icon`), con `null` cuando el usuario los dejó vacíos. Por eso no se usa
  `PATCH` en ninguna pantalla y se evita calcular diferencias.

---

## R7. Fecha y hora sin zona horaria (America/Bogota)

**Decisión**: `transactionDate` es una **cadena de texto de principio a fin**; nunca pasa por
`Date` (FR-018, SC-009).

- Entrada: `<input type="datetime-local">` (válido en todos los navegadores actuales, incluido
  Firefox; `type="month"` no lo es, ver R10). Su valor `AAAA-MM-DDTHH:mm` se envía añadiendo
  `:00`, que cumple el patrón `TransactionDateInput`.
- Salida: el valor `AAAA-MM-DDTHH:mm:ss` de la API se formatea cortando la cadena
  (`DD/MM/AAAA` y la hora en 24 h, `HH:mm`; **la spec 004 la pasó a 12 horas, FR-025**), sin construir un `Date`; así el navegador nunca desplaza la hora
  a su zona.
- **"Ahora en Bogotá" y "mes actual"**: se calculan **en el servidor** con
  `Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", … })`. Bogotá no tiene horario de
  verano, pero se usa la zona por nombre y no un desfase fijo. Con Cache Components, leer la
  hora en un render exige llamar antes a `await connection()` dentro de un `<Suspense>`
  (`getting-started/caching.md`, "Random values and timestamps"); el cálculo vive en una
  función `getNowInBogota()` que lo hace. El valor se pasa al formulario como prop (nada de
  `new Date()` en el cliente, que daría desajuste de hidratación y la zona del navegador).
- Mes: `Month` se valida con la misma expresión del contrato
  (`^(?!0000)\d{4}-(0[1-9]|1[0-2])$`); un `?month=` inválido se ignora y se usa el mes actual.

---

## R8. Selector de mes y paginación

**Decisión**: el estado vive en la URL (`?month=AAAA-MM&page=N`), no en estado de cliente.

- Selector de mes: enlaces "mes anterior / mes siguiente" más un `<select>` con 36 meses hacia
  atrás y 12 hacia delante desde el mes actual (más el mes de la URL si queda fuera) dentro de
  un `<form method="get">`: funciona sin JavaScript, se puede compartir el enlace y el botón
  "atrás" del navegador funciona (CHK004). No se usa `<input type="month">` porque Firefox de
  escritorio no lo dibuja como selector.
- Cambiar de mes quita `page` (vuelve a la primera página, US4-3).
- Paginación: enlaces `Anterior`/`Siguiente` con "Página X de Y" y total de registros. Una
  página fuera de rango llega vacía de la API: se muestra el aviso "No hay registros en esta
  página" con enlace a la primera, distinto del estado "mes sin movimientos" (CHK031).
- Tamaño de página: el de la API (20); no se ofrece cambiarlo.

---

## R9. Carga de datos y rendimiento (Vercel React Best Practices + Cache Components)

> **S4, resultado parcial (2026-12-11)**: `npm run build` termina sin errores y la validación de "shell
> estático" de Cache Components pasa con la estructura prevista: `/` y `/register` son estáticas y `/login`
> es prerenderizada parcialmente (`searchParams` bajo `<Suspense>`). La validación de navegación
> instantánea (`instant`) solo corre en desarrollo y se muestra en el overlay de `next dev`; no se pudo
> observar porque otro servidor de desarrollo ya ocupa `web/` (Next solo admite uno por carpeta).
> Pendiente: abrir las pantallas con `npm run dev` y confirmar que el overlay no marca errores (T050).

`web/next.config.ts` ya activa `cacheComponents: true` y `partialPrefetching: true`. Lo
confirmado en la documentación local (`getting-started/caching.md`,
`guides/authentication-with-cache-components.md`, `guides/instant-navigation.md`):

- Leer `cookies()` o `searchParams` es acceso en tiempo de petición: debe quedar **dentro de un
  `<Suspense>`**; fuera de él es error de compilación. Por defecto la validación de navegación
  instantánea avisa (`validationLevel: 'warning'`) y se puede salir con `instant = false`; este
  plan no se sale: estructura cada ruta para tener una cáscara estática.
- Un `layout` que hace `await cookies()` al nivel superior retiene todo el segmento
  (`streaming.md`, "Push dynamic access down"): el layout privado queda **estático** (menú,
  botón de cerrar sesión como formulario) y solo el contenido de cada página lee la sesión.
- `Date.now()`/`new Date()` en un render exigen `await connection()` (R7).
- Cada página privada tiene un `loading.tsx` o un `<Suspense>` con el esqueleto del contenido
  (FR-033, CHK001).
- No se usa `"use cache"` ni `"use cache: private"`: todos los datos son del usuario y
  cambian al mutar. Las páginas son dinámicas tras su `<Suspense>`.

Reglas de `.claude/skills/vercel-react-best-practices/rules/` aplicadas (leídas, no solo del
índice):

| Regla | Dónde se aplica |
|---|---|
| `async-parallel`, `server-parallel-fetching` (CRÍTICO) | Páginas con varias lecturas independientes (formulario de gasto: categorías de gasto y, al editar, el gasto) usan `Promise.all`; no hay `await` en serie. |
| `server-parallel-nested-fetching` (CRÍTICO) | Resumen de presupuesto: 1 llamada a categorías y luego N llamadas `getCategoryBudget`, **encadenadas por categoría** (`categorías.map(c => budget(c))` con `Promise.allSettled`), de modo que una categoría lenta no bloquea a las demás y un fallo parcial se muestra en su fila (CHK029) sin tumbar la página. |
| `async-suspense-boundaries`, `async-defer-await` | Cada página: cáscara estática + `<Suspense>`; la lectura de la sesión se hace en el componente que pinta datos, no en el layout. |
| `bundle-barrel-imports` (CRÍTICO) | Íconos por archivo (R5); sin archivos `index.ts` re-exportadores propios en `components/` ni `lib/`; regla ESLint. |
| `bundle-dynamic-imports` | El selector de íconos (componente de cliente con el catálogo completo) se carga con `next/dynamic` solo en las pantallas de categoría y subcategoría. |
| `server-serialization` | Las props de componentes de cliente llevan solo lo que usan: el formulario recibe `{id, name}` de categorías y subcategorías, no las respuestas completas. |
| `server-cache-react` | `getCategories(type)` y `getSession()` se envuelven en `React.cache()` con argumentos primitivos para no repetir la llamada en una misma petición. |
| `server-auth-actions` (CRÍTICO) | Toda Server Action y Route Handler llama a `requireSession()` dentro de sí misma (R2). |
| `server-no-shared-module-state` | Prohibido guardar usuario, token o datos en variables de módulo del servidor. |
| `server-hoist-static-io` | El catálogo de íconos es un módulo estático; `Intl.DateTimeFormat`/`NumberFormat` se crean una vez a nivel de módulo (`js-cache-function-results`). |
| `rerender-move-effect-to-event` | La carga de subcategorías ocurre en el manejador `onChange` de la categoría, no en un `useEffect`. |
| `rerender-derived-state-no-effect` | La subcategoría válida se deriva de la categoría elegida durante el render. |
| `rendering-conditional-render` | Se usan ternarios y no `&&` con números (por ejemplo `totalElements`). |
| `client-swr-dedup` | **No aplica**: no hay lecturas en el cliente salvo la de subcategorías, que se guarda en un `Map` local por categoría. Evita añadir SWR (principio VII). |

**Subcategorías al cambiar de categoría**: Route Handler `GET /api/categories/[categoryId]/subcategories`
que verifica la sesión, valida el identificador numérico, llama a `listSubcategories` y
devuelve solo `{ id, name }[]`. Es la única lectura desde el navegador. Se descartó una Server
Action de lectura (las acciones se encolan una a una y no son para leer) y precargar las
subcategorías de todas las categorías (1+N llamadas al abrir cada formulario).

**Tras mutar**: la acción llama a `revalidatePath` de las rutas afectadas (lista del mes,
resumen de presupuesto, lista de categorías), que invalida la caché del enrutador del cliente
(`api-reference/functions/revalidatePath.md`; `refresh()` no invalida otras rutas ya
precargadas).

---

## R10. Diseño adaptable, accesibilidad y textos

- **Adaptable**: Tailwind 4 con estilos móvil primero (cada pantalla se compone para 360 px y
  se amplía con `sm:`/`md:`/`lg:`); es una sola aplicación web, sin funciones ni rutas
  exclusivas de teléfono (decisión de `/speckit-clarify`). El menú pasa a un control
  colapsable en anchos angostos (CHK003).
- **Accesibilidad** (FR-035): etiquetas `<label>` asociadas, errores con `aria-describedby`
  y `role="alert"`, foco en el primer error al fallar un envío y en el título de la página tras
  navegar, objetivos táctiles de al menos 44 px, estados distintos por texto/ícono y no solo
  por color (CHK016), íconos decorativos con `aria-hidden` cuando acompañan al nombre (CHK017).
  Contraste mínimo **WCAG 2.2 AA** (4,5:1 texto normal) (CHK010).
- **Idioma**: `<html lang="es">`; textos en español en un único módulo por pantalla
  (sin librería de internacionalización: una sola lengua, principio VII).
- **Alertas** (CHK009): la alerta de presupuesto es un bloque `role="alert"` con ícono, fondo
  de alto contraste y el texto exacto de la API, por encima del formulario/lista.
- **Confirmaciones**: no desaparecen solas; se descartan con un botón o al enviar de nuevo
  (CHK007).

---

## R11. Pruebas

| Capa | Herramienta | Cubre |
|---|---|---|
| Unitarias y de componentes | **Vitest** 5 + **@testing-library/react** 16 + jsdom | Validador, formato de dinero y fecha, `getNowInBogota` (con reloj simulado), mes y página de la URL, redirección segura `next`, atributos de las cookies, mapeo de errores, catálogo de íconos (ids únicos, patrón), `CategoryIcon`, formularios (errores, `noValidate`, foco, doble envío) |
| Contrato | Vitest | Los límites del validador coinciden con `contracts/openapi.yaml`; `check` de deriva |
| Extremo a extremo | **Playwright** 1.66 contra el backend real | Escenarios de aceptación de las 5 historias: registro, inicio de sesión, renovación (cookie de acceso borrada a mano), pantallas privadas sin sesión, alerta de presupuesto, paginación y cambio de mes |
| Tipos | `tsc --noEmit` tras `generate` | Principio V: web compila tras regenerar el cliente |

Playwright usa un email único por ejecución (`e2e-<marca de tiempo>@example.test`); no necesita
base nueva ni borra nada (ver `quickstart.md` para la base de datos y el esquema `pruebas`).
No se prueban Server Components con Vitest (no hay soporte estable): sus escenarios van en
Playwright.

---

## R12. Cambios en el backend

**Ninguno.** La opción A de R2 no necesita CORS ni ninguna ruta nueva. El contrato
(`contracts/openapi.yaml`) tampoco cambia. Si el spike S1 obligara a la alternativa descrita en
R3, tampoco habría cambio de backend. Si el equipo decidiera después llamar a la API desde el
navegador, sí haría falta una spec de backend con CORS (y la skill `java-springboot`).

---

## Resolución de los huecos de `checklists/ux-security.md`

La checklist es del revisor: aquí solo se indica dónde queda decidido cada ítem; los marcadores
siguen sin tocar.

| Ítem | Decisión |
|---|---|
| CHK001, CHK002 | `loading.tsx`/`<Suspense>` por ruta (R9); la renovación del acceso es invisible (R3) |
| CHK003, CHK016, CHK017 | Diseño adaptable desde 360 px y menú colapsable; estados sin depender del color; íconos decorativos (R10) |
| CHK004, CHK031 | Rango del selector de mes y páginas fuera de rango (R8) |
| CHK005 | La edición se hace en la misma pantalla de detalle (`contracts/routes.md`) |
| CHK006, CHK014 | Catálogo de ~60 íconos con búsqueda por nombre y ícono de reemplazo (R5) |
| CHK009, CHK010, CHK011, CHK012 | Alerta `role="alert"`; contraste AA; formato de dinero y de fecha, tanto al escribir como al mostrar (R6, R7, R10) |
| CHK018 | Cookie persistente; el aviso de equipo compartido es el botón "Cerrar sesión" siempre visible (R1, R10) |
| CHK019 | Fallo de red al renovar no cierra la sesión (R3) |
| CHK020 | Si la sesión muere, se pierde el formulario en curso; se vuelve a la pantalla (`next`). La caducidad del acceso (cada hora) **sí** conserva lo escrito (R3) |
| CHK021 | Las cookies son del navegador: cerrar sesión en una pestaña la cierra en todas; la otra pestaña ve el login en su siguiente acción (R1) |
| CHK022 | `next` solo admite rutas internas que empiecen por una sola `/` (`contracts/actions.md`) |
| CHK023 | Los tokens nunca salen del servidor (R1); solo mensajes genéricos en registros |
| CHK026, CHK027 | Tiempo de espera de 10 s; creación sin idempotencia declarada como límite (R6) |
| CHK028 | Cualquier error sin `ProblemDetail` legible (red, 5xx, HTML) usa un mensaje genérico en español (`contracts/actions.md`) |
| CHK029 | `Promise.allSettled` por categoría en el presupuesto (R9) |
| CHK030 | Al cambiar de categoría la subcategoría se vacía y se avisa con el texto "La subcategoría se quitó porque pertenece a otra categoría" (`contracts/routes.md`) |
| CHK032 | Sin aviso de cambios sin guardar; ediciones concurrentes: gana la última escritura (`PUT`), límite declarado |
| CHK007 | Las confirmaciones no desaparecen solas (R10) |
| CHK008 | Los selectores de categoría y de subcategoría se ordenan como la API (por nombre, sin distinguir mayúsculas) (`contracts/routes.md`) |
| CHK013 | La medición de SC-001 a SC-003 se define en `quickstart.md`, sección "Cómo medir SC-001 a SC-003" |
| CHK015 | Foco al primer error y al título tras navegar (R6, R10) |
| CHK024 | No hay estado del usuario fuera de las cookies; cambiar de cuenta no deja datos (R1, `data-model.md` §2) |
| CHK025 | Los mensajes de clave citan los límites (8 a 72 caracteres, 72 bytes); la validación por bytes usa `TextEncoder` (R6, `data-model.md` §4) |
