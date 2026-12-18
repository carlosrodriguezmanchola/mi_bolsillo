// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MovementRow } from "@/components/home/movement-row";
import type { Movement } from "@/lib/timeline/build-timeline";

const movimiento = (parcial: Partial<Movement>): Movement => ({
	kind: "expense",
	id: 7,
	description: "Mercado",
	categoryId: 3,
	categoryName: "Comida",
	amount: 45000.5,
	transactionDate: "2026-12-05T19:45:00",
	createdAt: null,
	day: "2026-12-05",
	time: "7:45 p. m.",
	href: "/expenses/7",
	...parcial,
});

const dibujar = (m: Movement) => render(<ul><MovementRow movement={m} icons={{ 3: "utensils" }} /></ul>);

describe("MovementRow (spec 006)", () => {
	it("un gasto normal no se pinta con alerta ni con positivo: insignia neutra y texto normal", () => {
		dibujar(movimiento({ kind: "expense" }));
		const insignia = screen.getByText("Gasto");
		expect(insignia.className).toContain("border-border");
		expect(insignia.className).toContain("text-text");
		expect(insignia.className).not.toMatch(/alert|positive/);
		expect(screen.getByText("45.000,50").className).not.toMatch(/alert|positive/);
	});

	it("un ingreso se distingue como positivo y lo dice con texto", () => {
		dibujar(movimiento({ kind: "income", href: "/incomes/7" }));
		const insignia = screen.getByText("Ingreso");
		expect(insignia.className).toContain("bg-positive-surface");
		expect(insignia.className).toContain("text-positive-strong");
		expect(screen.getByText("45.000,50").className).not.toMatch(/alert|positive/);
	});

	it("toda la fila es un enlace al detalle y es una tarjeta de superficie", () => {
		dibujar(movimiento({}));
		const enlace = screen.getByRole("link");
		expect(enlace.getAttribute("href")).toBe("/expenses/7");
		expect(enlace.className).toContain("bg-surface");
		expect(enlace.className).toContain("hover:bg-primary-surface");
	});
});
