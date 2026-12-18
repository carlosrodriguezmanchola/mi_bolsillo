import type { components } from "@api-client/schema";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiCall = vi.fn();
vi.mock("@/lib/api/client", () => ({ apiCall: (...a: unknown[]) => apiCall(...a) }));
vi.mock("next/navigation", () => ({
	notFound: () => {
		throw new Error("NEXT_NOT_FOUND");
	},
}));
vi.mock("react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("react")>();
	// `cache` solo existe en el servidor de React: aquí cada llamada se ejecuta de verdad.
	return { ...actual, cache: <T,>(fn: T) => fn };
});

import { readAllMovements } from "@/lib/api/movements";
import { getBalance, unwrap } from "@/lib/api/reads";

type Income = components["schemas"]["IncomeResponse"];

const item = (id: number): Income => ({
	id,
	category: { id: 1, name: "Salario" },
	subcategory: null,
	description: `x${id}`,
	amount: 1,
	receiptMethod: "Efectivo",
	transactionDate: "2026-12-02T10:00:00",
	createdAt: null,
});

type Query = { month: string; page: number; size: number };

/** Responde según la ruta y la página que pide la función bajo prueba. */
function serve(pages: { incomes: Income[][]; expenses: Income[][] }, failOn?: { path: string; page: number }) {
	const calls: { path: string; query: Query }[] = [];
	apiCall.mockImplementation(async (request: (client: unknown) => Promise<unknown>) => {
		let captured: { path: string; query: Query } | undefined;
		const client = {
			GET: async (path: string, init: { params: { query: Query } }) => {
				captured = { path, query: init.params.query };
				return { data: undefined, response: { ok: true } };
			},
		};
		await request(client);
		const { path, query } = captured!;
		calls.push({ path, query });
		if (failOn && failOn.path === path && failOn.page === query.page) {
			return { ok: false, problem: { kind: "server", detail: "No se pudo cargar. Intenta de nuevo." } };
		}
		const list = path === "/api/v1/incomes" ? pages.incomes : pages.expenses;
		const content = list[query.page] ?? [];
		return {
			ok: true,
			status: 200,
			data: {
				content,
				page: query.page,
				size: 100,
				totalElements: list.flat().length,
				totalPages: list.length,
			},
		};
	});
	return calls;
}

beforeEach(() => {
	apiCall.mockReset();
});

describe("readAllMovements", () => {
	it("pide la página 0 de ingresos y de gastos con size 100 y el mes explícito", async () => {
		const calls = serve({ incomes: [[item(1)]], expenses: [[item(2)]] });
		const result = await readAllMovements("2026-12");
		expect(result.ok).toBe(true);
		expect(calls).toHaveLength(2);
		for (const call of calls) expect(call.query).toEqual({ month: "2026-12", page: 0, size: 100 });
		expect(calls.map((c) => c.path).sort()).toEqual(["/api/v1/expenses", "/api/v1/incomes"]);
	});

	it("lee las páginas que faltan después de conocer totalPages y junta todo", async () => {
		const calls = serve({
			incomes: [[item(1), item(2)], [item(3)], [item(4)]],
			expenses: [[item(10)]],
		});
		const result = await readAllMovements("2026-12");
		if (!result.ok) throw new Error("debía salir bien");
		expect(result.data.incomes.map((i) => i.id)).toEqual([1, 2, 3, 4]);
		expect(result.data.expenses.map((i) => i.id)).toEqual([10]);
		// Primero las páginas 0 de ambos tipos; las demás van después.
		expect(calls.slice(0, 2).every((c) => c.query.page === 0)).toBe(true);
		expect(calls.slice(2).map((c) => `${c.path}#${c.query.page}`).sort()).toEqual([
			"/api/v1/incomes#1",
			"/api/v1/incomes#2",
		]);
	});

	it("deduplica por tipo e id", async () => {
		serve({ incomes: [[item(1), item(2)], [item(2), item(3)]], expenses: [[item(1)]] });
		const result = await readAllMovements("2026-12");
		if (!result.ok) throw new Error("debía salir bien");
		expect(result.data.incomes.map((i) => i.id)).toEqual([1, 2, 3]);
		// El gasto 1 y el ingreso 1 son movimientos distintos: no se deduplican entre tipos.
		expect(result.data.expenses.map((i) => i.id)).toEqual([1]);
	});

	it("un mes sin movimientos no pide más páginas", async () => {
		const calls = serve({ incomes: [], expenses: [] });
		const result = await readAllMovements("2026-12");
		expect(result).toMatchObject({ ok: true, data: { incomes: [], expenses: [] } });
		expect(calls).toHaveLength(2);
	});

	it("si cualquier página falla devuelve el problema y ningún dato parcial", async () => {
		serve({ incomes: [[item(1)], [item(2)]], expenses: [[item(3)]] }, { path: "/api/v1/incomes", page: 1 });
		const result = await readAllMovements("2026-12");
		expect(result.ok).toBe(false);
		expect(result).not.toHaveProperty("data");
		if (!result.ok) expect(result.problem.detail).toBe("No se pudo cargar. Intenta de nuevo.");
	});

	it("un resultado fallido pasado por unwrap lanza con el detalle del problema", async () => {
		serve({ incomes: [[item(1)]], expenses: [[item(3)]] }, { path: "/api/v1/expenses", page: 0 });
		const result = await readAllMovements("2026-12");
		expect(() => unwrap(result)).toThrow("No se pudo cargar. Intenta de nuevo.");
	});
});

describe("getBalance", () => {
	const balance = {
		month: "2026-12",
		incomeTotal: 3000000,
		expenseTotal: 1250500,
		monthBalance: 1749500,
		accumulatedBalance: 2049500,
	};

	it("llama a GET /api/v1/balance con el mes y devuelve los cinco campos", async () => {
		let seen: { path: string; query: unknown } | undefined;
		apiCall.mockImplementation(async (request: (client: unknown) => Promise<unknown>) => {
			await request({
				GET: async (path: string, init: { params: { query: unknown } }) => {
					seen = { path, query: init.params.query };
					return { data: balance, response: { ok: true } };
				},
			});
			return { ok: true, status: 200, data: balance };
		});
		const result = await getBalance("2026-12");
		expect(seen).toEqual({ path: "/api/v1/balance", query: { month: "2026-12" } });
		expect(result).toEqual({ ok: true, data: balance });
	});

	it("una falla devuelve el problema y unwrap lanza", async () => {
		apiCall.mockResolvedValue({ ok: false, problem: { kind: "server", detail: "El servicio no responde." } });
		const result = await getBalance("2026-12");
		expect(result.ok).toBe(false);
		expect(() => unwrap(result)).toThrow("El servicio no responde.");
	});
});
