# Verificación de la implementación: Pantallas de la web

**Rama**: `feat/003-web-screens` · **Fecha**: 2026-12-11

Este archivo reúne las comprobaciones de las tareas T100 a T105. Las marcas de
`checklists/ux-security.md` son del revisor y no se modificaron: aquí solo se deja evidencia
para que las revise.

## Resultado del conjunto completo (T104)

| Comprobación | Resultado |
|---|---|
| `npm run lint` (web) | Sin avisos |
| `npm run typecheck` (`tsc --noEmit`) | Sin errores |
| `npm test` (web) | 23 archivos, 216 pruebas, todas pasan |
| `npm run build` (web) | Compila; sin errores de navegación instantánea |
| `npm run check` (`packages/api-client`) | El esquema generado coincide con `contracts/openapi.yaml` |
| `npm run e2e` (Playwright, contra `next start` y el backend con el esquema `pruebas`) | 20 de 20 pasan |

## Accesibilidad y diseño adaptable (T100: FR-035, SC-011)

- **360 px:** la prueba `tests/e2e/layout.spec.ts` recorre las 13 pantallas (login, registro, menú,
  categorías, formularios, detalle de categoría, ingresos, gastos, detalle de gasto y
  presupuesto) con una ventana de 360 px. Ninguna se desborda en horizontal.
- **Tamaño de los controles:** en esa misma prueba todo botón, selector y campo mide al menos 44 px
  de alto.
- **Teclado:** con solo teclado, el envío con errores deja el foco en el primer campo inválido
  (`aria-invalid`), y el orden de tabulación sigue el formulario.
- **Contraste** (calculado con la fórmula de WCAG 2.2 sobre los colores de `globals.css`):

| Par | Claro | Oscuro |
|---|---|---|
| Texto sobre fondo | 17,93 | 16,91 |
| Texto atenuado sobre fondo / superficie | 7,73 / 7,03 | 7,72 / 6,91 |
| Texto del botón principal sobre su color | 6,70 | 7,79 |
| Avisos de error, advertencia, éxito e información sobre su superficie | 5,91 a 8,01 | 9,25 a 11,64 |
| Borde de los controles sobre el fondo | 4,83 | 4,10 |

  La revisión encontró que el borde de los campos en modo claro daba 2,56:1, por debajo de los 3:1
  que pide WCAG 2.2 para el contorno de un control. Se oscureció a `#71717a`.
- **Información que no depende solo del color:** la alerta de presupuesto lleva título, texto y un
  ícono, y la barra de progreso va con el porcentaje escrito.

## Rendimiento (T101)

- Los íconos se importan siempre por archivo (`@fortawesome/free-solid-svg-icons/faXxx`): no hay
  ninguna importación desde la raíz del paquete.
- `IconPicker`, que arrastra el catálogo completo, se carga con `next/dynamic` en los formularios de
  categoría y subcategoría.
- Las lecturas independientes van en paralelo (`Promise.all`): el mes actual con los parámetros, y
  después el historial con las categorías. El presupuesto pide todas las categorías a la vez.
- `React.cache` evita repetir una lectura dentro de la misma petición.
- Al cliente solo llegan datos mínimos: `{id, name}` de las subcategorías y el mapa de íconos.

## Seguridad (T102)

- **Sin `NEXT_PUBLIC_`:** `API_BASE_URL` solo se lee en el servidor. La búsqueda de `NEXT_PUBLIC`
  solo encuentra un comentario.
- **Sin registros de tokens:** no hay ninguna llamada a `console.*` en `src/`.
- **`server-only`:** lo llevan `client.ts`, `reads.ts`, `cookies.ts`, `require-session.ts` y
  `bogota.ts`. Las tres excepciones (`config.ts`, `safe-next.ts` y `cookie-options.ts`) están
  documentadas porque las usa `proxy.ts`, cuyo empaquetado no admite ese paquete; no leen cookies
  ni llaman a la API.
- **Ningún componente de cliente importa** `lib/api` ni `lib/session`.
- **Sesión dentro de cada acción:** las acciones de categorías, subcategorías, ingresos y gastos
  llaman a `requireSession()` antes de hacer nada, y el Route Handler llama a
  `requireSessionForRoute()`. Las acciones de `auth.ts` son públicas por diseño.
- **Aislamiento entre cuentas (SC-010):** la prueba de cerrar sesión comprueba que una segunda
  cuenta en el mismo navegador no ve datos de la primera ni al volver atrás.

## Quickstart (T103)

| Criterio | Medición | Resultado |
|---|---|---|
| SC-008, tiempo por página | Con 300 gastos en un mes (15 páginas de 20), 9 cargas directas de las páginas 1, 8 y 15 | Entre 342 ms y 458 ms (peor caso 458 ms; el límite es 2 s) |
| SC-008, interacciones | Desde la página 1 a la 8: escribir el número y pulsar «Ir» | 2 interacciones (497 ms); «Siguiente» tarda 124 ms |
| Backend caído | Con la sesión abierta y el backend detenido | Las lecturas muestran «No pudimos cargar esta pantalla» con «Reintentar»; un formulario muestra «No pudimos comunicarnos con el servidor», conserva lo escrito y no cierra la sesión |
| Recuperación | Al volver el backend, la misma sesión funciona sin iniciar sesión otra vez | Comprobado |
| Doble clic | Doble clic en «Agregar gasto» | Se registra un solo gasto (`transactions-create.spec.ts`) |
| Otra cuenta en el mismo navegador | Cerrar sesión y entrar con otra cuenta | Sin datos de la anterior (`session.spec.ts`) |
| SC-001, SC-002, SC-003 | Tiempos de una persona usando la web | **Pendiente: son mediciones manuales y no las hizo el agente** |

La medición de SC-008 hizo ver que, con cientos de movimientos, «Anterior» y «Siguiente» no
alcanzan para llegar a una página lejana en 3 interacciones. Se añadió a la paginación un
formulario «Ir a la página» (envío `GET`, sin JavaScript). Para que el número escrito sea el que
ve la persona, la dirección cuenta las páginas desde 1 (`?page=2` es la segunda) y la web resta 1
al hablar con la API.

## Cierre (T105)

- `contracts/openapi.yaml` y `backend-mi-bolsillo/` no se modificaron en esta rama.
- Rama sin publicar: no se hizo `push`.
- **Pendiente del revisor:** los 32 ítems de `checklists/ux-security.md` siguen sin marcar.
- **Pendiente de la persona:** la verificación de T050 (S4): confirmar con `next dev` que la
  superposición de errores no muestra avisos de navegación instantánea. Con `next build` no hay
  ninguno.
- **Pendiente de la persona:** las mediciones manuales SC-001, SC-002 y SC-003.

## Límites que se conservan (aceptados en el plan)

- No hay clave de idempotencia: una creación que agote el tiempo puede haberse guardado; el mensaje
  pide revisar el historial antes de reintentar.
- Si la sesión muere del todo, se pierde el formulario en curso.
- Cerrar sesión es solo local: el token de renovación sigue válido hasta que vence.
