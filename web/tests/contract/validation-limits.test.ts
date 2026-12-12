import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { LIMITS } from "@/lib/validation/limits";

// Lee el contrato y comprueba que los límites del validador no se desvían de él.
const contrato = parse(
	readFileSync(path.resolve(__dirname, "../../../contracts/openapi.yaml"), "utf8"),
) as { components: { schemas: Record<string, { properties: Record<string, Record<string, unknown>> }> } };

const esquema = (nombre: string) => contrato.components.schemas[nombre].properties;

describe("límites del validador frente a contracts/openapi.yaml", () => {
	it("registro", () => {
		const p = esquema("RegisterRequest");
		expect(p.name.maxLength).toBe(LIMITS.userName);
		expect(p.email.maxLength).toBe(LIMITS.email);
		expect(p.password.minLength).toBe(LIMITS.passwordMin);
		expect(p.password.maxLength).toBe(LIMITS.passwordMax);
	});

	it("inicio de sesión", () => {
		expect(esquema("LoginRequest").email.maxLength).toBe(LIMITS.email);
	});

	it("categorías y subcategorías", () => {
		expect(esquema("CategoryCreateRequest").name.maxLength).toBe(LIMITS.categoryName);
		expect(esquema("CategoryCreateRequest").icon.maxLength).toBe(LIMITS.icon);
		expect(esquema("CategoryUpdateRequest").name.maxLength).toBe(LIMITS.categoryName);
		expect(esquema("SubcategoryRequest").name.maxLength).toBe(LIMITS.categoryName);
		expect(esquema("SubcategoryRequest").icon.maxLength).toBe(LIMITS.icon);
	});

	it("ingresos y gastos", () => {
		for (const nombre of ["IncomeRequest", "ExpenseRequest"]) {
			expect(esquema(nombre).description.maxLength).toBe(LIMITS.description);
		}
		expect(esquema("IncomeRequest").receiptMethod.maxLength).toBe(LIMITS.method);
		expect(esquema("ExpenseRequest").paymentMethod.maxLength).toBe(LIMITS.method);
	});

	it("dinero: máximo de 10 enteros y 2 decimales", () => {
		const money = contrato.components.schemas.Money as unknown as { maximum: number };
		expect(money.maximum).toBe(Number("9".repeat(LIMITS.moneyIntegerDigits) + "." + "9".repeat(LIMITS.moneyDecimals)));
	});
});
