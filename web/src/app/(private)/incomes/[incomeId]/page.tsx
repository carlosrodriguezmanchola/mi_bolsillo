import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TransactionForm } from "@/components/forms/transaction-form";
import { getCategories, getIncome, getSubcategories, unwrap } from "@/lib/api/reads";
import { parseId } from "@/lib/format/params";

export const metadata: Metadata = { title: "Modificar ingreso" };

export default async function IncomePage({ params }: PageProps<"/incomes/[incomeId]">) {
	const incomeId = parseId((await params).incomeId) ?? notFound();

	// El movimiento y las categorías no dependen entre sí: van en paralelo.
	const [incomeResult, categoriesResult] = await Promise.all([getIncome(incomeId), getCategories("INCOME")]);
	const income = unwrap(incomeResult);
	const categories = unwrap(categoriesResult).map(({ id, name }) => ({ id, name }));
	// Las subcategorías dependen de la categoría del movimiento: van después.
	const subcategories = unwrap(await getSubcategories(income.category.id)).map(({ id, name }) => ({ id, name }));

	return (
		<main>
			<TransactionForm
				mode="edit"
				kind="income"
				transactionId={income.id}
				categories={categories}
				initialSubcategories={subcategories}
				initial={{
					categoryId: String(income.category.id),
					subcategoryId: income.subcategory ? String(income.subcategory.id) : "",
					description: income.description,
					amount: String(income.amount),
					method: income.receiptMethod,
					transactionDate: income.transactionDate,
				}}
			/>
		</main>
	);
}
