// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createIncomeAction = vi.fn();
const createExpenseAction = vi.fn();
const updateIncomeAction = vi.fn();
const updateExpenseAction = vi.fn();
vi.mock("@/actions/incomes", () => ({
	createIncomeAction: (...a: unknown[]) => createIncomeAction(...a),
	updateIncomeAction: (...a: unknown[]) => updateIncomeAction(...a),
}));
vi.mock("@/actions/expenses", () => ({
	createExpenseAction: (...a: unknown[]) => createExpenseAction(...a),
	updateExpenseAction: (...a: unknown[]) => updateExpenseAction(...a),
}));

import { TransactionForm } from "@/components/forms/transaction-form";

const categorias = [
	{ id: 4, name: "Alimentación" },
	{ id: 7, name: "Transporte" },
];
const FECHA = "2026-12-02T14:30";

const fetchMock = vi.fn();
beforeEach(() => {
	createIncomeAction.mockReset();
	createExpenseAction.mockReset();
	updateIncomeAction.mockReset();
	updateExpenseAction.mockReset();
	fetchMock.mockReset();
	fetchMock.mockImplementation(async (url: string) => {
		const id = Number(/categories\/(\d+)\//.exec(url)?.[1]);
		const data = id === 4 ? [{ id: 1, name: "Almuerzos" }, { id: 2, name: "Cenas" }] : [{ id: 3, name: "Bus" }];
		return new Response(JSON.stringify(data), { status: 200 });
	});
	vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const gasto = () => render(<TransactionForm kind="expense" categories={categorias} defaultDateTime={FECHA} />);
const enviar = (nombre: string) => fireEvent.submit(screen.getByRole("button", { name: nombre }).closest("form")!);
const elegirCategoria = (nombre: string) =>
	fireEvent.change(screen.getByLabelText(/^Categoría/), {
		target: { value: String(categorias.find((c) => c.name === nombre)!.id) },
	});

function estadoExitoso(overrides: Record<string, unknown> = {}) {
	return {
		status: "success",
		values: { categoryId: "4", subcategoryId: "", description: "Almuerzo", amount: "20", method: "Efectivo", transactionDate: FECHA },
		fieldErrors: {},
		formError: null,
		result: {
			id: 1,
			category: { id: 4, name: "Alimentación" },
			subcategory: null,
			description: "Almuerzo",
			amount: 20,
			paymentMethod: "Efectivo",
			transactionDate: "2026-12-02T14:30:00",
		},
		budget: null,
		...overrides,
	};
}

describe("TransactionForm: campos y categorías", () => {
	it("gasto: títulos y botón de los casos de uso, y solo las categorías recibidas", () => {
		gasto();
		expect(screen.getByRole("heading", { name: "Registrar gastos" })).toBeTruthy();
		expect(screen.getByRole("button", { name: "Agregar gasto" })).toBeTruthy();
		const opciones = within(screen.getByLabelText(/^Categoría/)).getAllByRole("option").map((o) => o.textContent);
		expect(opciones).toEqual(["Elige una categoría", "Alimentación", "Transporte"]);
		expect(screen.getByLabelText(/Método de pago/)).toBeTruthy();
	});

	it("ingreso: título, botón y método de recepción", () => {
		render(<TransactionForm kind="income" categories={categorias} defaultDateTime={FECHA} />);
		expect(screen.getByRole("heading", { name: "Registrar ingresos" })).toBeTruthy();
		expect(screen.getByRole("button", { name: "Agregar ingreso" })).toBeTruthy();
		expect(screen.getByLabelText(/Método de recepción/)).toBeTruthy();
	});

	it("la fecha y hora vienen rellenas con la prop recibida", () => {
		gasto();
		expect((screen.getByLabelText(/Fecha y hora/) as HTMLInputElement).value).toBe(FECHA);
	});

	it("el valor se escribe como texto decimal y el método sugiere Efectivo y Transferencia sin restringir", () => {
		const { container } = gasto();
		expect(screen.getByLabelText(/^Valor/).getAttribute("inputmode")).toBe("decimal");
		const sugerencias = [...container.querySelectorAll("datalist option")].map((o) => o.getAttribute("value"));
		expect(sugerencias).toEqual(["Efectivo", "Transferencia"]);
		fireEvent.change(screen.getByLabelText(/Método de pago/), { target: { value: "Nequi" } });
		expect((screen.getByLabelText(/Método de pago/) as HTMLInputElement).value).toBe("Nequi");
	});
});

describe("TransactionForm: subcategorías", () => {
	it("al elegir una categoría pide sus subcategorías desde el manejador onChange", async () => {
		gasto();
		elegirCategoria("Alimentación");
		// Se llama de inmediato, sin esperar a un efecto.
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock.mock.calls[0][0]).toBe("/api/categories/4/subcategories");
		expect(await screen.findByRole("option", { name: "Almuerzos" })).toBeTruthy();
		expect(screen.getByRole("option", { name: "Cenas" })).toBeTruthy();
		expect(screen.getByRole("option", { name: "Sin subcategoría" })).toBeTruthy();
	});

	it("guarda lo cargado por categoría: volver a una categoría ya vista no repite la consulta", async () => {
		gasto();
		elegirCategoria("Alimentación");
		await screen.findByRole("option", { name: "Almuerzos" });
		elegirCategoria("Transporte");
		await screen.findByRole("option", { name: "Bus" });
		elegirCategoria("Alimentación");
		expect(await screen.findByRole("option", { name: "Almuerzos" })).toBeTruthy();
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("al cambiar de categoría con una subcategoría elegida la vacía y avisa", async () => {
		gasto();
		elegirCategoria("Alimentación");
		await screen.findByRole("option", { name: "Almuerzos" });
		fireEvent.change(screen.getByLabelText(/^Subcategoría/), { target: { value: "1" } });
		expect((screen.getByLabelText(/^Subcategoría/) as HTMLSelectElement).value).toBe("1");

		elegirCategoria("Transporte");
		expect(await screen.findByText("La subcategoría se quitó porque pertenece a otra categoría.")).toBeTruthy();
		await screen.findByRole("option", { name: "Bus" });
		expect((screen.getByLabelText(/^Subcategoría/) as HTMLSelectElement).value).toBe("");
	});

	it("si no se había elegido subcategoría, cambiar de categoría no muestra el aviso", async () => {
		gasto();
		elegirCategoria("Alimentación");
		await screen.findByRole("option", { name: "Almuerzos" });
		elegirCategoria("Transporte");
		await screen.findByRole("option", { name: "Bus" });
		expect(screen.queryByText(/se quitó/)).toBeNull();
	});

	it("si falla la carga muestra un mensaje en español y deja registrar sin subcategoría", async () => {
		fetchMock.mockResolvedValue(new Response(JSON.stringify({ detail: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo." }), { status: 503 }));
		gasto();
		elegirCategoria("Alimentación");
		expect(await screen.findByText(/No pudimos comunicarnos con el servidor/)).toBeTruthy();
		expect((screen.getByRole("button", { name: "Agregar gasto" }) as HTMLButtonElement).disabled).toBe(false);
	});
});

describe("TransactionForm: validación y errores", () => {
	it("vacío muestra los errores en español junto a cada campo y no llama a la acción", async () => {
		gasto();
		fireEvent.change(screen.getByLabelText(/Fecha y hora/), { target: { value: "" } });
		enviar("Agregar gasto");
		expect(await screen.findByText("Elige una categoría.")).toBeTruthy();
		expect(screen.getByText("La descripción es obligatoria.")).toBeTruthy();
		expect(screen.getByText("El valor es obligatorio.")).toBeTruthy();
		expect(screen.getByText("El método de pago es obligatorio.")).toBeTruthy();
		expect(screen.getByText("La fecha y hora son obligatorias.")).toBeTruthy();
		expect(createExpenseAction).not.toHaveBeenCalled();
		expect(screen.getByLabelText(/^Valor/).getAttribute("aria-invalid")).toBe("true");
	});

	it.each([
		["0", "El valor debe ser mayor que cero."],
		["-5", "El valor debe ser mayor que cero."],
		["1,234", "El valor puede tener como máximo 2 decimales."],
		["12.345", "El valor puede tener como máximo 2 decimales."],
	])("el valor %s muestra «%s»", async (valor, mensaje) => {
		gasto();
		elegirCategoria("Alimentación");
		fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: "Almuerzo" } });
		fireEvent.change(screen.getByLabelText(/^Valor/), { target: { value: valor } });
		fireEvent.change(screen.getByLabelText(/Método de pago/), { target: { value: "Efectivo" } });
		enviar("Agregar gasto");
		expect(await screen.findByText(mensaje)).toBeTruthy();
		expect(createExpenseAction).not.toHaveBeenCalled();
	});

	it("un error de reglas de la API se muestra tal cual y conserva lo escrito", async () => {
		createExpenseAction.mockResolvedValue({
			status: "error",
			values: { categoryId: "4", subcategoryId: "", description: "Almuerzo", amount: "20", method: "Efectivo", transactionDate: FECHA },
			fieldErrors: {},
			formError: "La categoría ya no existe.",
			result: null,
			budget: null,
		});
		gasto();
		elegirCategoria("Alimentación");
		fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: "Almuerzo" } });
		fireEvent.change(screen.getByLabelText(/^Valor/), { target: { value: "20" } });
		fireEvent.change(screen.getByLabelText(/Método de pago/), { target: { value: "Efectivo" } });
		enviar("Agregar gasto");
		expect(await screen.findByText("La categoría ya no existe.")).toBeTruthy();
		expect((screen.getByLabelText(/Descripción/) as HTMLInputElement).value).toBe("Almuerzo");
		expect((screen.getByLabelText(/^Valor/) as HTMLInputElement).value).toBe("20");
		expect((screen.getByLabelText(/Método de pago/) as HTMLInputElement).value).toBe("Efectivo");
	});
});

describe("TransactionForm: confirmación y presupuesto", () => {
	async function guardarGasto(estado: unknown) {
		createExpenseAction.mockResolvedValue(estado);
		gasto();
		elegirCategoria("Alimentación");
		fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: "Almuerzo" } });
		fireEvent.change(screen.getByLabelText(/^Valor/), { target: { value: "20" } });
		fireEvent.change(screen.getByLabelText(/Método de pago/), { target: { value: "Efectivo" } });
		enviar("Agregar gasto");
		await screen.findByText("Gasto registrado");
	}

	it("con alerta muestra el texto exacto de la API, lo gastado, el límite y el porcentaje, y no es un error", async () => {
		await guardarGasto(
			estadoExitoso({
				budget: { categoryId: 4, month: "2026-12", spent: 110000, limit: 100000, usedPercentage: 110, exceeded: true, alert: "Superaste el límite de la categoría Alimentación." },
			}),
		);
		const alerta = screen.getByRole("alert");
		expect(alerta.textContent).toContain("Superaste el límite de la categoría Alimentación.");
		const detalle = screen.getByTestId("budget-consumption").textContent ?? "";
		expect(detalle).toMatch(/110\.000/);
		expect(detalle).toMatch(/100\.000/);
		expect(detalle).toMatch(/110 %/);
		expect(screen.getByText("Superado")).toBeTruthy();
		// El gasto se guardó: ningún mensaje de error de formulario.
		expect(screen.queryByText(/no se pudo|error/i)).toBeNull();
		expect(screen.getByRole("link", { name: /diciembre de 2026/ }).getAttribute("href")).toBe("/expenses?month=2026-12");
	});

	it("sin alerta muestra solo el porcentaje usado", async () => {
		await guardarGasto(
			estadoExitoso({
				budget: { categoryId: 4, month: "2026-12", spent: 90000, limit: 100000, usedPercentage: 90, exceeded: false, alert: null },
			}),
		);
		expect(screen.getByTestId("budget-consumption").textContent).toMatch(/90 %/);
		expect(screen.getByText("Por superarse")).toBeTruthy();
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("un gasto que deja la categoría en 85 % muestra «Por superarse» como estado, no como error", async () => {
		await guardarGasto(
			estadoExitoso({
				budget: { categoryId: 4, month: "2026-12", spent: 85000, limit: 100000, usedPercentage: 85, exceeded: false, alert: null },
			}),
		);
		const insignia = screen.getByText("Por superarse").closest("span") as HTMLElement;
		expect(insignia.getAttribute("role")).toBe("status");
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("categoría sin límite: solo lo gastado", async () => {
		await guardarGasto(
			estadoExitoso({
				budget: { categoryId: 4, month: "2026-12", spent: 20000, limit: null, usedPercentage: null, exceeded: false, alert: null },
			}),
		);
		const detalle = screen.getByTestId("budget-consumption").textContent ?? "";
		expect(detalle).toMatch(/20\.000/);
		expect(detalle).not.toMatch(/%/);
	});

	it("«Registrar otro» vuelve al formulario vacío", async () => {
		await guardarGasto(estadoExitoso());
		fireEvent.click(screen.getByRole("button", { name: "Registrar otro" }));
		await waitFor(() => expect(screen.getByRole("button", { name: "Agregar gasto" })).toBeTruthy());
		expect((screen.getByLabelText(/Descripción/) as HTMLInputElement).value).toBe("");
	});

	it("un ingreso guardado muestra la confirmación sin presupuesto", async () => {
		createIncomeAction.mockResolvedValue(
			estadoExitoso({
				result: { id: 2, category: { id: 4, name: "Salario" }, subcategory: null, description: "Quincena", amount: 1000000, receiptMethod: "Transferencia", transactionDate: "2027-01-15T09:00:00" },
			}),
		);
		render(<TransactionForm kind="income" categories={categorias} defaultDateTime={FECHA} />);
		elegirCategoria("Alimentación");
		fireEvent.change(screen.getByLabelText(/Descripción/), { target: { value: "Quincena" } });
		fireEvent.change(screen.getByLabelText(/^Valor/), { target: { value: "1000000" } });
		fireEvent.change(screen.getByLabelText(/Método de recepción/), { target: { value: "Transferencia" } });
		enviar("Agregar ingreso");
		expect(await screen.findByText("Ingreso registrado")).toBeTruthy();
		expect(screen.queryByTestId("budget-consumption")).toBeNull();
		expect(screen.getByRole("link", { name: /enero de 2027/ }).getAttribute("href")).toBe("/incomes?month=2027-01");
	});
});

describe("TransactionForm: modo edición", () => {
	const initial = {
		categoryId: "4",
		subcategoryId: "1",
		description: "Almuerzo",
		amount: "45000.5",
		method: "Efectivo",
		transactionDate: "2026-12-02T14:30:45",
	};
	const subcategorias = [{ id: 1, name: "Almuerzos" }, { id: 2, name: "Cenas" }];
	const editar = () =>
		render(
			<TransactionForm
				mode="edit"
				kind="expense"
				transactionId={77}
				categories={categorias}
				initial={initial}
				initialSubcategories={subcategorias}
			/>,
		);

	it("abre con todos los valores del movimiento, sin pedir nada al servidor", () => {
		editar();
		expect(screen.getByRole("heading", { name: "Modificar gasto" })).toBeTruthy();
		expect((screen.getByLabelText(/^Categoría/) as HTMLSelectElement).value).toBe("4");
		expect((screen.getByLabelText(/^Subcategoría/) as HTMLSelectElement).value).toBe("1");
		expect((screen.getByLabelText(/Descripción/) as HTMLInputElement).value).toBe("Almuerzo");
		expect((screen.getByLabelText(/^Valor/) as HTMLInputElement).value).toBe("45000.5");
		expect((screen.getByLabelText(/Método de pago/) as HTMLInputElement).value).toBe("Efectivo");
		// La fecha conserva sus segundos: guardar sin tocarla no la altera.
		expect((screen.getByLabelText(/Fecha y hora/) as HTMLInputElement).value).toBe("2026-12-02T14:30:45");
		expect(fetchMock).not.toHaveBeenCalled();
		expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeTruthy();
		expect(screen.queryByRole("button", { name: /Agregar gasto/ })).toBeNull();
	});

	it("quitar la subcategoría deja el campo vacío; cambiar de categoría la vacía y avisa", async () => {
		editar();
		fireEvent.change(screen.getByLabelText(/^Subcategoría/), { target: { value: "" } });
		expect((screen.getByLabelText(/^Subcategoría/) as HTMLSelectElement).value).toBe("");

		fireEvent.change(screen.getByLabelText(/^Subcategoría/), { target: { value: "2" } });
		elegirCategoria("Transporte");
		expect(await screen.findByText("La subcategoría se quitó porque pertenece a otra categoría.")).toBeTruthy();
		await screen.findByRole("option", { name: "Bus" });
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it("al guardar confirma «Cambios guardados» con la alerta de la API, sin «Registrar otro», y deja el formulario", async () => {
		updateExpenseAction.mockResolvedValue(
			estadoExitoso({
				values: initial,
				budget: { categoryId: 4, month: "2026-12", spent: 150000, limit: 100000, usedPercentage: 150, exceeded: true, alert: "Superaste el presupuesto de esta categoría en este mes." },
			}),
		);
		editar();
		enviar("Guardar cambios");
		expect(await screen.findByText("Cambios guardados")).toBeTruthy();
		expect(screen.getByRole("alert").textContent).toContain("Superaste el presupuesto de esta categoría en este mes.");
		expect(screen.queryByRole("button", { name: "Registrar otro" })).toBeNull();
		expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeTruthy();
		expect(updateExpenseAction).toHaveBeenCalledTimes(1);
		// El identificador va enlazado a la acción, no en un campo del formulario.
		expect(updateExpenseAction.mock.calls[0][0]).toBe(77);
		expect(screen.getByRole("link", { name: /Ver el historial de diciembre de 2026/ }).getAttribute("href")).toBe("/expenses?month=2026-12");
	});

	it("un ingreso se modifica con la acción de ingresos", async () => {
		updateIncomeAction.mockResolvedValue(estadoExitoso({ values: initial }));
		render(
			<TransactionForm
				mode="edit"
				kind="income"
				transactionId={5}
				categories={categorias}
				initial={initial}
				initialSubcategories={subcategorias}
			/>,
		);
		expect(screen.getByRole("heading", { name: "Modificar ingreso" })).toBeTruthy();
		enviar("Guardar cambios");
		expect(await screen.findByText("Cambios guardados")).toBeTruthy();
		expect(updateIncomeAction.mock.calls[0][0]).toBe(5);
		expect(updateExpenseAction).not.toHaveBeenCalled();
	});
});
