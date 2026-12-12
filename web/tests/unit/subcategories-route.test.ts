import { beforeEach, describe, expect, it, vi } from "vitest";

const apiCall = vi.fn();
const requireSessionForRoute = vi.fn();
vi.mock("@/lib/api/client", () => ({ apiCall: (...a: unknown[]) => apiCall(...a) }));
vi.mock("@/lib/session/require-session", () => ({
	requireSessionForRoute: () => requireSessionForRoute(),
}));

import { GET } from "@/app/api/categories/[categoryId]/subcategories/route";

const llamar = (categoryId: string) =>
	GET(new Request("http://localhost/api/categories/x/subcategories"), {
		params: Promise.resolve({ categoryId }),
	});

beforeEach(() => {
	apiCall.mockReset();
	requireSessionForRoute.mockReset();
	requireSessionForRoute.mockResolvedValue({ token: "secreto.jwt" });
});

describe("GET /api/categories/[categoryId]/subcategories", () => {
	it("sin sesión responde 401 en JSON y no llama a la API", async () => {
		requireSessionForRoute.mockResolvedValue({
			response: Response.json({ detail: "Tu sesión no está activa. Inicia sesión de nuevo." }, { status: 401 }),
		});
		const response = await llamar("4");
		expect(response.status).toBe(401);
		expect((await response.json()).detail).toMatch(/sesión/);
		expect(apiCall).not.toHaveBeenCalled();
	});

	it("responde 400 si categoryId no es un entero positivo, sin llamar a la API", async () => {
		for (const id of ["0", "-1", "abc", "1.5", ""]) {
			const response = await llamar(id);
			expect(response.status).toBe(400);
			expect(typeof (await response.json()).detail).toBe("string");
		}
		expect(apiCall).not.toHaveBeenCalled();
	});

	it("responde 200 con solo { id, name } y Cache-Control: no-store", async () => {
		apiCall.mockResolvedValue({
			ok: true,
			status: 200,
			data: [
				{ id: 1, name: "Almuerzos", icon: "utensils", categoryId: 4, extra: "no" },
				{ id: 2, name: "Cenas", icon: null },
			],
		});
		const response = await llamar("4");
		expect(response.status).toBe(200);
		expect(response.headers.get("Cache-Control")).toBe("no-store");
		expect(await response.json()).toEqual([
			{ id: 1, name: "Almuerzos" },
			{ id: 2, name: "Cenas" },
		]);
	});

	it("no expone el token en la respuesta", async () => {
		apiCall.mockResolvedValue({ ok: true, status: 200, data: [] });
		const response = await llamar("4");
		const texto = `${await response.text()} ${[...response.headers.values()].join(" ")}`;
		expect(texto).not.toContain("secreto.jwt");
	});

	it("un error de la API se devuelve con su mensaje y su estado", async () => {
		apiCall.mockResolvedValue({
			ok: false,
			problem: { kind: "not-found", status: 404, detail: "La categoría no existe.", fields: [] },
		});
		const response = await llamar("4");
		expect(response.status).toBe(404);
		expect(response.headers.get("Cache-Control")).toBe("no-store");
		expect((await response.json()).detail).toBe("La categoría no existe.");
	});

	it("si la API no responde devuelve 503 con el mensaje genérico", async () => {
		apiCall.mockResolvedValue({
			ok: false,
			problem: { kind: "unavailable", status: 0, detail: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo.", fields: [] },
		});
		const response = await llamar("4");
		expect(response.status).toBe(503);
		expect((await response.json()).detail).toMatch(/No pudimos comunicarnos/);
	});
});
