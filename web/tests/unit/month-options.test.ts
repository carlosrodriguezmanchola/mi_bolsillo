import { describe, expect, it } from "vitest";
import { buildMonthOptions, nextMonth, previousMonth } from "@/lib/format/month-options";

describe("buildMonthOptions", () => {
	it("devuelve 36 meses hacia atrás y 12 hacia delante desde el mes actual, en orden", () => {
		const options = buildMonthOptions("2026-12", "2026-12");
		expect(options).toHaveLength(36 + 1 + 12);
		expect(options[0].value).toBe("2023-12");
		expect(options[36].value).toBe("2026-12");
		expect(options.at(-1)?.value).toBe("2027-12");
		const values = options.map((o) => o.value);
		expect(values).toEqual([...values].sort());
		expect(new Set(values).size).toBe(values.length);
	});

	it("cruza el cambio de año sin saltarse meses", () => {
		const values = buildMonthOptions("2026-02", "2026-02").map((o) => o.value);
		expect(values).toContain("2025-12");
		expect(values).toContain("2026-01");
		expect(values).toContain("2027-01");
		expect(values).toContain("2027-02");
		expect(values.filter((v) => v.startsWith("2026-")).length).toBe(12);
	});

	it("las etiquetas están en español y empiezan con mayúscula", () => {
		const options = buildMonthOptions("2026-12", "2026-12");
		expect(options.find((o) => o.value === "2026-12")?.label).toBe("Diciembre de 2026");
		expect(options.find((o) => o.value === "2027-01")?.label).toBe("Enero de 2027");
	});

	it("añade el mes seleccionado si queda fuera del rango, en su lugar", () => {
		const antiguo = buildMonthOptions("2026-12", "2019-03");
		expect(antiguo).toHaveLength(50);
		expect(antiguo[0].value).toBe("2019-03");
		const lejano = buildMonthOptions("2026-12", "2031-07");
		expect(lejano).toHaveLength(50);
		expect(lejano.at(-1)?.value).toBe("2031-07");
	});

	it("no duplica el mes seleccionado si ya está en el rango", () => {
		expect(buildMonthOptions("2026-12", "2026-05")).toHaveLength(49);
	});
});

describe("previousMonth y nextMonth", () => {
	it("cruzan el cambio de año", () => {
		expect(previousMonth("2026-01")).toBe("2025-12");
		expect(nextMonth("2026-12")).toBe("2027-01");
	});

	it("dentro del mismo año", () => {
		expect(previousMonth("2026-12")).toBe("2026-11");
		expect(nextMonth("2026-01")).toBe("2026-02");
	});
});
