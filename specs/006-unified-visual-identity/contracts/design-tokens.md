# Contrato de interfaz: tokens de color de la web

Este es el contrato visual de `web/`. Define qué tokens existen, de dónde sale cada valor, para qué
se usan y qué pares texto/fondo están permitidos. La **única** definición de los valores es el bloque
`@theme static` de `web/src/app/globals.css`; este documento no es una segunda fuente: la prueba
`web/tests/unit/palette.test.ts` lo compara con el CSS.

## Cómo se declaran

```css
/* globals.css: única definición de la paleta */
@theme static {
  --color-*: initial;          /* se elimina la paleta por defecto de Tailwind */
  --color-bg: #F4F4F0;
  /* ... el resto de tokens de la tabla siguiente ... */
}
:root {
  color-scheme: light;
  accent-color: var(--color-primary);
}
```

Tailwind publica cada token como variable CSS en `:root` y genera sus utilidades. Los componentes usan
las utilidades (`bg-surface`, `text-alert-strong`); el CSS propio (`<progress>`, foco) usa
`var(--color-...)`. Nadie escribe un valor de color fuera de este bloque.

## Tokens

### Base (valores exactos de la presentación)

| Token | Valor | Utilidades | Uso |
|-------|-------|------------|-----|
| `--color-bg` | `#F4F4F0` | `bg-bg` | fondo de la aplicación |
| `--color-surface` | `#FFFFFF` | `bg-surface` | tarjetas, filas, tablas, diálogos, encabezado, campos |
| `--color-primary` | `#1E7A8C` | `bg-primary`, `text-primary`, `border-primary`, `outline-primary` | botón principal, enlaces, selección, foco |
| `--color-text` | `#2B2F36` | `text-text`, `bg-text/50` | texto principal, títulos, telón del diálogo |
| `--color-positive` | `#3BAA7A` | `border-positive`, `bg-positive` | solo bordes e indicadores sin texto |
| `--color-alert` | `#F26B1D` | `border-alert`, `bg-alert` | solo bordes e indicadores sin texto |

### Variantes accesibles y derivadas

| Token | Valor | Derivado de | Uso |
|-------|-------|-------------|-----|
| `--color-primary-hover` | `#216B7B` | primario + 20 % carbón | hover del botón principal |
| `--color-primary-surface` | `#E9F2F4` | primario al 10 % sobre blanco | hover de filas, selección, aviso informativo |
| `--color-on-primary` | `var(--color-surface)` | superficie | texto sobre relleno primario, positivo o alerta |
| `--color-positive-strong` | `#2B7B58` | positivo, luminosidad reducida | texto, íconos y rellenos del estado "bien" |
| `--color-positive-surface` | `#E7F5EF` | positivo al 12 % sobre blanco | fondo de confirmación e ingreso |
| `--color-alert-strong` | `#B84A0B` | alerta, luminosidad reducida | texto, íconos, bordes y rellenos de alerta |
| `--color-alert-strong-hover` | `#9C4514` | alerta fuerte + 20 % carbón | hover del botón destructivo |
| `--color-alert-surface` | `#FDEDE4` | alerta al 12 % sobre blanco | fondo de error y de alerta |
| `--color-text-muted` | `#676A6E` | 70 % carbón | texto secundario |
| `--color-border` | `#85888A` | 55 % carbón | borde de campos, controles y tarjetas |
| `--color-surface-muted` | `#E0E0DD` | 10 % carbón | fondo deshabilitado, pista de la barra, esqueletos |
| `--color-text-disabled` | `#909293` | 50 % carbón | texto de controles deshabilitados |
| `--color-chart-1` | `#1E7A8C` | teal | gráfica, serie 1 |
| `--color-chart-2` | `#245865` | teal + 45 % carbón | gráfica, serie 2 |
| `--color-chart-3` | `#2B2F36` | carbón | gráfica, serie 3 |
| `--color-chart-4` | `#6B6D72` | carbón + 30 % blanco | gráfica, serie 4 |

## Pares permitidos y su contraste mínimo

La prueba `palette.test.ts` calcula cada fila con la fórmula WCAG 2.1 y falla si no se cumple.

