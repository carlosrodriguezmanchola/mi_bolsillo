// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createCategoryAction = vi.fn();
const updateCategoryAction = vi.fn();
const createSubcategoryAction = vi.fn();
const updateSubcategoryAction = vi.fn();
vi.mock("@/actions/categories", () => ({
	createCategoryAction: (...a: unknown[]) => createCategoryAction(...a),
	updateCategoryAction: (...a: unknown[]) => updateCategoryAction(...a),
}));
vi.mock("@/actions/subcategories", () => ({
	createSubcategoryAction: (...a: unknown[]) => createSubcategoryAction(...a),
	updateSubcategoryAction: (...a: unknown[]) => updateSubcategoryAction(...a),
}));
// next/dynamic carga el selector de forma diferida; en la prueba se usa directamente.
vi.mock("next/dynamic", async () => {
	const { IconPicker } = await import("@/components/forms/icon-picker");
	return { default: () => IconPicker };
});

import { CategoryForm } from "@/components/forms/category-form";
import { IconPicker } from "@/components/forms/icon-picker";
import { SubcategoryForm } from "@/components/forms/subcategory-form";

beforeEach(() => {
	for (const fn of [createCategoryAction, updateCategoryAction, createSubcategoryAction, updateSubcategoryAction]) fn.mockReset();
});

const enviar = (nombre: string) => fireEvent.submit(screen.getByRole("button", { name: nombre }).closest("form")!);

describe("CategoryForm (crear)", () => {
	it("con el tipo gasto ofrece el límite; con ingreso no", () => {
		render(<CategoryForm mode="create" />);
		expect(screen.getByLabelText(/Límite de presupuesto/)).toBeTruthy();
		fireEvent.click(screen.getByRole("radio", { name: "Ingreso" }));
		expect(screen.queryByLabelText(/Límite de presupuesto/)).toBeNull();
		fireEvent.click(screen.getByRole("radio", { name: "Gasto" }));
		expect(screen.getByLabelText(/Límite de presupuesto/)).toBeTruthy();
	});

	it("el logo es obligatorio: sin elegirlo muestra el error en español y no llama a la acción", async () => {
		render(<CategoryForm mode="create" />);
		fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: "Comida" } });
		enviar("Guardar");
		expect(await screen.findByText("Elige un logo.")).toBeTruthy();
		expect(createCategoryAction).not.toHaveBeenCalled();
		expect(screen.queryByRole("radio", { name: "Sin logo" })).toBeNull();
	});

	it("vacío muestra el error del nombre junto al campo", async () => {
		render(<CategoryForm mode="create" />);
		enviar("Guardar");
		expect(await screen.findByText("El nombre es obligatorio.")).toBeTruthy();
	});
});

describe("CategoryForm (editar)", () => {
	const initial = { name: "Comida", type: "EXPENSE" as const, icon: "utensils", budgetLimit: 250000 };

	it("muestra el tipo pero no es editable", () => {
		render(<CategoryForm mode="edit" categoryId={1} initial={initial} />);
		expect(screen.getByText("Gasto")).toBeTruthy();
		expect(screen.queryByRole("radio", { name: "Ingreso" })).toBeNull();
		expect((screen.getByLabelText(/Nombre/) as HTMLInputElement).value).toBe("Comida");
		expect((screen.getByLabelText(/Límite de presupuesto/) as HTMLInputElement).value).toBe("250000");
	});

	it("una categoría de ingreso no muestra el límite", () => {
		render(<CategoryForm mode="edit" categoryId={2} initial={{ ...initial, type: "INCOME", budgetLimit: null }} />);
		expect(screen.queryByLabelText(/Límite de presupuesto/)).toBeNull();
	});
});

describe("SubcategoryForm", () => {
	it("ofrece la opción Sin logo y permite guardar sin ícono", async () => {
		createSubcategoryAction.mockResolvedValue({ status: "idle", values: { name: "", icon: "" }, fieldErrors: {}, formError: null, result: null, budget: null });
		render(<SubcategoryForm mode="create" categoryId={1} />);
		expect(screen.getByRole("radio", { name: "Sin logo" })).toBeTruthy();
		fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: "Almuerzos" } });
		enviar("Guardar");
		await waitFor(() => expect(createSubcategoryAction).toHaveBeenCalled());
	});
});

describe("IconPicker", () => {
	it("es un radiogroup navegable con flechas del teclado", () => {
		render(<IconPicker name="icon" label="Logo" defaultValue="" />);
		expect(screen.getByRole("radiogroup", { name: "Logo" })).toBeTruthy();
		const primero = screen.getAllByRole("radio")[0];
		fireEvent.keyDown(primero, { key: "ArrowRight" });
		const [, segundo] = screen.getAllByRole("radio");
		expect(segundo.getAttribute("aria-checked")).toBe("true");
		expect(document.activeElement).toBe(segundo);
		fireEvent.keyDown(segundo, { key: "ArrowLeft" });
		expect(primero.getAttribute("aria-checked")).toBe("true");
	});

	it("solo un radio entra en el orden de tabulación", () => {
		render(<IconPicker name="icon" label="Logo" defaultValue="utensils" />);
		const tabulables = screen.getAllByRole("radio").filter((radio) => radio.getAttribute("tabindex") === "0");
		expect(tabulables).toHaveLength(1);
		expect(tabulables[0].getAttribute("aria-checked")).toBe("true");
	});

	it("filtra por nombre", () => {
		render(<IconPicker name="icon" label="Logo" defaultValue="" />);
		const antes = screen.getAllByRole("radio").length;
		fireEvent.change(screen.getByLabelText("Buscar logo"), { target: { value: "comida" } });
		const despues = screen.getAllByRole("radio");
		expect(despues.length).toBeGreaterThan(0);
		expect(despues.length).toBeLessThan(antes);
		expect(screen.getByRole("radio", { name: "Comida" })).toBeTruthy();
	});

	it("guarda el id elegido en un campo oculto y Sin logo lo deja vacío", () => {
		const { container } = render(<IconPicker name="icon" label="Logo" defaultValue="" optional />);
		fireEvent.click(screen.getByRole("radio", { name: "Comida" }));
		expect((container.querySelector('input[name="icon"]') as HTMLInputElement).value).toBe("utensils");
		fireEvent.click(screen.getByRole("radio", { name: "Sin logo" }));
		expect((container.querySelector('input[name="icon"]') as HTMLInputElement).value).toBe("");
	});
});
