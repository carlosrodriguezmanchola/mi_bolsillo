import "server-only";
import type { components } from "@api-client/schema";
import { notFound } from "next/navigation";
import { cache } from "react";
import { apiCall } from "./client";
import type { ApiProblem } from "./errors";

type CategoryResponse = components["schemas"]["CategoryResponse"];
type SubcategoryResponse = components["schemas"]["SubcategoryResponse"];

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
