# Research: Identidad visual unificada (paleta blueprint)

Todas las decisiones se tomaron mirando el código actual de `web/` y comprobando los números con un
script de contraste (fórmula WCAG 2.1 de luminancia relativa) y compilando CSS con el Tailwind 4.3.3
instalado. No quedó ninguna `NEEDS CLARIFICATION`.

## Hallazgos del estado actual

- `web/src/app/globals.css` ya es el único archivo con valores de color: define variables
  (`--background`, `--foreground`, `--primary`, `--danger`...), las conecta a Tailwind con
  `@theme inline` y repite todos los valores en un bloque `@media (prefers-color-scheme: dark)`.
- Los 35 archivos de componentes y páginas usan esas utilidades por nombre (`bg-background`,
  `text-danger`...). Los únicos colores fuera de ese sistema son `backdrop:bg-black/50` en
  `confirm-dialog.tsx` y la barra `<progress>` nativa de `budget-consumption.tsx`, que toma los colores
  del navegador.
- Hoy los gastos se pintan en rojo (`text-danger`, `bg-danger-surface`) en `movement-row.tsx` y en el
  total "Gastos" de `balance-summary.tsx`. La spec lo prohíbe: un gasto normal va en color de texto.
- El mensaje de error de un campo (`field.tsx`) es solo texto en rojo, sin ícono. La spec (FR-016)
  pide ícono y texto.
- `Alert` ya tiene ícono de Font Awesome y texto en sus cuatro variantes (`error`, `warning`,
  `success`, `info`), y se usa 6, 3, 8 y 0 veces respectivamente.
- La barra de navegación principal no tiene estado "activo" (no usa `usePathname` ni
  `aria-current`). Ver R9.
- La API entrega por categoría `limit`, `spent`, `usedPercentage`, `exceeded` y `alert`
  (`BudgetStatus` del cliente generado). Solo informa `exceeded`; no existe "por superarse".

## R1. Cómo definir los tokens una sola vez y conectarlos a Tailwind

**Decision**: un bloque `@theme static { ... }` en `globals.css` con todos los tokens como
`--color-*`, precedido de `--color-*: initial;`.

**Rationale**: la persona pidió variables CSS en `:root` conectadas al tema de Tailwind. En
Tailwind 4, las variables de `@theme` se publican en `:root` y, además, generan las utilidades. Se
comprobó compilando con Tailwind 4.3.3:

- `@theme static` emite `:root, :host { --color-bg: #F4F4F0; ... }` aunque ninguna utilidad use el
  token (sin `static`, Tailwind omite los tokens que no se usan).
- Con `--color-*: initial`, utilidades como `bg-red-500`, `bg-black` o `text-white` ya no generan
  CSS. La paleta por defecto no puede filtrarse.
- `bg-text/50` y `backdrop:bg-text/50` funcionan con tokens propios (usan `color-mix`), así que el
  telón del diálogo se deriva del carbón sin un color nuevo.

Declarar los mismos nombres en `:root` y otra vez en `@theme inline` (como hace hoy el archivo con
otros nombres) es circular cuando el nombre coincide (`--color-bg: var(--color-bg)`), y obliga a
mantener cada valor en dos lugares. `@theme static` es la forma de tener ambas cosas con un valor.

**Alternatives considered**:

- Variables en `:root` y `@theme inline` con nombres distintos (la estructura actual): funciona, pero
  son dos nombres por color y la persona pidió `--color-*` en `:root`.
- Definir la paleta en TypeScript y generar el CSS: añade un paso de generación; viola la simplicidad.

## R2. Nombres de los tokens y migración de los actuales

**Decision**: los seis nombres pedidos y sus variantes (lista y usos en
[contracts/design-tokens.md](contracts/design-tokens.md)). Las utilidades actuales se renombran así:

