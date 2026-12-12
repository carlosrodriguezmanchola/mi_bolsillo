import { describe, expect, it } from "vitest";
import { validateCategory, validateSubcategory } from "@/lib/validation/category";

const valida = { name: "Comida", type: "EXPENSE", icon: "utensils", budgetLimit: "" } as const;

describe("validateCategory", () => {
	it("acepta una categoría de gasto sin límite (null)", () => {
		expect(validateCategory(valida)).toEqual({
			errors: {},
			value: { name: "Comida", type: "EXPENSE", icon: "utensils", budgetLimit: null },
		});
	});

	it("name: 1 a 80 caracteres, sin espacios extremos", () => {
		expect(validateCategory({ ...valida, name: "" }).errors.name).toBe("El nombre es obligatorio.");
		expect(validateCategory({ ...valida, name: "a".repeat(81) }).errors.name).toBe(
			"El nombre no puede superar 80 caracteres.",
		);
		expect(validateCategory({ ...valida, name: "  Comida  " }).value?.name).toBe("Comida");
	});

	it("type: INCOME o EXPENSE", () => {
		expect(validateCategory({ ...valida, type: "OTRO" as never }).errors.type).toBe(
			"Elige si es de ingreso o de gasto.",
		);
	});

	it("icon: obligatorio y del catálogo", () => {
		expect(validateCategory({ ...valida, icon: "" }).errors.icon).toBe("Elige un logo.");
		expect(validateCategory({ ...valida, icon: "no-existe" }).errors.icon).toBe(
			"El logo elegido no está disponible.",
		);
	});

	it("budgetLimit: vacío es sin límite; con valor, > 0 con 10 enteros y 2 decimales", () => {
		expect(validateCategory({ ...valida, budgetLimit: "100,50" }).value?.budgetLimit).toBe(100.5);
		expect(validateCategory({ ...valida, budgetLimit: "0" }).errors.budgetLimit).toBe(
			"El valor debe ser mayor que cero.",
		);
		expect(validateCategory({ ...valida, budgetLimit: "1,234" }).errors.budgetLimit).toBe(
			"El valor puede tener como máximo 2 decimales.",
		);
		expect(validateCategory({ ...valida, budgetLimit: "12345678901" }).errors.budgetLimit).toBe(
			"El valor puede tener como máximo 10 dígitos enteros.",
		);
	});

	it("budgetLimit solo aplica al gasto: en ingreso se ignora y queda null", () => {
		const r = validateCategory({ ...valida, type: "INCOME", budgetLimit: "500" });
		expect(r.errors).toEqual({});
		expect(r.value?.budgetLimit).toBeNull();
	});
});

describe("validateSubcategory", () => {
	it("name: 1 a 80 caracteres", () => {
		expect(validateSubcategory({ name: "", icon: "" }).errors.name).toBe("El nombre es obligatorio.");
		expect(validateSubcategory({ name: "a".repeat(81), icon: "" }).errors.name).toBe(
			"El nombre no puede superar 80 caracteres.",
		);
	});

	it("icon: opcional; vacío es null y uno del catálogo se conserva", () => {
		expect(validateSubcategory({ name: "Almuerzos", icon: "" }).value).toEqual({ name: "Almuerzos", icon: null });
		expect(validateSubcategory({ name: "Almuerzos", icon: "utensils" }).value?.icon).toBe("utensils");
		expect(validateSubcategory({ name: "Almuerzos", icon: "no-existe" }).errors.icon).toBe(
			"El logo elegido no está disponible.",
		);
	});
});
