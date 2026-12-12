// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BudgetRow } from "@/components/budget/budget-row";

const MES = "2026-12";
const estado = (parcial: Record<string, unknown>) => ({
	categoryId: 1,
	month: MES,
	spent: 0,
	limit: null,
	usedPercentage: null,
	exceeded: false,
	alert: null,
	...parcial,
});
const fila = (result: Parameters<typeof BudgetRow>[0]["result"], nombre = "Comida") =>
	render(<BudgetRow categoryName={nombre} categoryIcon="utensils" month={MES} result={result} />);

describe("BudgetRow", () => {
	it("con límite sin superar: gastado, límite y porcentaje, sin alerta", () => {
		fila({ ok: true, budget: estado({ spent: 90000, limit: 100000, usedPercentage: 90 }) as never });
		expect(screen.getByRole("heading", { name: "Comida" })).toBeTruthy();
		const detalle = screen.getByTestId("budget-consumption").textContent ?? "";
		expect(detalle).toMatch(/90\.000,00/);
		expect(detalle).toMatch(/100\.000,00/);
		expect(detalle).toMatch(/90 %/);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("superada: el porcentaje puede pasar de 100 y la alerta lleva el texto exacto de la API", () => {
		fila({
			ok: true,
			budget: estado({ spent: 150000, limit: 100000, usedPercentage: 150, exceeded: true, alert: "Superaste el presupuesto de esta categoría en este mes." }) as never,
		});
		expect(screen.getByTestId("budget-consumption").textContent).toMatch(/150 %/);
		expect(screen.getByRole("alert").textContent).toContain("Superaste el presupuesto de esta categoría en este mes.");
	});

	it("sin límite: solo lo gastado, sin límite, porcentaje ni alerta", () => {
		fila({ ok: true, budget: estado({ spent: 20000 }) as never });
		const detalle = screen.getByTestId("budget-consumption").textContent ?? "";
		expect(detalle).toMatch(/20\.000,00/);
		expect(detalle).not.toMatch(/Límite|%/);
		expect(screen.queryByRole("alert")).toBeNull();
		expect(screen.queryByRole("progressbar")).toBeNull();
	});

	it("la web no calcula nada: muestra el porcentaje y la alerta tal como llegan", () => {
		// Datos «incoherentes» a propósito: gastó más que el límite pero la API no marca alerta.
		fila({ ok: true, budget: estado({ spent: 500, limit: 100, usedPercentage: 12.5, exceeded: false, alert: null }) as never });
		expect(screen.getByTestId("budget-consumption").textContent).toMatch(/12,5 %/);
		expect(screen.queryByRole("alert")).toBeNull();
	});

	it("una fila con error ofrece «Reintentar» que conserva el mes y no afecta a las demás", () => {
		render(
			<>
				<BudgetRow categoryName="Comida" categoryIcon="utensils" month={MES} result={{ ok: false, message: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo." }} />
				<BudgetRow categoryName="Transporte" categoryIcon="bus" month={MES} result={{ ok: true, budget: estado({ spent: 5000 }) as never }} />
			</>,
		);
		const filas = screen.getAllByRole("article");
		expect(filas).toHaveLength(2);
		expect(within(filas[0]).getByText(/No pudimos comunicarnos con el servidor/)).toBeTruthy();
		expect(within(filas[0]).getByRole("link", { name: "Reintentar" }).getAttribute("href")).toBe(`/budget?month=${MES}`);
		expect(within(filas[0]).queryByTestId("budget-consumption")).toBeNull();
		expect(within(filas[1]).getByTestId("budget-consumption").textContent).toMatch(/5\.000,00/);
	});
});
