import { describe, expect, it } from "vitest";
import { parseId, parseMonth, parsePage, parseType } from "@/lib/format/params";

describe("parseMonth", () => {
	it.each(["2026-12", "2026-01", "1999-06"])("acepta %s", (m) => {
		expect(parseMonth(m)).toBe(m);
	});

	it.each(["2026-13", "2026-00", "0000-05", "26-12", "2026-1", "dic", "", "2026-12-01", " 2026-12"])(
		"descarta %s",
		(m) => {
			expect(parseMonth(m)).toBeNull();
		},
	);

	it("descarta valores que no son un texto simple", () => {
		expect(parseMonth(undefined)).toBeNull();
		expect(parseMonth(["2026-12", "2026-11"])).toBeNull();
	});
});

describe("parsePage", () => {
	it("la URL cuenta las páginas desde 1 y devuelve el índice desde 0 de la API", () => {
		expect(parsePage("1")).toBe(0);
		expect(parsePage("2")).toBe(1);
		expect(parsePage("8")).toBe(7);
		expect(parsePage("21474837")).toBe(21474836);
	});

	it("usa la primera página si es inválido, cero o está fuera de rango", () => {
		for (const v of ["0", "-1", "21474838", "1.5", "abc", "", undefined, ["1", "2"]]) {
			expect(parsePage(v as string | string[] | undefined)).toBe(0);
		}
	});
});

describe("parseType", () => {
	it("devuelve INCOME o EXPENSE y null en otro caso", () => {
		expect(parseType("INCOME")).toBe("INCOME");
		expect(parseType("EXPENSE")).toBe("EXPENSE");
		expect(parseType("income")).toBeNull();
		expect(parseType(undefined)).toBeNull();
	});
});

describe("parseId", () => {
	it("acepta enteros positivos", () => {
		expect(parseId("1")).toBe(1);
		expect(parseId("42")).toBe(42);
	});

	it("descarta cero, negativos, decimales, texto y valores fuera de rango", () => {
		for (const v of ["0", "-1", "1.5", "abc", "", "1e3", "99999999999999999999"]) {
			expect(parseId(v)).toBeNull();
		}
	});
});
