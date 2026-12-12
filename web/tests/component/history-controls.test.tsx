// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MonthPicker } from "@/components/list/month-picker";
import { Pagination } from "@/components/list/pagination";

describe("MonthPicker", () => {
	const montar = () => render(<MonthPicker basePath="/expenses" month="2026-12" currentMonth="2026-12" />);

	it("es un formulario GET que envía month, así funciona sin JavaScript", () => {
		montar();
		const form = screen.getByRole("button", { name: "Ver" }).closest("form")!;
		expect(form.getAttribute("method")?.toLowerCase()).toBe("get");
		expect(form.getAttribute("action")).toBe("/expenses");
		const select = within(form).getByLabelText(/Mes/) as HTMLSelectElement;
		expect(select.name).toBe("month");
		expect(select.value).toBe("2026-12");
		expect(within(select).getAllByRole("option")).toHaveLength(49);
	});

	it("no usa input type=month y no envía page, así cambiar de mes vuelve a la primera página", () => {
		const { container } = montar();
		expect(container.querySelector('input[type="month"]')).toBeNull();
		expect(container.querySelector('[name="page"]')).toBeNull();
	});

	it("tiene enlaces al mes anterior y al siguiente, sin page", () => {
		montar();
		const anterior = screen.getByRole("link", { name: /Mes anterior/ });
		const siguiente = screen.getByRole("link", { name: /Mes siguiente/ });
		expect(anterior.getAttribute("href")).toBe("/expenses?month=2026-11");
		expect(siguiente.getAttribute("href")).toBe("/expenses?month=2027-01");
		expect(anterior.getAttribute("href")).not.toContain("page");
	});

	it("indica el mes que se muestra", () => {
		montar();
		expect(screen.getByText(/diciembre de 2026/i, { selector: "p, h2, strong, span" })).toBeTruthy();
	});

	it("el mes de la URL fuera del rango aparece en la lista", () => {
		render(<MonthPicker basePath="/incomes" month="2019-03" currentMonth="2026-12" />);
		const select = screen.getByLabelText(/Mes/) as HTMLSelectElement;
		expect(select.value).toBe("2019-03");
		expect(within(select).getAllByRole("option")).toHaveLength(50);
	});
});

describe("Pagination", () => {
	const montar = (props: Partial<Parameters<typeof Pagination>[0]> = {}) =>
		render(<Pagination basePath="/expenses" month="2026-12" page={0} totalPages={3} totalElements={45} {...props} />);

	it("muestra «Página X de Y» y el total de registros", () => {
		montar({ page: 1 });
		expect(screen.getByText("Página 2 de 3")).toBeTruthy();
		expect(screen.getByText(/45 registros/)).toBeTruthy();
	});

	it("en la primera página deshabilita Anterior; el resto de enlaces conserva el mes", () => {
		montar({ page: 0 });
		expect(screen.queryByRole("link", { name: /Anterior/ })).toBeNull();
		expect(screen.getByText("Anterior").closest("[aria-disabled]")?.getAttribute("aria-disabled")).toBe("true");
		expect(screen.getByRole("link", { name: /Siguiente/ }).getAttribute("href")).toBe("/expenses?month=2026-12&page=2");
	});

	it("en la última página deshabilita Siguiente; Anterior vuelve con el mes (páginas desde 1 en la URL)", () => {
		montar({ page: 2 });
		expect(screen.queryByRole("link", { name: /Siguiente/ })).toBeNull();
		expect(screen.getByText("Siguiente").closest("[aria-disabled]")?.getAttribute("aria-disabled")).toBe("true");
		expect(screen.getByRole("link", { name: /Anterior/ }).getAttribute("href")).toBe("/expenses?month=2026-12&page=2");
	});

	it("volver a la primera página no deja page en la dirección", () => {
		montar({ page: 1 });
		expect(screen.getByRole("link", { name: /Anterior/ }).getAttribute("href")).toBe("/expenses?month=2026-12");
	});

	it("un formulario GET lleva a cualquier página escribiendo su número, sin JavaScript (SC-008)", () => {
		const { container } = montar({ page: 1, totalPages: 15, totalElements: 300 });
		const entrada = screen.getByLabelText("Ir a la página") as HTMLInputElement;
		expect(entrada.type).toBe("number");
		expect(entrada.name).toBe("page");
		expect(entrada.min).toBe("1");
		expect(entrada.max).toBe("15");
		expect(entrada.value).toBe("2");
		const form = entrada.closest("form")!;
		expect(form.getAttribute("method")?.toLowerCase()).toBe("get");
		expect(form.getAttribute("action")).toBe("/expenses");
		expect((container.querySelector('input[name="month"]') as HTMLInputElement).value).toBe("2026-12");
		expect(screen.getByRole("button", { name: "Ir" })).toBeTruthy();
	});

	it("una sola página no muestra los controles ni el formulario, pero sí el total", () => {
		montar({ totalPages: 1, totalElements: 3 });
		expect(screen.queryByRole("link", { name: /Siguiente|Anterior/ })).toBeNull();
		expect(screen.queryByLabelText("Ir a la página")).toBeNull();
		expect(screen.getByText(/3 registros/)).toBeTruthy();
	});

	it("1 registro va en singular", () => {
		montar({ totalPages: 1, totalElements: 1 });
		expect(screen.getByText(/1 registro\b/)).toBeTruthy();
	});

	it("una página fuera de rango avisa y lleva a la primera; no es «mes sin movimientos»", () => {
		montar({ page: 999 });
		expect(screen.getByText("No hay registros en esta página.")).toBeTruthy();
		expect(screen.getByRole("link", { name: /primera página/i }).getAttribute("href")).toBe("/expenses?month=2026-12");
	});

	it("un mes sin movimientos no pinta nada: lo muestra la lista como estado vacío", () => {
		const { container } = montar({ totalPages: 0, totalElements: 0 });
		expect(container.textContent).toBe("");
	});
});
