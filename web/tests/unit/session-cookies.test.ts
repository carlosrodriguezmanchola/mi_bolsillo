import { beforeEach, describe, expect, it, vi } from "vitest";

const almacen = {
	set: vi.fn(),
	delete: vi.fn(),
	get: vi.fn(),
	has: vi.fn(),
};
vi.mock("next/headers", () => ({ cookies: async () => almacen }));

import {
	ACCESS_COOKIE,
	REFRESH_COOKIE,
	clearSessionCookies,
	setAccessCookie,
	setSessionCookies,
} from "@/lib/session/cookies";
import { accessCookieOptions, refreshCookieOptions } from "@/lib/session/cookie-options";

const login = {
	accessToken: "acceso.jwt",
	refreshToken: "renovacion.jwt",
	tokenType: "Bearer" as const,
	accessTokenExpiresIn: 3600,
	refreshTokenExpiresIn: 604800,
};

beforeEach(() => {
	vi.clearAllMocks();
	vi.unstubAllEnvs();
});

describe("opciones de las cookies", () => {
	it("el acceso dura accessTokenExpiresIn − 60 s y es httpOnly, lax, path /", () => {
		const o = accessCookieOptions(3600);
		expect(o).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 3540 });
	});

	it("la renovación dura refreshTokenExpiresIn", () => {
		expect(refreshCookieOptions(604800)).toMatchObject({
			httpOnly: true,
			sameSite: "lax",
			path: "/",
			maxAge: 604800,
		});
	});

	it("Secure solo en producción", () => {
		vi.stubEnv("NODE_ENV", "production");
		expect(accessCookieOptions(3600).secure).toBe(true);
		expect(refreshCookieOptions(604800).secure).toBe(true);
		vi.stubEnv("NODE_ENV", "development");
		expect(accessCookieOptions(3600).secure).toBe(false);
	});

	it("nunca produce un Max-Age menor que 1", () => {
		expect(accessCookieOptions(30).maxAge).toBe(1);
	});
});

describe("setSessionCookies", () => {
	it("escribe ambas cookies con su vigencia", async () => {
		await setSessionCookies(login);
		expect(almacen.set).toHaveBeenCalledTimes(2);
		expect(almacen.set).toHaveBeenCalledWith(
			ACCESS_COOKIE,
			"acceso.jwt",
			expect.objectContaining({ maxAge: 3540, httpOnly: true }),
		);
		expect(almacen.set).toHaveBeenCalledWith(
			REFRESH_COOKIE,
			"renovacion.jwt",
			expect.objectContaining({ maxAge: 604800, httpOnly: true }),
		);
	});
});

describe("setAccessCookie (renovación)", () => {
	it("solo escribe el acceso: la cookie de renovación no se reescribe", async () => {
		await setAccessCookie("nuevo.jwt", 3600);
		expect(almacen.set).toHaveBeenCalledTimes(1);
		expect(almacen.set).toHaveBeenCalledWith(ACCESS_COOKIE, "nuevo.jwt", expect.anything());
	});
});

describe("clearSessionCookies", () => {
	it("borra ambas cookies", async () => {
		await clearSessionCookies();
		expect(almacen.delete).toHaveBeenCalledWith(ACCESS_COOKIE);
		expect(almacen.delete).toHaveBeenCalledWith(REFRESH_COOKIE);
	});
});
