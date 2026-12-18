import type { Metadata } from "next";
import Link from "next/link";
import { BudgetRow, type BudgetRowResult } from "@/components/budget/budget-row";
import { MonthPicker } from "@/components/list/month-picker";
import { getCategories, getCategoryBudget, unwrap } from "@/lib/api/reads";
import { parseMonth } from "@/lib/format/params";
import { getNowInBogota } from "@/lib/time/bogota";

export const metadata: Metadata = { title: "Presupuesto" };

export default async function BudgetPage({ searchParams }: PageProps<"/budget">) {
	const [params, now] = await Promise.all([searchParams, getNowInBogota()]);
	const month = parseMonth(params.month) ?? now.month;

	const categories = unwrap(await getCategories("EXPENSE"));

	// Una consulta por categoría, todas a la vez. Cada una devuelve su resultado (nunca lanza por un
	// error de la API), así una lenta o con error solo afecta a su fila. No se usa `allSettled`
	// porque convertiría en «fila con error» la redirección a iniciar sesión que lanza `apiCall`.
	const rows: { id: number; name: string; icon: string; result: BudgetRowResult }[] = await Promise.all(
		categories.map(async ({ id, name, icon }) => {
			const budget = await getCategoryBudget(id, month);
			return {
				id,
				name,
				icon,
				result: budget.ok
					? ({ ok: true, budget: budget.data } as const)
					: ({ ok: false, message: budget.problem.detail } as const),
			};
		}),
	);

	return (
		<main className="flex flex-col gap-6">
			<h1 className="text-2xl font-semibold">Presupuesto</h1>
			<MonthPicker basePath="/budget" month={month} currentMonth={now.month} />
			{rows.length === 0 ? (
				<section className="flex flex-col items-start gap-3 rounded-md border border-border bg-surface p-6">
					<p>Aún no tienes categorías de gasto. Crea una para ver cuánto llevas gastado en cada una.</p>
					<Link
						href="/categories/new"
						className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2 font-medium text-on-primary"
					>
						Crear categoría
					</Link>
				</section>
			) : (
				<div className="flex flex-col gap-4">
					{rows.map((row) => (
						<BudgetRow key={row.id} categoryName={row.name} categoryIcon={row.icon} month={month} result={row.result} />
					))}
				</div>
			)}
		</main>
	);
}
