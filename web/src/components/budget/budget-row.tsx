import type { BudgetStatus } from "@/lib/api/form-state";
import { CategoryIcon } from "@/components/ui/category-icon";
import { getBudgetState } from "@/lib/budget/state";
import { BudgetConsumption } from "./budget-consumption";

export type BudgetRowResult = { ok: true; budget: BudgetStatus } | { ok: false; message: string };

/**
 * Fila del resumen de presupuesto: una categoría de gasto y su consumo en el mes. Si la consulta
 * de esa categoría falló, la fila muestra el error y «Reintentar»; las demás filas no se ven
 * afectadas. Lo gastado, el límite, el porcentaje y la alerta vienen de la API: no se calculan.
 */
export function BudgetRow({
	categoryName,
	categoryIcon,
	month,
	result,
}: {
	categoryName: string;
	categoryIcon: string;
	month: string;
	result: BudgetRowResult;
}) {
	// El borde acompaña al estado (acento); el texto y el ícono de la insignia llevan la información.
	const state = result.ok ? getBudgetState(result.budget) : "none";
	const border = state === "exceeded" ? "border-alert-strong" : state === "near" ? "border-alert" : "border-border";
	return (
		<article className={`flex flex-col gap-3 rounded-md border ${border} bg-surface p-4`}>
			<div className="flex items-center gap-3">
				<CategoryIcon id={categoryIcon} className="size-6 shrink-0" />
				<h2 className="text-lg font-semibold">{categoryName}</h2>
			</div>
			{result.ok ? (
				<BudgetConsumption budget={result.budget} />
			) : (
				<div className="flex flex-col items-start gap-2">
					<p className="text-sm">{result.message}</p>
					{/* Recarga completa de la pantalla del mismo mes: repite todas las consultas. */}
					<a
						href={`/budget?month=${month}`}
						className="inline-flex min-h-11 items-center rounded-md border border-border px-4 py-2 font-medium hover:bg-primary-surface"
					>
						Reintentar
					</a>
				</div>
			)}
		</article>
	);
}