| Utilidad actual | Utilidad nueva | Nota |
|-----------------|----------------|------|
| `bg-background` | `bg-surface` en tarjetas, campos, diálogos, encabezado y botón secundario; `bg-bg` solo donde el fondo de página se repite (barra fija del resumen) | FR-005 |
| `text-foreground` | `text-text` | |
| `bg-surface` (hover, esqueletos, fondo de fila) | `hover:bg-primary-surface`, `bg-surface-muted` según el uso | hoy `surface` es un gris; ahora es blanco |
| `text-muted` | `text-text-muted` | |
| `border-border` | `border-border` | mismo nombre, valor nuevo |
| `bg-primary` / `border-primary` / `text-primary` | igual | `text-primary` solo sobre `bg` y `surface` |
| `text-primary-foreground` | `text-on-primary` | |
| `text-danger`, `border-danger`, `bg-danger` | `text-alert-strong`, `border-alert-strong`, `bg-alert-strong` | |
| `bg-danger-surface`, `bg-warning-surface` | `bg-alert-surface` | |
| `text-warning`, `border-warning` | `text-alert-strong`, `border-alert-strong` | error y advertencia comparten alerta |
| `text-success`, `border-success` | `text-positive-strong`, `border-positive` | texto con la variante; borde con la base |
| `bg-success-surface` | `bg-positive-surface` | |
| `text-info`, `border-info`, `bg-info-surface` | `text-text` (con ícono en `text-primary`), `border-primary`, `bg-primary-surface` | el teal no llega a 4,5:1 sobre `primary-surface` (R3) |
| `bg-black/50` | `bg-text/50` | telón derivado del carbón |
| `ring` (variable de foco) | `--color-primary` directo | |

**Rationale**: renombrar es mecánico y reversible, y la prueba de guarda (R8) impide que quede un
nombre viejo.

**Alternatives considered**: dejar los nombres actuales (`danger`, `success`) y solo cambiar valores.
Sería lo más corto, pero la persona pidió nombres semánticos de la paleta y "danger/success/info"
sugieren tres colores donde la paleta tiene dos (alerta y positivo) más el primario.

## R3. Variantes accesibles y grises derivados (valores y contrastes)

Los colores base fallan como texto, como confirmó el cálculo:

| Par | Contraste | Resultado |
|-----|-----------|-----------|
| Carbón `#2B2F36` sobre `#F4F4F0` | 12,19 | ✅ |
| Carbón sobre `#FFFFFF` | 13,44 | ✅ |
| Teal `#1E7A8C` sobre `#F4F4F0` | 4,52 | ✅ justo; no se puede aclarar |
| Teal sobre `#FFFFFF` | 4,98 | ✅ |
| Blanco sobre teal | 4,98 | ✅ |
| Verde `#3BAA7A` sobre `#F4F4F0` | 2,64 | ❌ |
| Naranja `#F26B1D` sobre `#F4F4F0` | 2,76 | ❌ |
| Carbón sobre naranja | 4,41 | ❌ (por poco) |
| Blanco sobre naranja | 3,05 | ❌ |
| Carbón sobre verde | 4,62 | ✅ pero no se usa: se decidió texto blanco sobre fondos de acción |

**Decision**: una variante oscura por tono, obtenida bajando la luminosidad (HSL) del color base sin
cambiar su matiz ni su saturación, hasta pasar 4,5:1 sobre el fondo, la superficie y el fondo tenue
de su propio tono, y 4,5:1 con texto blanco encima:

| Token | Valor | Sobre `#F4F4F0` | Sobre `#FFFFFF` | Sobre su fondo tenue | Blanco encima |
|-------|-------|-----------------|-----------------|----------------------|---------------|
| `--color-alert-strong` | `#B84A0B` | 4,73 | 5,22 | 4,58 (`#FDEDE4`) | 5,22 |
| `--color-positive-strong` | `#2B7B58` | 4,67 | 5,15 | 4,59 (`#E7F5EF`) | 5,15 |

Fondos tenues (mezcla del base con blanco, 12 %): `--color-alert-surface #FDEDE4`,
`--color-positive-surface #E7F5EF`; y `--color-primary-surface #E9F2F4` (teal al 10 % sobre blanco).

Una sola variante por tono sirve para texto, íconos, bordes de acción y rellenos con texto blanco,
porque cumple 4,5:1 en todos esos casos; así hay menos tokens que mantener. Los colores base
(`--color-positive`, `--color-alert`) quedan para lo que no lleva texto: el acento de un borde
decorativo y el ícono dentro de una insignia con texto al lado.

