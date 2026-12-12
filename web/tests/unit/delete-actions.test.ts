import { beforeEach, describe, expect, it, vi } from "vitest";

const apiCall = vi.fn();
const revalidatePath = vi.fn();
const redirect = vi.fn((url: string, type?: string) => {
	// Como el real: redirigir interrumpe la acción lanzando una excepción de control.
	throw new Error(`NEXT_REDIRECT ${type} ${url}`);
});
vi.mock("@/lib/api/client", () => ({ apiCall: (...a: unknown[]) => apiCall(...a) }));
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));
vi.mock("next/navigation", () => ({
	redirect: (...a: [string, string?]) => redirect(...a),
	RedirectType: { push: "push", replace: "replace" },
}));
vi.mock("@/lib/session/require-session", () => ({ requireSession: vi.fn(async () => "token") }));

import { deleteExpenseAction } from "@/actions/expenses";
import { deleteIncomeAction } from "@/actions/incomes";

/** Responde a `apiCall` y deja ver con qué ruta y parámetros se llamó al cliente. */
function respond(result: unknown) {
	const calls: { method: string; path: string; init: unknown }[] = [];
	apiCall.mockImplementation(async (request: (client: unknown) => Promise<unknown>) => {
		const client = {
			DELETE: async (path: string, init: unknown) => {
				calls.push({ method: "DELETE", path, init });
				return { response: { ok: true } };
			},
		};
		await request(client);
		return result;
	});
	return calls;
}

beforeEach(() => {
	apiCall.mockReset();
	revalidatePath.mockReset();
	redirect.mockClear();
});

describe("deleteExpenseAction", () => {
	it("elimina por el contrato, revalida lo que muestra el gasto y redirige a la lista del mes", async () => {
		const calls = respond({ ok: true, data: undefined, status: 204 });

		await expect(deleteExpenseAction(8, "2026-12")).rejects.toThrow("NEXT_REDIRECT replace /expenses?month=2026-12&deleted=1");

		expect(calls).toEqual([
			{ method: "DELETE", path: "/api/v1/expenses/{expenseId}", init: { params: { path: { expenseId: 8 } } } },
		]);
		expect(apiCall.mock.calls[0][1]).toEqual({ auth: true });
		const paths = revalidatePath.mock.calls.map(([path]) => path);
		expect(paths).toEqual(expect.arrayContaining(["/expenses", "/", "/expenses/8", "/budget"]));
	});

	it("un mes que no cumple AAAA-MM se omite del destino", async () => {
		respond({ ok: true, data: undefined, status: 204 });
		await expect(deleteExpenseAction(8, "2026-13")).rejects.toThrow("NEXT_REDIRECT replace /expenses?deleted=1");
		await expect(deleteExpenseAction(8, "//evil.test")).rejects.toThrow("NEXT_REDIRECT replace /expenses?deleted=1");
	});

	it("un 404 no redirige: devuelve not-found sin revalidar nada", async () => {
		respond({ ok: false, problem: { kind: "not-found", status: 404, detail: "El gasto no existe.", fields: [] } });

		await expect(deleteExpenseAction(8, "2026-12")).resolves.toEqual({ status: "not-found" });

		expect(redirect).not.toHaveBeenCalled();
		expect(revalidatePath).not.toHaveBeenCalled();
	});

	it("un error de red o del servidor devuelve error con el mensaje, sin redirigir ni revalidar", async () => {
		respond({
			ok: false,
			problem: {
				kind: "unavailable",
				status: null,
				detail: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo.",
				fields: [],
			},
		});

		await expect(deleteExpenseAction(8, "2026-12")).resolves.toEqual({
			status: "error",
			message: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo.",
		});
		expect(redirect).not.toHaveBeenCalled();
		expect(revalidatePath).not.toHaveBeenCalled();
	});
});

describe("deleteIncomeAction", () => {
	it("elimina por el contrato, revalida y redirige a la lista de ingresos del mes", async () => {
		const calls = respond({ ok: true, data: undefined, status: 204 });

		await expect(deleteIncomeAction(3, "2026-11")).rejects.toThrow("NEXT_REDIRECT replace /incomes?month=2026-11&deleted=1");

		expect(calls).toEqual([
			{ method: "DELETE", path: "/api/v1/incomes/{incomeId}", init: { params: { path: { incomeId: 3 } } } },
		]);
		const paths = revalidatePath.mock.calls.map(([path]) => path);
		expect(paths).toEqual(expect.arrayContaining(["/incomes", "/", "/incomes/3"]));
	});

	it("un 404 devuelve not-found sin redirigir, y un fallo devuelve error con el mensaje", async () => {
		respond({ ok: false, problem: { kind: "not-found", status: 404, detail: "El ingreso no existe.", fields: [] } });
		await expect(deleteIncomeAction(3, "2026-11")).resolves.toEqual({ status: "not-found" });

		respond({ ok: false, problem: { kind: "unavailable", status: null, detail: "Sin conexión.", fields: [] } });
		await expect(deleteIncomeAction(3, "2026-11")).resolves.toEqual({ status: "error", message: "Sin conexión." });
		expect(redirect).not.toHaveBeenCalled();
	});
});
