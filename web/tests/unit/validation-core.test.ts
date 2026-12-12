import { describe, expect, it } from "vitest";
import {
	checkDateTimeLocal,
	checkEmail,
	checkPassword,
	checkText,
	parseMoney,
} from "@/lib/validation/core";

describe("checkText", () => {
	it("exige al menos un carácter y respeta el máximo", () => {
		expect(checkText("", "El nombre", 80)).toBe("El nombre es obligatorio.");
		expect(checkText("   ", "El nombre", 80)).toBe("El nombre es obligatorio.");
		expect(checkText("a".repeat(81), "El nombre", 80)).toBe(
			"El nombre no puede superar 80 caracteres.",
		);
		expect(checkText("a".repeat(80), "El nombre", 80)).toBeNull();
		expect(checkText("  Comida  ", "El nombre", 80)).toBeNull();
	});
});

describe("checkEmail", () => {
	it("valida el formato y el máximo de 150 caracteres", () => {
		expect(checkEmail("")).toBe("El email es obligatorio.");
		expect(checkEmail("ana@")).toBe("El email no tiene un formato válido.");
		expect(checkEmail("ana correo.com")).toBe("El email no tiene un formato válido.");
		expect(checkEmail("ana@correo.com")).toBeNull();
		expect(checkEmail(`${"a".repeat(145)}@c.com`)).toBe("El email no puede superar 150 caracteres.");
	});
});

describe("checkPassword", () => {
	it("pide de 8 a 72 caracteres y como máximo 72 bytes en UTF-8", () => {
		expect(checkPassword("")).toBe("La clave es obligatoria.");
		expect(checkPassword("corta")).toBe("La clave debe tener entre 8 y 72 caracteres.");
		expect(checkPassword("a".repeat(73))).toBe("La clave debe tener entre 8 y 72 caracteres.");
		expect(checkPassword("a".repeat(72))).toBeNull();
		expect(checkPassword("unaClaveSegura1")).toBeNull();
		// 40 caracteres de 2 bytes = 80 bytes: pasa de 72 bytes aunque tenga menos de 72 caracteres
		expect(checkPassword("ñ".repeat(40))).toBe("La clave no puede superar 72 bytes en UTF-8.");
	});
});

describe("parseMoney", () => {
	it("acepta . o , como separador decimal", () => {
		expect(parseMoney("45000")).toEqual({ ok: true, value: 45000 });
		expect(parseMoney("12,5")).toEqual({ ok: true, value: 12.5 });
		expect(parseMoney("12.50")).toEqual({ ok: true, value: 12.5 });
		expect(parseMoney("0,01")).toEqual({ ok: true, value: 0.01 });
		expect(parseMoney("9999999999,99")).toEqual({ ok: true, value: 9999999999.99 });
	});

	it("rechaza vacío, cero, negativos y texto", () => {
		expect(parseMoney("")).toEqual({ ok: false, message: "El valor es obligatorio." });
		expect(parseMoney("0")).toEqual({ ok: false, message: "El valor debe ser mayor que cero." });
		expect(parseMoney("0,00")).toEqual({ ok: false, message: "El valor debe ser mayor que cero." });
		expect(parseMoney("-5")).toEqual({ ok: false, message: "El valor debe ser mayor que cero." });
		expect(parseMoney("abc")).toMatchObject({ ok: false });
		expect(parseMoney("1e5")).toMatchObject({ ok: false });
	});

	it("rechaza más de 2 decimales (1,234 y 12.345 se leen como decimales)", () => {
		const esperado = { ok: false, message: "El valor puede tener como máximo 2 decimales." };
		expect(parseMoney("1,234")).toEqual(esperado);
		expect(parseMoney("12.345")).toEqual(esperado);
	});

	it("rechaza más de 10 dígitos enteros", () => {
		expect(parseMoney("12345678901")).toEqual({
			ok: false,
			message: "El valor puede tener como máximo 10 dígitos enteros.",
		});
	});
});

describe("checkDateTimeLocal", () => {
	it("normaliza a AAAA-MM-DDTHH:mm:ss", () => {
		expect(checkDateTimeLocal("2026-12-02T14:30")).toEqual({ ok: true, value: "2026-12-02T14:30:00" });
		expect(checkDateTimeLocal("2026-12-02T14:30:45")).toEqual({ ok: true, value: "2026-12-02T14:30:45" });
		expect(checkDateTimeLocal("2026-12-31T23:59")).toEqual({ ok: true, value: "2026-12-31T23:59:00" });
		expect(checkDateTimeLocal("2028-02-29T10:00")).toMatchObject({ ok: true });
	});

	it("rechaza vacío, fechas imposibles y formatos con zona o milisegundos", () => {
		expect(checkDateTimeLocal("")).toEqual({ ok: false, message: "La fecha y hora son obligatorias." });
		const invalida = { ok: false, message: "La fecha y hora no son válidas." };
		expect(checkDateTimeLocal("2026-02-30T10:00")).toEqual(invalida);
		expect(checkDateTimeLocal("2027-02-29T10:00")).toEqual(invalida);
		expect(checkDateTimeLocal("2026-13-01T10:00")).toEqual(invalida);
		expect(checkDateTimeLocal("2026-12-01T24:00")).toEqual(invalida);
		expect(checkDateTimeLocal("2026-12-01T10:60")).toEqual(invalida);
		expect(checkDateTimeLocal("0000-12-01T10:00")).toEqual(invalida);
		expect(checkDateTimeLocal("2026-12-01T10:00Z")).toEqual(invalida);
		expect(checkDateTimeLocal("2026-12-01T10:00:00.123")).toEqual(invalida);
		expect(checkDateTimeLocal("2026-12-01T10:00-05:00")).toEqual(invalida);
	});
});
