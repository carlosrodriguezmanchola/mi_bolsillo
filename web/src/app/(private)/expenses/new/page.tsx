import type { Metadata } from "next";
import Link from "next/link";
import { TransactionForm } from "@/components/forms/transaction-form";
import { getCategories, unwrap } from "@/lib/api/reads";
import { getNowInBogota } from "@/lib/time/bogota";

export const metadata: Metadata = { title: "Registrar gastos" };

export default async function NewExpensePage() {
	// Las dos lecturas son independientes: van en paralelo.
	const [categoriesResult, now] = await Promise.all([getCategories("EXPENSE"), getNowInBogota()]);
	const categories = unwrap(categoriesResult).map(({ id, name }) => ({ id, name }));

	if (categories.length === 0) {
		return (
			<main className="flex flex-col items-start gap-4">
				<h1 className="text-2xl font-semibold">Registrar gastos</h1>
				<p>Para registrar un gasto primero necesitas una categoría de gasto.</p>
				<Link
					href="/categories/new"
					className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
				>
					Ir a Categorías
				</Link>
			</main>
		);
	}

	return (
		<main>
			<TransactionForm kind="expense" categories={categories} defaultDateTime={now.dateTime} />
		</main>
	);
}
