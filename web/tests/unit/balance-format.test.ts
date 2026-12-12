import { describe, expect, it } from "vitest";
import { formatBalance } from "@/lib/format/balance";

describe("formatBalance", () => {
	it("el cero nunca lleva signo", () => {
		expect(formatBalance(0)).toBe("0,00");
		expect(formatBalance(-0)).toBe("0,00");
	});

	it("un saldo negativo conserva el signo menos", () => {
		expect(formatBalance(-1250.5)).toBe("-1.250,50");
		expect(formatBalance(-0.01)).toBe("-0,01");
	});

	it("da formato es-CO con dos decimales", () => {
		expect(formatBalance(1749500)).toBe("1.749.500,00");
		expect(formatBalance(9999999999.99)).toBe("9.999.999.999,99");
		expect(formatBalance(0.6)).toBe("0,60");
	});
});
