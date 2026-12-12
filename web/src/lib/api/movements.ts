import "server-only";
import type { components } from "@api-client/schema";
import { cache } from "react";
import { apiCall } from "./client";
import type { ReadResult } from "./reads";

type IncomeResponse = components["schemas"]["IncomeResponse"];
type ExpenseResponse = components["schemas"]["ExpenseResponse"];

/** Máximo de movimientos por página que acepta la API. */
const PAGE_SIZE = 100;

type Page<T> = { content: T[]; totalPages: number };
type PageResult<T> = Awaited<ReturnType<typeof apiCall<Page<T>>>>;

const fetchIncomes = (month: string, page: number): Promise<PageResult<IncomeResponse>> =>
	apiCall(
		(client) => client.GET("/api/v1/incomes", { params: { query: { month, page, size: PAGE_SIZE } } }),
		{ auth: true },
	);

const fetchExpenses = (month: string, page: number): Promise<PageResult<ExpenseResponse>> =>
	apiCall(
		(client) => client.GET("/api/v1/expenses", { params: { query: { month, page, size: PAGE_SIZE } } }),
		{ auth: true },
	);

/** Quita los repetidos (una página puede traer de nuevo un movimiento si se registra otro durante la lectura). */
function unique<T extends { id: number }>(items: T[]): T[] {
	return [...new Map(items.map((item) => [item.id, item])).values()];
}

/** Lee todas las páginas de un tipo: la primera ya está leída y las demás van en paralelo. */
async function readRest<T extends { id: number }>(
	first: Page<T>,
	fetchPage: (page: number) => Promise<PageResult<T>>,
): Promise<ReadResult<T[]>> {
	const rest = await Promise.all(
		Array.from({ length: Math.max(first.totalPages - 1, 0) }, (_, index) => fetchPage(index + 1)),
	);
	const failed = rest.find((result) => !result.ok);
	if (failed && !failed.ok) return { ok: false, problem: failed.problem };
	const pages = rest.flatMap((result) => (result.ok ? [result.data.content] : []));
	return { ok: true, data: unique([...first.content, ...pages.flat()]) };
}

/**
 * Todos los ingresos y gastos de un mes, sin paginar. La API entrega hasta 100 por página, así que
 * se lee la primera de cada tipo (en paralelo), se conoce `totalPages` y se piden las demás
 * (también en paralelo). Si cualquier página falla no se devuelve nada parcial: los totales y la
 * línea de tiempo nunca deben mostrar un mes incompleto.
 */
export const readAllMovements = cache(
	async (
		month: string,
	): Promise<ReadResult<{ incomes: IncomeResponse[]; expenses: ExpenseResponse[] }>> => {
		const [firstIncomes, firstExpenses] = await Promise.all([fetchIncomes(month, 0), fetchExpenses(month, 0)]);
		if (!firstIncomes.ok) return { ok: false, problem: firstIncomes.problem };
		if (!firstExpenses.ok) return { ok: false, problem: firstExpenses.problem };

		const [incomes, expenses] = await Promise.all([
			readRest(firstIncomes.data, (page) => fetchIncomes(month, page)),
			readRest(firstExpenses.data, (page) => fetchExpenses(month, page)),
		]);
		if (!incomes.ok) return incomes;
		if (!expenses.ok) return expenses;
		return { ok: true, data: { incomes: incomes.data, expenses: expenses.data } };
	},
);
