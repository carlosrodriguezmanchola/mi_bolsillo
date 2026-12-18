import type { Metadata } from "next";
import Link from "next/link";
import { DeletedNotice } from "@/components/list/deleted-notice";
import { MonthPicker } from "@/components/list/month-picker";
import { Pagination } from "@/components/list/pagination";
import { TransactionList } from "@/components/list/transaction-list";
import { getCategories, getIncomes, unwrap } from "@/lib/api/reads";
import { parseMonth, parsePage } from "@/lib/format/params";
import { getNowInBogota } from "@/lib/time/bogota";

export const metadata: Metadata = { title: "Mis ingresos" };

export default async function IncomesPage({ searchParams }: PageProps<"/incomes">) {
	const [params, now] = await Promise.all([searchParams, getNowInBogota()]);
	// Un mes o una página inválidos en la URL no rompen la pantalla: vuelven al mes actual y a la primera.
	const month = parseMonth(params.month) ?? now.month;
	const page = parsePage(params.page);

	// El historial y las categorías (para el ícono) son independientes: van en paralelo.
	const [historyResult, categoriesResult] = await Promise.all([getIncomes(month, page), getCategories("INCOME")]);
	const history = unwrap(historyResult);
	// Si las categorías no cargan, la lista se muestra igual con el ícono de reemplazo.
	const icons: Record<number, string> = categoriesResult.ok
		? Object.fromEntries(categoriesResult.data.map((category) => [category.id, category.icon]))
		: {};

	return (
		<main className="flex flex-col gap-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h1 className="text-2xl font-semibold">Mis ingresos</h1>
				<Link
					href="/incomes/new"
					className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
				>
					Registrar ingreso
				</Link>
			</div>
			{params.deleted === "1" ? <DeletedNotice message="Ingreso eliminado." /> : null}
			<MonthPicker basePath="/incomes" month={month} currentMonth={now.month} />
			<TransactionList
				kind="income"
				items={history.content}
				icons={icons}
				month={month}
				totalElements={history.totalElements}
			/>
			<Pagination
				basePath="/incomes"
				month={month}
				page={page}
				totalPages={history.totalPages}
				totalElements={history.totalElements}
			/>
		</main>
	);
}
