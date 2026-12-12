import { describe, expect, it } from "vitest";
import { formatDateTime, toDateTimeInput } from "@/lib/format/datetime";
import { formatMoney } from "@/lib/format/money";
import { formatMonthLabel } from "@/lib/format/month";

describe("formatMoney", () => {
	it("usa separador de miles y dos decimales (es-CO)", () => {
		expect(formatMoney(45000.5)).toBe("45.000,50");
		expect(formatMoney(100)).toBe("100,00");
		expect(formatMoney(9999999999.99)).toBe("9.999.999.999,99");
		expect(formatMoney(0.05)).toBe("0,05");
	});
});

describe("formatDateTime", () => {
	it("corta la cadena sin pasar por Date y da la hora en 12 horas (FR-025)", () => {
		expect(formatDateTime("2026-12-02T14:30:00")).toBe("02/12/2026 2:30 p. m.");
		expect(formatDateTime("2026-12-31T23:59:59")).toBe("31/12/2026 11:59 p. m.");
		expect(formatDateTime("2026-01-01T00:00:00")).toBe("01/01/2026 12:00 a. m.");
	});

	it("el mediodía es 12:00 p. m. y pasada la medianoche 12:30 a. m.", () => {
		expect(formatDateTime("2026-12-02T12:00:00")).toBe("02/12/2026 12:00 p. m.");
		expect(formatDateTime("2026-12-02T12:59:59")).toBe("02/12/2026 12:59 p. m.");
		expect(formatDateTime("2026-12-02T00:30:00")).toBe("02/12/2026 12:30 a. m.");
		expect(formatDateTime("2026-12-02T01:05:00")).toBe("02/12/2026 1:05 a. m.");
	});

	it("devuelve el texto tal cual si no tiene el formato esperado", () => {
		expect(formatDateTime("basura")).toBe("basura");
	});
});

describe("toDateTimeInput", () => {
	it("recorta los segundos para el campo datetime-local", () => {
		expect(toDateTimeInput("2026-12-02T14:30:45")).toBe("2026-12-02T14:30");
	});
});

describe("formatMonthLabel", () => {
	it("escribe el mes en español", () => {
		expect(formatMonthLabel("2026-12")).toBe("diciembre de 2026");
		expect(formatMonthLabel("2027-01")).toBe("enero de 2027");
	});
});