**Regla del teal**: sobre los fondos tenues (`primary-surface` 4,38; `positive-surface` 4,43;
`alert-surface` 4,37) el teal no llega a 4,5:1. El teal como texto o enlace se usa solo sobre `bg` y
`surface`; sobre un fondo tenue el texto es carbón y el teal queda en el ícono o el borde.

**Grises derivados del carbón** (mezcla lineal del carbón con el fondo; no se inventa ningún gris):

| Token | Valor | Mezcla | Contraste | Uso |
|-------|-------|--------|-----------|-----|
| `--color-text-muted` | `#676A6E` | 70 % carbón | 4,93 sobre `bg`; 5,44 sobre `surface`; ≥4,77 sobre los fondos tenues | texto secundario |
| `--color-border` | `#85888A` | 55 % carbón | 3,24 sobre `bg`; 3,57 sobre `surface` | borde de campos y controles (≥3:1, FR-012) y de tarjetas |
| `--color-surface-muted` | `#E0E0DD` | 10 % carbón | 1,32 sobre `surface` | fondo deshabilitado, pista de la barra, esqueletos (no lleva texto) |
| `--color-text-disabled` | `#909293` | 50 % carbón | 3,13 sobre `surface` | texto deshabilitado (WCAG exime a los controles inactivos) |

**Hover**: `--color-primary-hover #216B7B` (teal oscurecido con 20 % de carbón, 6,08 con texto
blanco), `--color-alert-strong-hover #9C4514` (6,41 con texto blanco). Hoy se usa `hover:opacity-90`,
que mezcla con el fondo y produce colores fuera de la paleta.

**Texto sobre relleno de color**: `--color-on-primary: var(--color-surface)` (blanco) sirve para los
botones primario y destructivo.

**Alternatives considered**:

- Texto carbón sobre naranja: 4,41, no llega.
- Aclarar el teal para fondos tenues: la spec lo prohíbe (queda justo en 4,5:1).
- Dos variantes por tono (una para texto y otra para relleno): innecesario, una cubre ambos.

## R4. Estado de presupuesto y su énfasis

**Decision**: una función pura `getBudgetState(budget)` en `web/src/lib/budget/state.ts`:

1. `limit === null` → `none` (sin límite: no hay estado, ni barra, ni color).
2. `exceeded === true` → `exceeded` (lo informa la API: gasto mayor que el límite).
3. `usedPercentage >= 80` → `near`.
4. si no → `within`.

El orden importa: `exceeded` manda sobre el porcentaje, así el estado no depende de cómo redondee el
porcentaje. Cumple FR-009 y los casos límite de la spec: 100 % exacto es `near`, 80 % exacto es
`near`, 79,99 % es `within`. El umbral es una constante con nombre (`NEAR_LIMIT_PERCENT = 80`).

Presentación (Clarification: mismo naranja, distinto énfasis):

| Estado | Insignia | Ícono (Font Awesome) | Texto | Barra |
|--------|----------|----------------------|-------|-------|
| `exceeded` | relleno `alert-strong`, texto blanco, negrita | `faCircleExclamation` | "Superado" | relleno `alert-strong` al 100 % |
| `near` | contorno `alert-strong` de 2 px sobre `surface`, texto `alert-strong`, peso normal | `faTriangleExclamation` | "Por superarse" | relleno `alert-strong` |
| `within` | contorno `positive-strong` de 1 px, texto `positive-strong` | `faCircleCheck` | "Dentro del límite" | relleno `positive-strong` |
| `none` | sin insignia | n/a | n/a | sin barra |

Los íconos de `exceeded` y `near` ya existen en `alert.tsx` (`faCircleExclamation`,
`faTriangleExclamation`) y `faCircleCheck` también; no se añade ningún ícono ni biblioteca. Contraste
de las barras contra la pista y la superficie: ≥5,15:1 (mínimo 3:1, FR-012).

