import { beforeEach, describe, expect, it, vi } from "vitest";

const galletas = new Map<string, string>();
const cabeceras = new Map<string, string>();

vi.mock("next/headers", () => ({
	cookies: async () => ({
		get: (nombre: string) => (galletas.has(nombre) ? { value: galletas.get(nombre) } : undefined),
		has: (nombre: string) => galletas.has(nombre),
	}),
	headers: async () => ({ get: (nombre: string) => cabeceras.get(nombre) ?? null }),
}));
vi.mock("next/navigation", () => ({
	redirect: (destino: string) => {
		throw new Error(`REDIRECT:${destino}`);
	},
}));

import { SessionUnavailableError, requireSession, requireSessionForRoute } from "@/lib/session/require-session";

beforeEach(() => {
	galletas.clear();
	cabeceras.clear();
});

describe("requireSession", () => {
	it("devuelve el token de acceso", async () => {
		galletas.set("mb_access", "acceso.jwt");
		await expect(requireSession()).resolves.toBe("acceso.jwt");
	});

	it("sin sesión redirige a /login?next=<x-mb-path> pasando por safeNext", async () => {
		cabeceras.set("x-mb-path", "/expenses?month=2026-12");
		await expect(requireSession()).rejects.toThrow(
			`REDIRECT:/login?next=${encodeURIComponent("/expenses?month=2026-12")}`,
		);
	});

	it("una ruta peligrosa en x-mb-path se descarta", async () => {
		cabeceras.set("x-mb-path", "//evil.com");
		await expect(requireSession()).rejects.toThrow("REDIRECT:/login");
		await expect(requireSession()).rejects.not.toThrow(/evil/);
	});

	it("sin cabecera x-mb-path, next queda en /", async () => {
		await expect(requireSession()).rejects.toThrow("REDIRECT:/login");
		await expect(requireSession()).rejects.not.toThrow(/next=/);
	});

	it("con cookie de renovación pero sin acceso no redirige: la sesión no está disponible (evita un bucle)", async () => {
		galletas.set("mb_refresh", "renovacion.jwt");
		await expect(requireSession()).rejects.toBeInstanceOf(SessionUnavailableError);
	});
});

describe("requireSessionForRoute", () => {
	it("devuelve el token", async () => {
		galletas.set("mb_access", "acceso.jwt");
		const r = await requireSessionForRoute();
		expect(r).toEqual({ token: "acceso.jwt" });
	});

	it("sin sesión responde 401 JSON con detail en vez de redirigir", async () => {
		const r = await requireSessionForRoute();
		expect("response" in r).toBe(true);
		if ("response" in r) {
			expect(r.response.status).toBe(401);
			expect(await r.response.json()).toEqual({ detail: expect.any(String) });
		}
	});
});
