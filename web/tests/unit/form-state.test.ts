import { describe, expect, it } from "vitest";
import type { ApiProblem } from "@/lib/api/errors";
import { initialFormState, problemToFormState } from "@/lib/api/form-state";

const valores = { name: "Comida", icon: "utensils" };
const problema = (parcial: Partial<ApiProblem>): ApiProblem => ({
	kind: "validation",
	status: 400,
	detail: "Hay campos con errores. Corrígelos e inténtalo de nuevo.",
	fields: [],
	...parcial,
});

describe("initialFormState", () => {
	it("empieza en idle con los valores recibidos", () => {
		const s = initialFormState(valores);
		expect(s.status).toBe("idle");
		expect(s.values).toBe(valores);
		expect(s.fieldErrors).toEqual({});
		expect(s.formError).toBeNull();
		expect(s.result).toBeNull();
		expect(s.budget).toBeNull();
	});
});

describe("problemToFormState", () => {
	it("asigna cada error al campo que existe en el formulario", () => {
		const s = problemToFormState(
			problema({ fields: [{ field: "name", message: "El nombre es obligatorio." }] }),
			valores,
			["name", "icon"],
		);
		expect(s.status).toBe("error");
		expect(s.fieldErrors).toEqual({ name: "El nombre es obligatorio." });
		expect(s.formError).toBeNull();
		expect(s.values).toBe(valores);
	});

	it("manda a formError el error de un campo que el formulario no tiene", () => {
		const s = problemToFormState(
			problema({ fields: [{ field: "categoryId", message: "La categoría no existe." }] }),
			valores,
			["name"],
		);
		expect(s.fieldErrors).toEqual({});
		expect(s.formError).toBe("La categoría no existe.");
	});

	it("sin errores por campo usa el detalle como formError", () => {
		const s = problemToFormState(problema({ kind: "business", status: 422, detail: "La categoría no existe." }), valores, ["name"]);
		expect(s.formError).toBe("La categoría no existe.");
	});

	it("un conflicto sin campos se asigna al campo indicado si existe", () => {
		const s = problemToFormState(
			problema({ kind: "conflict", status: 409, detail: "Ya existe una categoría con ese nombre." }),
			valores,
			["name"],
			"name",
		);
		expect(s.fieldErrors).toEqual({ name: "Ya existe una categoría con ese nombre." });
		expect(s.formError).toBeNull();
	});
});
