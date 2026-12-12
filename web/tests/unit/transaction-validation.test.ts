import { describe, expect, it } from "vitest";
import { checkText } from "@/lib/validation/core";
import { validateTransaction } from "@/lib/validation/transaction";

const base = {
	categoryId: "4",
	subcategoryId: "",
	description: "Almuerzo",
	amount: "45000",
	method: "Efectivo",
	transactionDate: "2026-12-02T14:30",
};

describe("validateTransaction", () => {
	it("gasto: arma el cuerpo con paymentMethod, la fecha con segundos y subcategoryId null", () => {
		expect(validateTransaction("expense", base)).toEqual({
			errors: {},
			value: {
				categoryId: 4,
				subcategoryId: null,
				description: "Almuerzo",
				amount: 45000,
				paymentMethod: "Efectivo",
				transactionDate: "2026-12-02T14:30:00",
			},
		});
	});

	it("ingreso: arma el cuerpo con receiptMethod y la subcategoría elegida", () => {
		expect(validateTransaction("income", { ...base, subcategoryId: "9", transactionDate: "2026-12-02T14:30:15" })).toEqual({
			errors: {},
			value: {
				categoryId: 4,
				subcategoryId: 9,
				description: "Almuerzo",
				amount: 45000,
				receiptMethod: "Efectivo",
				transactionDate: "2026-12-02T14:30:15",
			},
		});
	});

	it("el cuerpo enviado siempre incluye subcategoryId (número o null)", () => {
		const sin = validateTransaction("expense", base).value;
		expect(sin && "subcategoryId" in sin).toBe(true);
		expect(sin?.subcategoryId).toBeNull();
		expect(validateTransaction("expense", { ...base, subcategoryId: "3" }).value?.subcategoryId).toBe(3);
	});

	it("categoryId: obligatorio, entero positivo", () => {
		for (const categoryId of ["", "0", "-1", "abc", "1.5"]) {
			expect(validateTransaction("expense", { ...base, categoryId }).errors.categoryId).toBe("Elige una categoría.");
		}
	});

	it("subcategoryId: opcional; si viene, entero positivo", () => {
		expect(validateTransaction("expense", { ...base, subcategoryId: "" }).errors.subcategoryId).toBeUndefined();
		expect(validateTransaction("expense", { ...base, subcategoryId: "x" }).errors.subcategoryId).toBe(
			"La subcategoría elegida no es válida.",
		);
	});

	it("description: 1 a 150 caracteres, sin espacios extremos", () => {
		expect(validateTransaction("expense", { ...base, description: "  " }).errors.description).toBe(
			"La descripción es obligatoria.",
		);
		expect(validateTransaction("expense", { ...base, description: "a".repeat(151) }).errors.description).toBe(
			"La descripción no puede superar 150 caracteres.",
		);
		expect(validateTransaction("expense", { ...base, description: "a".repeat(150) }).errors.description).toBeUndefined();
		expect(validateTransaction("expense", { ...base, description: "  Café  " }).value?.description).toBe("Café");
	});

	it("amount: > 0, hasta 10 dígitos enteros y 2 decimales; acepta . o , como decimal", () => {
		expect(validateTransaction("expense", { ...base, amount: "" }).errors.amount).toBe("El valor es obligatorio.");
		expect(validateTransaction("expense", { ...base, amount: "0" }).errors.amount).toBe("El valor debe ser mayor que cero.");
		expect(validateTransaction("expense", { ...base, amount: "-5" }).errors.amount).toBe("El valor debe ser mayor que cero.");
		expect(validateTransaction("expense", { ...base, amount: "1,234" }).errors.amount).toBe(
			"El valor puede tener como máximo 2 decimales.",
		);
		expect(validateTransaction("expense", { ...base, amount: "12.345" }).errors.amount).toBe(
			"El valor puede tener como máximo 2 decimales.",
		);
		expect(validateTransaction("expense", { ...base, amount: "12345678901" }).errors.amount).toBe(
			"El valor puede tener como máximo 10 dígitos enteros.",
		);
		expect(validateTransaction("expense", { ...base, amount: "abc" }).errors.amount).toBe("El valor no es un número válido.");
		expect(validateTransaction("expense", { ...base, amount: "45000,50" }).value?.amount).toBe(45000.5);
	});

	it("método: 1 a 50 caracteres, con el nombre según el tipo", () => {
		expect(validateTransaction("expense", { ...base, method: "" }).errors.method).toBe("El método de pago es obligatorio.");
		expect(validateTransaction("income", { ...base, method: "" }).errors.method).toBe("El método de recepción es obligatorio.");
		expect(validateTransaction("expense", { ...base, method: "a".repeat(51) }).errors.method).toBe(
			"El método de pago no puede superar 50 caracteres.",
		);
	});

	it("transactionDate: AAAA-MM-DDTHH:mm o …:ss, sin zona ni milisegundos", () => {
		expect(validateTransaction("expense", { ...base, transactionDate: "" }).errors.transactionDate).toBe(
			"La fecha y hora son obligatorias.",
		);
		for (const transactionDate of ["2026-12-02", "2026-12-02T14:30Z", "2026-12-02T14:30:00.123", "2026-02-30T10:00", "2026-12-02T25:00"]) {
			expect(validateTransaction("expense", { ...base, transactionDate }).errors.transactionDate).toBe(
				"La fecha y hora no son válidas.",
			);
		}
	});

	it("con errores no devuelve cuerpo y reporta todos los campos a la vez", () => {
		const result = validateTransaction("expense", { ...base, categoryId: "", description: "", amount: "0" });
		expect(result.value).toBeNull();
		expect(Object.keys(result.errors).sort()).toEqual(["amount", "categoryId", "description"]);
	});
});

describe("checkText con sustantivo femenino", () => {
	it("usa 'obligatoria' cuando se indica", () => {
		expect(checkText("", "La descripción", 150, { feminine: true })).toBe("La descripción es obligatoria.");
		expect(checkText("", "El nombre", 80)).toBe("El nombre es obligatorio.");
	});
});