La API sigue entregando `alert` solo cuando está superado; ese texto exacto se sigue mostrando en el
`Alert` actual de `BudgetConsumption` ("Presupuesto superado"). Para `near` no hay texto de la API:
la insignia dice "Por superarse" y el componente muestra el porcentaje que ya muestra hoy. La
insignia de `near` y `within` lleva `role="status"` para que el lector de pantalla anuncie el estado
del formulario de gasto tras guardar (escenario 7 de la historia 1); la de `exceeded` no lleva rol
porque el aviso "Presupuesto superado" (`role="alert"`) ya lo anuncia.

**Mensaje de error con ícono**: el mismo `<p role="alert">` en rojo se repite en `field.tsx`,
`category-form.tsx` e `icon-picker.tsx`. Para agregar el ícono (FR-016) sin copiarlo tres veces se
crea `components/ui/inline-error.tsx` (ícono `faCircleExclamation` + texto en `alert-strong`).

**Alternatives considered**: calcular el estado en el servidor o en el contrato (cambia la API: fuera
de alcance, FR-020); distinguir `near` y `exceeded` solo por texto (la persona eligió el énfasis).

## R5. La barra `<progress>` nativa

**Decision**: conservar el elemento `<progress>` (rol `progressbar` y valores accesibles sin
código) y pintarlo en `globals.css` con `appearance: none` y los pseudoelementos
`::-webkit-progress-bar`, `::-webkit-progress-value` y `::-moz-progress-bar`, seleccionando el
color por un atributo `data-state` (`within`, `near`, `exceeded`). Pista `surface-muted`, relleno
según el estado.

**Rationale**: no cambia el marcado ni las pruebas que ya buscan el `progressbar`; el CSS por estado
cabe en pocas líneas. **Alternatives**: un `<div role="progressbar">` propio (más código y
atributos ARIA a mantener); `accent-color` solo (no pinta la pista en todos los navegadores).

## R6. Modo oscuro y controles nativos

**Decision**: borrar el bloque `@media (prefers-color-scheme: dark)` completo y declarar
`color-scheme: light` y `accent-color: var(--color-primary)` en `:root`.

**Rationale**: FR-021 pide un solo tema. Sin `color-scheme: light`, un navegador en modo oscuro
seguiría pintando oscuros los controles nativos (selector de fecha, barras de scroll, autocompletado),
es decir, colores fuera de la paleta. `accent-color` lleva el teal a casillas y botones de opción.

## R7. Cómo se ve cada superficie, foco y estado deshabilitado

- **Superficies (FR-005)**: tarjetas, filas de lista, fila de presupuesto, diálogo, encabezado, campos
  y botón secundario pasan a `bg-surface`; el fondo de página es `bg-bg` en `body`. El "hover" de una
  fila o enlace pasa a `bg-primary-surface` (hoy `bg-surface`, que era un gris).
- **Foco (FR-014, FR-015)**: se mantiene la regla global `:focus-visible` con
  `outline: 3px solid var(--color-primary)` y `outline-offset: 2px`. El desplazamiento deja un
  espacio visible entre el anillo y un botón teal. El anillo teal contrasta 4,52 con `bg` y 4,98 con
  `surface`.
- **Errores de campo (FR-016)**: `field.tsx` añade el ícono `faCircleExclamation` junto al mensaje;
  el borde del campo inválido es `alert-strong`; `error-summary.tsx` usa `alert-surface` y
  `alert-strong`. Los mensajes siguen con `role="alert"`.
- **Acciones destructivas (FR-018)**: el botón `danger` pasa a `bg-alert-strong text-on-primary
  hover:bg-alert-strong-hover`; "Cancelar" sigue siendo el botón `secondary` neutro.
- **Deshabilitado**: se eliminan `opacity-60` y `hover:opacity-90` (producen mezclas fuera de la
  paleta) y se usa `disabled:bg-surface-muted disabled:text-text-disabled disabled:border-...`.
- **Movimientos (historia 1, escenarios 5 y 6)**: en `movement-row.tsx` el tipo "Gasto" va como
  insignia neutra (borde `border`, texto `text`), "Ingreso" con `positive-surface` y
  `positive-strong`; el texto "Ingreso"/"Gasto" ya existe. En `balance-summary.tsx` "Ingresos" usa
  `positive-strong` y "Gastos" y los saldos usan `text`.

