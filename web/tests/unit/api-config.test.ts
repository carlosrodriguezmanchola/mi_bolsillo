import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiBaseUrl } from "@/lib/api/config";

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("getApiBaseUrl", () => {
	it("falla nombrando la variable cuando falta", () => {
		vi.stubEnv("API_BASE_URL", "");
		expect(() => getApiBaseUrl()).toThrow(/API_BASE_URL/);
	});

	it("falla nombrando la variable cuando no es una URL http(s) válida", () => {
		vi.stubEnv("API_BASE_URL", "localhost:8080");
		expect(() => getApiBaseUrl()).toThrow(/API_BASE_URL/);
		vi.stubEnv("API_BASE_URL", "ftp://servidor");
		expect(() => getApiBaseUrl()).toThrow(/API_BASE_URL/);
	});

	it("devuelve el origen sin la barra final", () => {
		vi.stubEnv("API_BASE_URL", "http://localhost:8080/");
		expect(getApiBaseUrl()).toBe("http://localhost:8080");
		vi.stubEnv("API_BASE_URL", "https://api.ejemplo.com");
		expect(getApiBaseUrl()).toBe("https://api.ejemplo.com");
	});
});
