import { describe, expect, it } from "vitest";
import { NEAR_LIMIT_PERCENT, getBudgetState } from "@/lib/budget/state";

const caso = (limit: number | null, usedPercentage: number | null, exceeded: boolean) => ({ limit, usedPercentage, exceeded });

describe("getBudgetState", () => {
	it("el umbral de «por superarse» es el 80 %", () => {
		expect(NEAR_LIMIT_PERCENT).toBe(80);
	});

	it.each([
		["sin límite", caso(null, null, false), "none"],
		["sin límite aunque la API diga superado", caso(null, null, true), "none"],
		["con límite pero sin porcentaje", caso(100, null, false), "none"],
		["0 % del límite", caso(100, 0, false), "within"],
		["79,99 % sigue dentro del límite", caso(100, 79.99, false), "within"],
		["80 % ya está por superarse", caso(100, 80, false), "near"],
		["99,99 % por superarse", caso(100, 99.99, false), "near"],
		["100 % exacto no está superado: por superarse", caso(100, 100, false), "near"],
		["más de 100 % con exceeded: superado", caso(100, 100.01, true), "exceeded"],
		["exceeded manda aunque el porcentaje sea bajo", caso(100, 75, true), "exceeded"],
	] as const)("%s", (_nombre, entrada, esperado) => {
		expect(getBudgetState(entrada)).toBe(esperado);
	});
});
