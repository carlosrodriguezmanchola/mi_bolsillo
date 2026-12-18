import { BudgetStateBadge } from "@/components/budget/budget-state-badge";
import { Alert } from "@/components/ui/alert";
import { getBudgetState } from "@/lib/budget/state";
import { formatMoney, formatPercent } from "@/lib/format/money";
import type { BudgetStatus } from "@/lib/api/form-state";

/**
 * Lo gastado en el mes en una categoría, con su límite y porcentaje si los tiene. Todo lo entrega
 * la API: aquí no se calcula nada. Si la API envía una alerta, se muestra destacada y con su
 * texto exacto; el gasto ya está guardado, así que no se presenta como un error.
 */
export function BudgetConsumption({ budget }: { budget: BudgetStatus }) {
	const { spent, limit, usedPercentage, alert } = budget;
	const state = getBudgetState(budget);

	return (
		<section
			data-testid="budget-consumption"
			aria-label="Presupuesto de la categoría en el mes"
			className="flex flex-col gap-3"
		>
			{alert ? (
				<Alert variant="warning" title="Presupuesto superado">
					{alert}
				</Alert>
			) : null}
			<BudgetStateBadge state={state} />
			<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
				<dt className="text-text-muted">Gastado en el mes</dt>
				<dd className="font-medium">{formatMoney(spent)}</dd>
				{limit !== null ? (
					<>
						<dt className="text-text-muted">Límite</dt>
						<dd className="font-medium">{formatMoney(limit)}</dd>
					</>
				) : null}
				{usedPercentage !== null ? (
					<>
						<dt className="text-text-muted">Usado</dt>
						<dd className="font-medium">{formatPercent(usedPercentage)}</dd>
					</>
				) : null}
			</dl>
			{usedPercentage !== null ? (
				<progress
					aria-label="Porcentaje del límite usado"
					max={100}
					value={Math.min(usedPercentage, 100)}
					data-state={state}
					className="budget-progress h-2 w-full"
				/>
			) : null}
		</section>
	);
}