## R8. Verificación automática de la paleta

**Decision**: `web/tests/unit/palette.test.ts` (Vitest, entorno node, sin dependencias nuevas) que:

1. Lee `globals.css`, extrae el bloque `@theme static` y comprueba los seis valores base exactos
   (FR-001, SC-002) y que no existe ningún bloque `prefers-color-scheme` (FR-021).
2. Calcula el contraste de cada par texto/fondo declarado en la tabla de
   [contracts/design-tokens.md](contracts/design-tokens.md) con la fórmula WCAG 2.1 y falla si algún par
   queda bajo su mínimo (4,5:1 texto, 3:1 bordes e indicadores) (SC-004).
3. Recorre `web/src/**/*.{ts,tsx,css}` y falla si encuentra, fuera del bloque `@theme`, un color
   literal (`#hex`, `rgb(`, `hsl(`, `oklch(`), una utilidad de color de Tailwind que no sea un token
   (`bg-red-500`, `text-gray-600`, `bg-black`), una utilidad con `dark:` o un nombre de utilidad viejo
   (`bg-background`, `text-danger`...) (SC-001, FR-004).

**Rationale**: es lo único que vuelve repetible SC-001 y evita que un cambio futuro reintroduzca un
color suelto. **Alternatives**: una regla de ESLint propia (más infraestructura); una herramienta de
auditoría de accesibilidad como dependencia nueva (la constitución pide justificar toda dependencia, y
el cálculo de contraste cabe en 15 líneas).

## R9. Navegación "activa" (FR-006)

**Decision**: el menú principal **no** gana un indicador de página actual en esta funcionalidad. FR-006
se aplica a los elementos que ya tienen un estado activo o seleccionado: el selector "Saldo del mes /
Acumulado" (`aria-pressed`), el ícono elegido en `icon-picker` y los enlaces con foco o hover.

**Rationale**: hoy ningún enlace del menú sabe cuál es la página actual; añadirlo exige un componente
de cliente con `usePathname` dentro de un layout estático (Cache Components) y cambia la interfaz, lo
que cae en "rediseño de layouts" y "cambios de comportamiento" (fuera de alcance). **Si se quiere**, es
una spec pequeña aparte; la paleta ya deja el token (`primary` sobre `primary-surface`) para
estilizarlo.

## R10. Tokens de gráficas

**Decision**: cuatro tonos de teal y carbón, cada uno con 3:1 o más contra `surface`:
`--color-chart-1 #1E7A8C` (4,98), `--color-chart-2 #245865` (7,90), `--color-chart-3 #2B2F36` (13,44),
`--color-chart-4 #6B6D72` (5,18). Hoy no hay gráficas por categoría; los tokens quedan definidos para la
primera que se cree (FR-019) y la regla "siempre con etiqueta de texto" se documenta en el contrato.
Los dos tonos más oscuros se parecen entre sí, así que ningún significado depende de distinguirlos: la
etiqueta de texto es obligatoria.

## R11. Pruebas y comprobaciones

- **Unitaria**: `getBudgetState` (límites 79,99; 80; 99,99; 100 con y sin `exceeded`; `limit: null`).
- **Componente**: `BudgetStateBadge` (texto, ícono y clases de énfasis por estado, `role="status"`);
  `BudgetRow` y `TransactionForm` muestran el estado; `MovementRow` y `BalanceSummary` no pintan los
  gastos con colores de estado.
- **E2E (Playwright, contra la web y el backend levantados)**: `identity.spec.ts` lee estilos
  calculados: fondo del `body`, color del título, color del anillo de foco al tabular, y repite con
  `colorScheme: "dark"` del sistema emulado para comprobar que no cambia nada. `budget.spec.ts` verifica
  los cuatro estados con datos reales.
- **Manual (quickstart)**: prueba de los 5 segundos con 5 personas (SC-003) y revisión en escala de
  grises (SC-005).
- **Regresión**: se corren todas las pruebas existentes de `web/`; no deben cambiar de resultado
  (SC-008).
