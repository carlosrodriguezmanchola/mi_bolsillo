# Mi Bolsillo: cliente web

Pantallas web para usar la API de Mi Bolsillo: registro e inicio de sesión, categorías y
subcategorías con su logo y límite de presupuesto, ingresos y gastos, historial mensual, resumen
de presupuesto y una página de inicio con la línea de tiempo del mes (los ingresos y gastos por día,
situada en hoy, con los totales, el saldo del mes y el saldo acumulado que calcula el backend). Está hecha con Next.js 16 (App Router), React 19, TypeScript y Tailwind CSS 4.

Todo el texto visible está en español y las fechas se manejan en `America/Bogota`, sin zona
horaria ni milisegundos. La spec, el plan y las tareas están en
[`specs/003-web-screens/`](../specs/003-web-screens/); la página de inicio, en
[`specs/004-web-home-timeline/`](../specs/004-web-home-timeline/).

## Cómo funciona

El navegador **nunca llama al backend**. Los componentes de servidor leen los datos, las Server
Actions escriben y un único Route Handler (`/api/categories/[categoryId]/subcategories`) carga las
subcategorías al cambiar de categoría. La sesión vive en dos cookies `HttpOnly` que escribe el
servidor, así que el JavaScript de la página no puede leer los tokens. `src/proxy.ts` renueva el
acceso cuando vence y protege las rutas privadas.

## Estructura de `src/`

| Carpeta | Contenido |
|---|---|
| `app/` | Rutas. `(public)/` tiene `/login` y `/register`; `(private)/` tiene el resto y exige sesión. |
| `actions/` | Server Actions (`"use server"`): cada una comprueba la sesión antes de hacer nada. |
| `components/` | `ui/` (campos, botones, avisos), `forms/`, `list/` (historial), `budget/` y `home/` (línea de tiempo y resumen de la página de inicio). |
| `lib/api/` | Cliente de la API (solo servidor), lecturas con `React.cache` y errores normalizados. |
| `lib/session/` | Cookies de sesión y `requireSession()`. |
| `lib/validation/` | Reglas de los formularios, compartidas entre el navegador y el servidor. |
| `lib/format/`, `lib/time/` | Dinero, fechas y meses. |
| `lib/timeline/` | Agrupa y ordena los movimientos del mes por día (sin sumar dinero: los saldos los da el backend). |
| `lib/icons/` | Catálogo de íconos de las categorías. |
| `proxy.ts` | Renovación de la sesión y protección de rutas. |

Los tipos de la API **no se escriben a mano**: se generan desde `contracts/openapi.yaml` en
[`packages/api-client/`](../packages/api-client/) y la web los importa con el alias
`@api-client/schema`.

## Configuración

Copia `.env.example` a `.env` y escribe la dirección del backend:

```bash
cp .env.example .env
```

| Variable | Qué es |
|---|---|
| `API_BASE_URL` | Solo el origen del backend, por ejemplo `http://localhost:8080` o la URL de producción. Sin barra final ni `/api/v1`: las rutas van en el código. |

Es una variable solo de servidor (no lleva `NEXT_PUBLIC_`). Si falta o no es una URL válida, la web
no arranca y el error nombra la variable. `.env` no se versiona.

## Comandos

En Windows PowerShell puede fallar `npm` por `npm.ps1`; usa Git Bash o `npm.cmd`.

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
npm run lint
npm run typecheck    # tsc --noEmit, contra los tipos generados
npm test             # pruebas unitarias, de contrato y de componentes (Vitest)
npm run e2e          # Playwright; necesita la web y el backend levantados
```

`npm run e2e` no arranca ningún servidor: apunta a `E2E_BASE_URL` (por defecto
`http://localhost:3000`). Cada ejecución crea usuarios nuevos. La guía completa para validar las
cinco historias está en [`specs/003-web-screens/quickstart.md`](../specs/003-web-screens/quickstart.md).

Si cambia `contracts/openapi.yaml`, regenera los tipos y comprueba que no hay desvíos:

```bash
cd ../packages/api-client && npm run generate && npm run check
```

## Íconos

Los logos de las categorías son de Font Awesome Free (estilo sólido). **Se importan siempre por
archivo**, nunca desde la raíz del paquete, para no cargar los miles de íconos en el bundle:

```ts
import { faUtensils } from "@fortawesome/free-solid-svg-icons/faUtensils"; // sí
import { faUtensils } from "@fortawesome/free-solid-svg-icons";            // no (ESLint lo rechaza)
```

El identificador que se guarda en la API es el nombre en kebab-case (`utensils`), el mismo que usa
`FontAwesome6` en Expo, para que la app móvil pueda dibujarlo sin traducción.

### Atribución

Los íconos de [Font Awesome Free](https://fontawesome.com) están bajo licencia
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) y el código del paquete bajo MIT.
