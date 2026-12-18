import type { BudgetStatus } from "@/lib/api/form-state";

/** Desde este porcentaje del límite (inclusive) una categoría está «por superarse». */
export const NEAR_LIMIT_PERCENT = 80;

/**
 * Estado de presupuesto de una categoría de gasto en el mes, solo para presentarlo:
 * - `none`: sin límite (no hay estado, barra ni color).
 * - `exceeded`: la API informa que el gasto superó el límite.
 * - `near`: 80 % o más del límite y aún no superado (100 % exacto cuenta aquí).
 * - `within`: menos del 80 % del límite.
 *
 * El porcentaje y `exceeded` llegan de la API; aquí no se calcula nada de negocio. `exceeded`
 * manda sobre el porcentaje para que el estado no dependa de cómo se redondee.
 */
export type BudgetState = "none" | "within" | "near" | "exceeded";

export function getBudgetState(budget: Pick<BudgetStatus, "limit" | "usedPercentage" | "exceeded">): BudgetState {
	if (budget.limit === null || budget.usedPercentage === null) return "none";
	if (budget.exceeded) return "exceeded";
	if (budget.usedPercentage >= NEAR_LIMIT_PERCENT) return "near";
	return "within";
}
