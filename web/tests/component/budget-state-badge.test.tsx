// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BudgetStateBadge } from "@/components/budget/budget-state-badge";

describe("BudgetStateBadge", () => {
	it("superado: relleno de alerta, texto en negrita, ícono y sin rol (el aviso ya se anuncia)", () => {
		const { container } = render(<BudgetStateBadge state="exceeded" />);
		const insignia = screen.getByText("Superado").closest("span") as HTMLElement;
		expect(insignia.className).toContain("bg-alert-strong");
		expect(insignia.className).toContain("text-on-primary");
		expect(insignia.className).toContain("font-bold");
		expect(insignia.getAttribute("role")).toBeNull();
		expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull();
	});

	it("por superarse: contorno de alerta, peso normal, ícono y rol de estado", () => {
		const { container } = render(<BudgetStateBadge state="near" />);
		const insignia = screen.getByText("Por superarse").closest("span") as HTMLElement;
		expect(insignia.className).toContain("border-2");
		expect(insignia.className).toContain("border-alert-strong");
		expect(insignia.className).toContain("text-alert-strong");
		expect(insignia.className).not.toContain("font-bold");
		expect(insignia.className).not.toContain("bg-alert-strong");
		expect(insignia.getAttribute("role")).toBe("status");
		expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull();
	});

	it("dentro del límite: contorno positivo, ícono y rol de estado", () => {
		const { container } = render(<BudgetStateBadge state="within" />);
		const insignia = screen.getByText("Dentro del límite").closest("span") as HTMLElement;
		expect(insignia.className).toContain("border-positive-strong");
		expect(insignia.className).toContain("text-positive-strong");
		expect(insignia.getAttribute("role")).toBe("status");
		expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull();
	});

	it("sin límite: no dibuja nada", () => {
		const { container } = render(<BudgetStateBadge state="none" />);
		expect(container.innerHTML).toBe("");
	});

	it("el color de alerta es el mismo en «por superarse» y «superado», pero el énfasis y el texto cambian", () => {
		const a = render(<BudgetStateBadge state="near" />).container.firstElementChild as HTMLElement;
		const b = render(<BudgetStateBadge state="exceeded" />).container.firstElementChild as HTMLElement;
		expect(a.className).toContain("alert-strong");
		expect(b.className).toContain("alert-strong");
		expect(a.textContent).not.toBe(b.textContent);
		expect(a.className).not.toBe(b.className);
	});
});
