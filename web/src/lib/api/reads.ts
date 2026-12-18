import "server-only";
import type { components } from "@api-client/schema";
import { notFound } from "next/navigation";
import { cache } from "react";
import { apiCall } from "./client";
import type { ApiProblem } from "./errors";

type CategoryResponse = components["schemas"]["CategoryResponse"];
type SubcategoryResponse = components["schemas"]["SubcategoryResponse"];
type IncomeResponse = components["schemas"]["IncomeResponse"];
type IncomePage = components["schemas"]["IncomePage"];
type ExpenseResponse = components["schemas"]["ExpenseResponse"];
type ExpensePage = components["schemas"]["ExpensePage"];
type BudgetStatus = components["schemas"]["BudgetStatus"];
type BalanceResponse = components["schemas"]["BalanceResponse"];

export type ReadResult<T> = { ok: true; data: T } | { ok: false; problem: ApiProblem };

/** Un `404` (recurso ajeno o inexistente, igual en ambos casos) muestra "No encontrado". */
function settle<T>(
	result: { ok: true; data: T } | { ok: false; problem: ApiProblem },
): ReadResult<T> {
	if (!result.ok && result.problem.kind === "not-found") notFound();
	return result.ok ? { ok: true, data: result.data } : result;
}

/** Devuelve los datos o lanza para que `error.tsx` muestre "Reintentar". */
export function unwrap<T>(result: ReadResult<T>): T {
	if (result.ok) return result.data;
	throw new Error(result.problem.detail);
}

// Todas las lecturas van en `React.cache` con argumentos primitivos (server-cache-react): una
// misma consulta repetida en la misma petición se hace una sola vez.

export const getCategories = cache(
	async (type: "INCOME" | "EXPENSE" | null): Promise<ReadResult<CategoryResponse[]>> =>
		settle(
			await apiCall(
				(client) => client.GET("/api/v1/categories", { params: { query: type ? { type } : {} } }),
				{ auth: true },
			),
		),
);

export const getCategory = cache(
	async (categoryId: number): Promise<ReadResult<CategoryResponse>> =>
		settle(
			await apiCall(
				(client) => client.GET("/api/v1/categories/{categoryId}", { params: { path: { categoryId } } }),
				{ auth: true },
			),
		),
);

export const getSubcategories = cache(
	async (categoryId: number): Promise<ReadResult<SubcategoryResponse[]>> =>
		settle(
			await apiCall(
				(client) =>
					client.GET("/api/v1/categories/{categoryId}/subcategories", {
						params: { path: { categoryId } },
					}),
				{ auth: true },
			),
		),
);

export const getSubcategory = cache(
	async (categoryId: number, subcategoryId: number): Promise<ReadResult<SubcategoryResponse>> =>
		settle(
			await apiCall(
				(client) =>
					client.GET("/api/v1/categories/{categoryId}/subcategories/{subcategoryId}", {
						params: { path: { categoryId, subcategoryId } },
					}),
				{ auth: true },
			),
		),
);

export const getIncomes = cache(
	async (month: string, page: number): Promise<ReadResult<IncomePage>> =>
		settle(
			await apiCall(
				(client) => client.GET("/api/v1/incomes", { params: { query: { month, page } } }),
				{ auth: true },
			),
		),
);

export const getExpenses = cache(
	async (month: string, page: number): Promise<ReadResult<ExpensePage>> =>
		settle(
			await apiCall(
				(client) => client.GET("/api/v1/expenses", { params: { query: { month, page } } }),
				{ auth: true },
			),
		),
);

export const getIncome = cache(
	async (incomeId: number): Promise<ReadResult<IncomeResponse>> =>
		settle(
			await apiCall(
				(client) => client.GET("/api/v1/incomes/{incomeId}", { params: { path: { incomeId } } }),
				{ auth: true },
			),
		),
);

export const getExpense = cache(
	async (expenseId: number): Promise<ReadResult<ExpenseResponse>> =>
		settle(
			await apiCall(
				(client) => client.GET("/api/v1/expenses/{expenseId}", { params: { path: { expenseId } } }),
				{ auth: true },
			),
		),
);

/**
 * Consumo de una categoría de gasto en un mes. A diferencia de las demás lecturas no convierte un
 * `404` en `notFound()`: en el resumen, una categoría que falla es una fila con error y no tumba
 * la pantalla.
 */
export const getCategoryBudget = cache(
	async (categoryId: number, month: string): Promise<ReadResult<BudgetStatus>> => {
		const result = await apiCall(
			(client) =>
				client.GET("/api/v1/categories/{categoryId}/budget", {
					params: { path: { categoryId }, query: { month } },
				}),
			{ auth: true },
		);
		return result.ok ? { ok: true, data: result.data } : result;
	},
);

/** Totales y saldos de un mes (el del mes y el acumulado); los calcula el servidor. */
export const getBalance = cache(
	async (month: string): Promise<ReadResult<BalanceResponse>> =>
		settle(
			await apiCall(
				(client) => client.GET("/api/v1/balance", { params: { query: { month } } }),
				{ auth: true },
			),
		),
);
