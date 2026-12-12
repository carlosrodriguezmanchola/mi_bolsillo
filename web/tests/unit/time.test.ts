import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => undefined }));

import { formatBogota, getNowInBogota } from "@/lib/time/bogota";

describe("formatBogota", () => {
	it("convierte UTC a America/Bogota (UTC−5, sin horario de verano)", () => {
		expect(formatBogota(new Date("2026-12-11T20:05:09Z"))).toEqual({
			dateTime: "2026-12-11T15:05",
			month: "2026-12",
		});
	});

	it("23:59 de Bogotá es 04:59 UTC del día siguiente y sigue en el mes anterior", () => {
		expect(formatBogota(new Date("2026-12-01T04:59:00Z"))).toEqual({
			dateTime: "2026-11-30T23:59",
			month: "2026-11",
		});
	});

	it("la medianoche de Bogotá abre el mes nuevo", () => {
		expect(formatBogota(new Date("2026-12-01T05:00:00Z"))).toEqual({
			dateTime: "2026-12-01T00:00",
			month: "2026-12",
		});
	});

	it("usa 24 horas (medianoche es 00, no 24)", () => {
		expect(formatBogota(new Date("2027-01-01T05:00:00Z")).dateTime).toBe("2027-01-01T00:00");
	});
});

describe("getNowInBogota", () => {
	it("usa el reloj actual", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-12-11T20:05:09Z"));
		await expect(getNowInBogota()).resolves.toEqual({
			dateTime: "2026-12-11T15:05",
			month: "2026-12",
		});
		vi.useRealTimers();
	});
});
