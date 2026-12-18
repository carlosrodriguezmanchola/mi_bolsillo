import type { Metadata } from "next";
import { BalanceSummary } from "@/components/home/balance-summary";
import { Timeline } from "@/components/home/timeline";
import { TodayControl } from "@/components/home/today-control";
import { readAllMovements } from "@/lib/api/movements";
import { getBalance, getCategories, unwrap } from "@/lib/api/reads";
import { formatMonthLabel } from "@/lib/format/month";
import { getNowInBogota } from "@/lib/time/bogota";
import { buildTimeline } from "@/lib/timeline/build-timeline";

export const metadata: Metadata = { title: "Inicio" };

// Pantalla principal (spec 004): los ingresos y gastos del mes actual en una línea de tiempo por
// día, situada en hoy. Reemplaza la decisión de la spec 003 de que no mostrara datos. Los totales
// y saldos los calcula el backend; la web solo agrupa, ordena y da formato.
export default async function HomePage() {
	const now = await getNowInBogota();
	const [movementsResult, balanceResult, categoriesResult] = await Promise.all([
		readAllMovements(now.month),
		getBalance(now.month),
		getCategories(null),
	]);
	// Un fallo en las lecturas del mes lleva a `error.tsx` con «Reintentar»: nunca datos parciales.
	const movements = unwrap(movementsResult);
	const balance = unwrap(balanceResult);
	// Si las categorías no cargan, la lista se muestra igual con el ícono de reemplazo.
	const icons: Record<number, string> = categoriesResult.ok
		? Object.fromEntries(categoriesResult.data.map((category) => [category.id, category.icon]))
		: {};

	const timeline = buildTimeline(movements.incomes, movements.expenses, {
		month: now.month,
		today: now.dateTime.slice(0, 10),
	});

	return (
		<main className="flex flex-col gap-6">
			<h1 className="text-2xl font-semibold">Movimientos de {formatMonthLabel(now.month)}</h1>
			<BalanceSummary
				month={balance.month}
				incomeTotal={balance.incomeTotal}
				expenseTotal={balance.expenseTotal}
				monthBalance={balance.monthBalance}
				accumulatedBalance={balance.accumulatedBalance}
			/>
			{timeline.isEmpty ? (
				<p role="status" className="rounded-md border border-border bg-surface p-4">
					Este mes aún no tienes movimientos.
				</p>
			) : null}
			<Timeline days={timeline.days} icons={icons} />
			<TodayControl />
		</main>
	);
}