| Primer plano | Fondo | Mínimo | Calculado |
|--------------|-------|--------|-----------|
| `text` | `bg`, `surface`, `primary-surface`, `positive-surface`, `alert-surface` | 4,5 | 11,78 a 13,44 |
| `text-muted` | `bg`, `surface`, `primary-surface`, `positive-surface`, `alert-surface` | 4,5 | 4,77 a 5,44 |
| `primary` (texto, enlace) | `bg`, `surface` | 4,5 | 4,52 y 4,98 |
| `on-primary` | `primary`, `primary-hover`, `alert-strong`, `alert-strong-hover`, `positive-strong` | 4,5 | 4,98 a 6,41 |
| `alert-strong` | `bg`, `surface`, `alert-surface` | 4,5 | 4,73, 5,22 y 4,58 |
| `positive-strong` | `bg`, `surface`, `positive-surface` | 4,5 | 4,67, 5,15 y 4,59 |
| `border` | `bg`, `surface` | 3 (no texto) | 3,24 y 3,57 |
| `primary` (anillo de foco) | `bg`, `surface` | 3 (no texto) | 4,52 y 4,98 |
| `alert-strong`, `positive-strong` (relleno de barra) | `surface-muted`, `surface` | 3 (no texto) | ≥ 5,15 sobre `surface` |
| `chart-1` a `chart-4` | `surface` | 3 (no texto) | 4,98, 7,90, 13,44 y 5,18 |

**No permitido** (la prueba de guarda lo detecta o la revisión lo rechaza):

- `text-primary` sobre `primary-surface`, `positive-surface` o `alert-surface` (4,37 a 4,43): el texto
  ahí es `text`.
- `positive` y `alert` base como color de texto (2,64 y 2,76 sobre `bg`).
- `text` o `on-primary` sobre `alert` base (4,41 y 3,05).
- Cualquier `#hex`, `rgb()`, `hsl()` u `oklch()` fuera del bloque `@theme`, cualquier utilidad de color
  de Tailwind que no sea un token, `dark:` y `prefers-color-scheme`.

## Reglas de uso

1. **Alerta (naranja)** solo para: presupuesto "por superarse" o "superado", errores de validación o
   del sistema y acciones destructivas. Un gasto normal, un saldo, un título o un borde decorativo
   nunca lo usan.
2. **Positivo (verde)** solo para: ingresos, presupuesto "dentro del límite" y confirmaciones. Nunca
   como decoración, nunca en saldos.
3. **El estado nunca va solo en color**: siempre hay ícono de Font Awesome y texto ("Superado", "Por
   superarse", "Dentro del límite", "Ingreso", "Error", "Listo").
4. **Gráficas**: series con `chart-1` a `chart-4`, cada elemento con su nombre y valor en texto;
   `positive-strong` y `alert-strong` solo para marcar si el presupuesto se cumple.
5. **Un solo tema**: no hay modo oscuro; `color-scheme: light` fijo.
6. **Cambiar un color**: se edita su valor en `@theme static` y nada más. Si el cambio altera un
   contraste, `palette.test.ts` falla y dice qué par.

## Estado de presupuesto en pantalla

Contrato de presentación por estado (lo implementa `BudgetStateBadge`; el estado lo calcula
`getBudgetState`, ver [data-model.md](../data-model.md)):

| Estado | Insignia | Ícono | Texto | `data-state` de la barra |
|--------|----------|-------|-------|--------------------------|
| `exceeded` | relleno `alert-strong`, texto `on-primary`, negrita | `faCircleExclamation` | Superado | `exceeded` |
| `near` | contorno `alert-strong` 2 px sobre `surface`, texto `alert-strong` | `faTriangleExclamation` | Por superarse | `near` |
| `within` | contorno `positive-strong` 1 px, texto `positive-strong` | `faCircleCheck` | Dentro del límite | `within` |
| `none` | no se muestra | n/a | n/a | sin barra |

Se muestra igual en la pantalla de presupuestos y en el formulario de gasto tras guardar.

La barra de progreso es un `<progress>` con la clase `budget-progress` (definida en `globals.css`) y
un atributo `data-state` con el estado (`within`, `near` o `exceeded`): pista `surface-muted` y relleno
`positive-strong` (dentro del límite) o `alert-strong` (por superarse y superado).
