# Modelo de datos: Identidad visual unificada

No hay entidades persistentes: no se crean tablas, columnas ni DTO, y no cambia ningún dato del
usuario. Las "entidades" de la spec son definiciones de presentación.

## Paleta (conjunto de tokens)

Conjunto único, con nombre, definido en `web/src/app/globals.css` (bloque `@theme static`).

| Campo | Descripción |
|-------|-------------|
| Nombre | `--color-<nombre>` en minúsculas; el mismo nombre es el de las utilidades de Tailwind (`bg-<nombre>`, `text-<nombre>`) |
| Valor | un `#RRGGBB`, o una referencia `var(--color-<otro>)` para un alias |
| Origen | base de la presentación, o variante derivada de una base (qué mezcla o qué ajuste de luminosidad) |
| Usos permitidos | primer plano, fondo, borde o indicador |

Reglas:

- Los seis tokens base (`bg`, `surface`, `primary`, `text`, `positive`, `alert`) tienen exactamente
  los valores de la spec (FR-001).
- Toda variante declara de qué base sale (FR-002) y no se inventan grises: los grises son mezclas del
  carbón con el fondo.
- Un token no tiene más de una definición (FR-003).
- Cada par primer plano/fondo permitido cumple su contraste mínimo (FR-010 a FR-012); la tabla está en
  [contracts/design-tokens.md](contracts/design-tokens.md).

Relaciones: una **variante** depende de una **base**. Si cambia la base, la variante derivada se
revisa (la prueba de contraste avisa si deja de cumplir).

## Estado de presupuesto

Estado de una categoría de gasto en el mes, **derivado** (no se guarda) de los campos que entrega la
API.

| Entrada | Tipo | Fuente |
|---------|------|--------|
| `limit` | `number \| null` | `BudgetStatus.limit` |
| `usedPercentage` | `number \| null` | `BudgetStatus.usedPercentage` |
| `exceeded` | `boolean` | `BudgetStatus.exceeded` |

Salida: `BudgetState = "none" | "within" | "near" | "exceeded"`.

Reglas de decisión, en este orden:

| # | Condición | Estado |
|---|-----------|--------|
| 1 | `limit === null` (o `usedPercentage === null`) | `none` |
| 2 | `exceeded === true` | `exceeded` |
| 3 | `usedPercentage >= 80` | `near` |
| 4 | en cualquier otro caso | `within` |

Transiciones (un cambio de estado solo ocurre cuando cambia el gasto o el límite; la web recalcula
con cada respuesta de la API):

```text
within ──(gasto sube a ≥ 80 %)──▶ near ──(gasto supera el límite)──▶ exceeded
   ▲                               │                                   │
   └──(baja el gasto o sube el límite)────────────────────────────────┘
none ◀──(se quita el límite)── cualquiera;  none ──(se pone un límite)──▶ within | near | exceeded
```

Validación: el umbral es la constante `NEAR_LIMIT_PERCENT = 80` y vive solo en
`web/src/lib/budget/state.ts`. Casos de prueba obligatorios: `79,99` → `within`; `80` → `near`;
`100` con `exceeded: false` → `near`; `100,01` con `exceeded: true` → `exceeded`; `limit: null` →
`none`.
