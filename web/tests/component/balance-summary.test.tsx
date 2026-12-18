// @vitest-environment jsdom
import { StrictMode, Activity } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BalanceSummary } from "@/components/home/balance-summary";

const base = {
	month: "2026-12",
	incomeTotal: 3000000,
	expenseTotal: 1250500,
	monthBalance: 1749500,
	accumulatedBalance: 8200000.5,
};

afterEach(() => {
	vi.restoreAllMocks();
});

const dibujar = (props: Partial<typeof base> = {}) => render(<BalanceSummary {...base} {...props} />);
const boton = (nombre: string) => screen.getByRole("button", { name: nombre });

describe("BalanceSummary", () => {
	it("por defecto muestra los totales del mes y el saldo del mes", () => {
		dibujar();
		const resumen = screen.getByRole("region", { name: "Resumen del mes" });
		expect(within(resumen).getByText("Ingresos")).toBeTruthy();
		expect(within(resumen).getByText("3.000.000,00")).toBeTruthy();
		expect(within(resumen).getByText("Gastos")).toBeTruthy();
		expect(within(resumen).getByText("1.250.500,00")).toBeTruthy();
		expect(within(resumen).getByText("Saldo del mes", { selector: "dt" })).toBeTruthy();
		expect(within(resumen).getByText("1.749.500,00")).toBeTruthy();
		expect(within(resumen).queryByText("8.200.000,50")).toBeNull();
	});

	it("colores (spec 006): ingresos en positivo; gastos y saldos en color de texto normal, también si el saldo es negativo", () => {
		dibujar({ monthBalance: -250000, accumulatedBalance: -10 });
		const resumen = screen.getByRole("region", { name: "Resumen del mes" });
		expect(within(resumen).getByText("3.000.000,00").className).toContain("text-positive-strong");
		for (const texto of ["1.250.500,00", "-250.000,00"]) {
			const valor = within(resumen).getByText(texto);
			expect(valor.className).not.toMatch(/text-alert|text-positive/);
		}
		fireEvent.click(boton("Acumulado"));
		expect(within(resumen).getByText("-10,00").className).not.toMatch(/text-alert|text-positive/);
		expect(resumen.className).toContain("bg-bg");
	});

	it("elegir «Acumulado» cambia la etiqueta y el valor sin hacer ninguna consulta", () => {
		const consulta = vi.fn();
		vi.stubGlobal("fetch", consulta);
		dibujar();

		fireEvent.click(boton("Acumulado"));

		expect(screen.getByText("Saldo acumulado", { selector: "dt" })).toBeTruthy();
		expect(screen.getByText("8.200.000,50")).toBeTruthy();
		expect(screen.queryByText("1.749.500,00")).toBeNull();
		expect(consulta).not.toHaveBeenCalled();
		vi.unstubAllGlobals();
	});

	it("volver a «Saldo del mes» restablece el valor", () => {
		dibujar();
		fireEvent.click(boton("Acumulado"));
		fireEvent.click(boton("Saldo del mes"));
		expect(screen.getByText("Saldo del mes", { selector: "dt" })).toBeTruthy();
		expect(screen.getByText("1.749.500,00")).toBeTruthy();
	});

	it("los totales de ingresos y gastos son los del mes con cualquiera de los dos saldos", () => {
		dibujar();
		fireEvent.click(boton("Acumulado"));
		expect(screen.getByText("3.000.000,00")).toBeTruthy();
		expect(screen.getByText("1.250.500,00")).toBeTruthy();
	});

	it("un saldo negativo lleva signo menos y el cero se ve como 0,00", () => {
		dibujar({ monthBalance: -300.5, accumulatedBalance: -1300.5, incomeTotal: 0, expenseTotal: 0 });
		expect(screen.getByText("-300,50")).toBeTruthy();
		fireEvent.click(boton("Acumulado"));
		expect(screen.getByText("-1.300,50")).toBeTruthy();
	});

	it("un saldo igual a cero nunca se ve como -0,00", () => {
		dibujar({ monthBalance: -0, accumulatedBalance: 0, incomeTotal: 0, expenseTotal: 0 });
		expect(screen.queryByText("-0,00")).toBeNull();
		expect(screen.getAllByText("0,00").length).toBeGreaterThanOrEqual(3);
	});

	it("los botones forman un grupo «Tipo de saldo» y indican cuál está activo con aria-pressed", () => {
		dibujar();
		const grupo = screen.getByRole("group", { name: "Tipo de saldo" });
		expect(within(grupo).getAllByRole("button")).toHaveLength(2);
		expect(boton("Saldo del mes").getAttribute("aria-pressed")).toBe("true");
		expect(boton("Acumulado").getAttribute("aria-pressed")).toBe("false");

		fireEvent.click(boton("Acumulado"));
		expect(boton("Saldo del mes").getAttribute("aria-pressed")).toBe("false");
		expect(boton("Acumulado").getAttribute("aria-pressed")).toBe("true");
	});

	it("los botones son de tipo button, tienen altura táctil mínima y se enfocan con teclado", () => {
		dibujar();
		for (const nombre of ["Saldo del mes", "Acumulado"]) {
			const el = boton(nombre);
			expect(el.getAttribute("type")).toBe("button");
			expect(el.className).toContain("min-h-11");
			el.focus();
			expect(document.activeElement).toBe(el);
		}
	});

	it("no muestra texto de carga ni de error propio del acumulado", () => {
		dibujar();
		fireEvent.click(boton("Acumulado"));
		expect(screen.queryByText(/cargando|calculando|error|reintentar/i)).toBeNull();
	});

	it("al ocultarse la página (Activity) vuelve a «Saldo del mes»", () => {
		const { rerender } = render(
			<Activity mode="visible">
				<BalanceSummary {...base} />
			</Activity>,
		);
		fireEvent.click(boton("Acumulado"));
		expect(screen.getByText("8.200.000,50")).toBeTruthy();

		rerender(
			<Activity mode="hidden">
				<BalanceSummary {...base} />
			</Activity>,
		);
		rerender(
			<Activity mode="visible">
				<BalanceSummary {...base} />
			</Activity>,
		);

		expect(screen.getByText("Saldo del mes", { selector: "dt" })).toBeTruthy();
		expect(screen.getByText("1.749.500,00")).toBeTruthy();
	});

	it("funciona igual en modo estricto", () => {
		render(
			<StrictMode>
				<BalanceSummary {...base} />
			</StrictMode>,
		);
		fireEvent.click(boton("Acumulado"));
		expect(screen.getByText("8.200.000,50")).toBeTruthy();
	});
});
