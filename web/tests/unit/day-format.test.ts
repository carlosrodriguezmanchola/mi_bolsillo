import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDayLabel } from "@/lib/format/day";
import { formatTime } from "@/lib/format/datetime";

describe("formatDayLabel", () => {
	it("da el día con la primera letra en mayúscula", () => {
		expect(formatDayLabel("2026-12-11")).toBe("Viernes, 11 de diciembre");
		expect(formatDayLabel("2026-12-01")).toBe("Martes, 1 de diciembre");
	});

	it("antepone «Hoy · » al día de hoy", () => {
		expect(formatDayLabel("2026-12-11", true)).toBe("Hoy · Viernes, 11 de diciembre");
	});

	it("no se desfasa un día con otra zona horaria del proceso", () => {
		for (const zone of ["America/Los_Angeles", "Asia/Tokyo", "Pacific/Kiritimati"]) {
			vi.stubEnv("TZ", zone);
			expect(formatDayLabel("2026-12-11")).toBe("Viernes, 11 de diciembre");
			expect(formatDayLabel("2026-01-01")).toBe("Jueves, 1 de enero");
		}
	});

	afterEach(() => vi.unstubAllEnvs());
});

describe("formatTime", () => {
	it("da la hora en 12 horas sin segundos ni cero a la izquierda (FR-025)", () => {
		expect(formatTime("2026-12-02T19:45:10")).toBe("7:45 p. m.");
		expect(formatTime("2026-12-02T08:00:00")).toBe("8:00 a. m.");
		expect(formatTime("2026-12-02T09:05:00")).toBe("9:05 a. m.");
		expect(formatTime("2026-12-02T23:59:59")).toBe("11:59 p. m.");
	});

	it("el mediodía es 12:00 p. m. y la medianoche 12:00 a. m.", () => {
		expect(formatTime("2026-12-02T12:00:00")).toBe("12:00 p. m.");
		expect(formatTime("2026-12-02T12:30:00")).toBe("12:30 p. m.");
		expect(formatTime("2026-12-02T00:00:00")).toBe("12:00 a. m.");
		expect(formatTime("2026-12-02T00:30:00")).toBe("12:30 a. m.");
	});

	it("no convierte la hora aunque el proceso tenga otra zona horaria", () => {
		for (const zone of ["America/Los_Angeles", "Asia/Tokyo"]) {
			vi.stubEnv("TZ", zone);
			expect(formatTime("2026-12-02T23:59:00")).toBe("11:59 p. m.");
		}
	});

	it("devuelve el valor tal cual si no tiene el formato esperado", () => {
		expect(formatTime("sin fecha")).toBe("sin fecha");
	});
});
