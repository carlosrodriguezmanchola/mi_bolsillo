import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { config, proxy } from "@/proxy";

const BASE = "http://localhost:3000";

function request(path: string, options: { cookies?: string; headers?: Record<string, string>; method?: string } = {}) {
	const headers = new Headers(options.headers);
	if (options.cookies) headers.set("cookie", options.cookies);
	return new NextRequest(`${BASE}${path}`, { method: options.method ?? "GET", headers });
}

const fetchMock = vi.fn();

beforeEach(() => {
	vi.stubEnv("API_BASE_URL", "http://backend:8080");
	vi.stubGlobal("fetch", fetchMock);
	fetchMock.mockReset();
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

const refreshOk = () =>
	fetchMock.mockResolvedValue(
		Response.json({ accessToken: "nuevo.jwt", tokenType: "Bearer", accessTokenExpiresIn: 3600 }),
	);

describe("matcher", () => {
	it("excluye estáticos, imágenes, favicon y archivos con extensión", () => {
		const patron = new RegExp(`^${config.matcher[0]}$`);
		expect(patron.test("/expenses")).toBe(true);
		expect(patron.test("/")).toBe(true);
		expect(patron.test("/_next/static/chunk.js")).toBe(false);
		expect(patron.test("/_next/image")).toBe(false);
		expect(patron.test("/favicon.ico")).toBe(false);
		expect(patron.test("/logo.png")).toBe(false);
	});
});

describe("rutas públicas", () => {
	it("GET /login?reason=expired borra ambas cookies y deja pasar", async () => {
		const res = await proxy(request("/login?reason=expired", { cookies: "mb_access=a; mb_refresh=r" }));
		expect(res.status).toBe(200);
		expect(res.headers.get("location")).toBeNull();
		expect(res.cookies.get("mb_access")?.value).toBe("");
		expect(res.cookies.get("mb_refresh")?.value).toBe("");
	});

	it("con mb_refresh redirige a / (303)", async () => {
		const res = await proxy(request("/login", { cookies: "mb_refresh=r" }));
		expect(res.status).toBe(303);
		expect(new URL(res.headers.get("location")!).pathname).toBe("/");
	});

	it("con next-action deja pasar sin tocar cookies ni redirigir", async () => {
		for (const ruta of ["/login", "/login?reason=expired", "/register"]) {
			const res = await proxy(
				request(ruta, { cookies: "mb_refresh=r", method: "POST", headers: { "next-action": "abc" } }),
			);
			expect(res.status).toBe(200);
			expect(res.headers.get("location")).toBeNull();
			expect(res.cookies.getAll()).toEqual([]);
		}
	});

	it("sin sesión deja pasar", async () => {
		const res = await proxy(request("/register"));
		expect(res.status).toBe(200);
	});
});

describe("rutas privadas sin sesión", () => {
	it("sin mb_refresh redirige a /login?next=<ruta y consulta> (303)", async () => {
		const res = await proxy(request("/expenses?month=2026-12&page=2"));
		expect(res.status).toBe(303);
		const destino = new URL(res.headers.get("location")!);
		expect(destino.pathname).toBe("/login");
		expect(destino.searchParams.get("next")).toBe("/expenses?month=2026-12&page=2");
	});

	it("en la raíz no añade next", async () => {
		const res = await proxy(request("/"));
		expect(new URL(res.headers.get("location")!).search).toBe("");
	});

	it("una Server Action pasa para que la propia acción redirija", async () => {
		const res = await proxy(request("/expenses/new", { method: "POST", headers: { "next-action": "abc" } }));
		expect(res.status).toBe(200);
		expect(res.headers.get("location")).toBeNull();
	});

	it("/api/* responde 401 JSON en vez de redirigir", async () => {
		const res = await proxy(request("/api/categories/1/subcategories"));
		expect(res.status).toBe(401);
		expect(await res.json()).toEqual({ detail: expect.any(String) });
	});
});

describe("renovación del acceso", () => {
	it("200: guarda mb_access en la respuesta y lo reenvía en la cabecera cookie", async () => {
		refreshOk();
		const res = await proxy(request("/expenses", { cookies: "mb_refresh=renov.jwt" }));

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0];
		expect(String(url)).toBe("http://backend:8080/api/v1/auth/refresh");
		expect(init.method).toBe("POST");
		expect(JSON.parse(init.body)).toEqual({ refreshToken: "renov.jwt" });
		expect(init.signal).toBeInstanceOf(AbortSignal);

		expect(res.status).toBe(200);
		expect(res.cookies.get("mb_access")?.value).toBe("nuevo.jwt");
		expect(res.cookies.get("mb_refresh")).toBeUndefined();
		expect(res.headers.get("x-middleware-request-cookie")).toContain("mb_access=nuevo.jwt");
		expect(res.headers.get("x-middleware-request-cookie")).toContain("mb_refresh=renov.jwt");
	});

	it("401 redirige a /login?reason=expired&next=… (303)", async () => {
		fetchMock.mockResolvedValue(Response.json({ detail: "x" }, { status: 401 }));
		const res = await proxy(request("/budget?month=2026-11", { cookies: "mb_refresh=r" }));
		expect(res.status).toBe(303);
		const destino = new URL(res.headers.get("location")!);
		expect(destino.searchParams.get("reason")).toBe("expired");
		expect(destino.searchParams.get("next")).toBe("/budget?month=2026-11");
	});

	it("401 en una Server Action quita la renovación para que la acción redirija sola", async () => {
		fetchMock.mockResolvedValue(Response.json({ detail: "x" }, { status: 401 }));
		const res = await proxy(
			request("/expenses/new", { cookies: "mb_refresh=r", method: "POST", headers: { "next-action": "a" } }),
		);
		expect(res.status).toBe(200);
		expect(res.headers.get("x-middleware-request-cookie") ?? "").not.toContain("mb_refresh");
	});

	it("401 en /api/* responde 401 JSON", async () => {
		fetchMock.mockResolvedValue(Response.json({ detail: "x" }, { status: 401 }));
		const res = await proxy(request("/api/categories/1/subcategories", { cookies: "mb_refresh=r" }));
		expect(res.status).toBe(401);
	});

	it("red caída o 5xx no cierra la sesión: la petición sigue sin acceso", async () => {
		fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
		let res = await proxy(request("/expenses", { cookies: "mb_refresh=r" }));
		expect(res.status).toBe(200);
		expect(res.cookies.getAll()).toEqual([]);
		expect(res.headers.get("x-middleware-request-cookie") ?? "").not.toContain("mb_access");

		fetchMock.mockResolvedValueOnce(new Response("boom", { status: 503 }));
		res = await proxy(request("/expenses", { cookies: "mb_refresh=r" }));
		expect(res.status).toBe(200);
		expect(res.cookies.getAll()).toEqual([]);
	});

	it("con mb_access deja pasar sin llamar a la API", async () => {
		const res = await proxy(request("/expenses", { cookies: "mb_access=a; mb_refresh=r" }));
		expect(res.status).toBe(200);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe("x-mb-path", () => {
	it("se escribe con la ruta y la consulta actuales", async () => {
		const res = await proxy(request("/expenses?month=2026-12", { cookies: "mb_access=a; mb_refresh=r" }));
		expect(res.headers.get("x-middleware-request-x-mb-path")).toBe("/expenses?month=2026-12");
	});

	it("sobrescribe la que traiga el cliente", async () => {
		const res = await proxy(
			request("/expenses", { cookies: "mb_access=a; mb_refresh=r", headers: { "x-mb-path": "//evil.com" } }),
		);
		expect(res.headers.get("x-middleware-request-x-mb-path")).toBe("/expenses");
	});
});
