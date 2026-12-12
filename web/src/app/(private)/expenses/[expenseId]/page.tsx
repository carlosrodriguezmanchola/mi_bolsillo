import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteExpenseAction } from "@/actions/expenses";
import { DeleteTransaction } from "@/components/forms/delete-transaction";
import { TransactionForm } from "@/components/forms/transaction-form";
import { getCategories, getExpense, getSubcategories, unwrap } from "@/lib/api/reads";
import { parseId } from "@/lib/format/params";

export const metadata: Metadata = { title: "Modificar gasto" };

export default async function ExpensePage({ params }: PageProps<"/expenses/[expenseId]">) {
	const expenseId = parseId((await params).expenseId) ?? notFound();

	// El movimiento y las categorías no dependen entre sí: van en paralelo.
	const [expenseResult, categoriesResult] = await Promise.all([getExpense(expenseId), getCategories("EXPENSE")]);
	const expense = unwrap(expenseResult);
	const categories = unwrap(categoriesResult).map(({ id, name }) => ({ id, name }));
	// Las subcategorías dependen de la categoría del movimiento: van después.
	const subcategories = unwrap(await getSubcategories(expense.category.id)).map(({ id, name }) => ({ id, name }));

	return (
		<main className="flex flex-col gap-8">
			<TransactionForm
				mode="edit"
				kind="expense"
				transactionId={expense.id}
				categories={categories}
				initialSubcategories={subcategories}
				initial={{
					categoryId: String(expense.category.id),
					subcategoryId: expense.subcategory ? String(expense.subcategory.id) : "",
					description: expense.description,
					amount: String(expense.amount),
					method: expense.paymentMethod,
					transactionDate: expense.transactionDate,
				}}
			/>
			{/* Los datos de la confirmación son los guardados, no lo que se haya escrito sin guardar. */}
			<DeleteTransaction
				kind="expense"
				summary={{ description: expense.description, amount: expense.amount, transactionDate: expense.transactionDate }}
				action={deleteExpenseAction.bind(null, expense.id, expense.transactionDate.slice(0, 7))}
				listHref={`/expenses?month=${expense.transactionDate.slice(0, 7)}`}
			/>
		</main>
	);
}
