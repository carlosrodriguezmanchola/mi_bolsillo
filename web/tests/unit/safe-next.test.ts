import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/session/safe-next";

describe("safeNext", () => {
	it.each([
		["/expenses", "/expenses"],
		["/expenses?month=2026-12&page=2", "/expenses?month=2026-12&page=2"],
		["/categories/12/subcategories/new", "/categories/12/subcategories/new"],
	])("acepta la ruta interna %s", (entrada, esperado) => {
		expect(safeNext(entrada)).toBe(esperado);
	});

	it.each([
		["//evil.com"],
		["/\\evil.com"],
		["http://evil.com"],
		["https://evil.com/x"],
		["javascript:alert(1)"],
		["evil.com"],
		[""],
		["/a/%0d\r\nSet-Cookie: x=1"],
		["/a\u0000b"],
		["/https:evil.com"],
		["/login"],
		["/login?next=/"],
		["/login/otra"],
		["/register"],
		["/register?x=1"],
		["/loginfoo"],
	])("devuelve / para %s", (entrada) => {
		expect(safeNext(entrada)).toBe("/");
	});

	it("devuelve / para valores que no son texto", () => {
		expect(safeNext(null)).toBe("/");
		expect(safeNext(undefined)).toBe("/");
	});
});
