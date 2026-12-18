// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TodayControl } from "@/components/home/today-control";

// jsdom no trae IntersectionObserver ni scrollIntoView: se simulan para ver qué hace el componente.
let observers: FakeObserver[] = [];

class FakeObserver {
	constructor(
		readonly callback: (entries: { isIntersecting: boolean }[]) => void,
		readonly options?: IntersectionObserverInit,
	) {
		observers.push(this);
	}
	observe = vi.fn();
	disconnect = vi.fn();
	unobserve = vi.fn();
	/** Avisa al componente de si hoy se ve o no. */
	emit(isIntersecting: boolean) {
		act(() => this.callback([{ isIntersecting }]));
	}
}

const scrollIntoView = vi.fn();

function reducirMovimiento(reduce: boolean) {
	window.matchMedia = vi.fn().mockImplementation((query: string) => ({
		matches: reduce && query.includes("prefers-reduced-motion"),
		media: query,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	})) as unknown as typeof window.matchMedia;
}

function dibujar() {
	return render(
		<>
			<section id="today">
				<h2 id="today-heading" tabIndex={-1}>
					Hoy · Viernes, 11 de diciembre
				</h2>
			</section>
			<TodayControl />
		</>,
	);
}

beforeEach(() => {
	observers = [];
	scrollIntoView.mockReset();
	Element.prototype.scrollIntoView = scrollIntoView;
	vi.stubGlobal("IntersectionObserver", FakeObserver);
	reducirMovimiento(false);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("TodayControl", () => {
	it("al abrir sitúa la vista en hoy de forma instantánea y sin botón", () => {
		dibujar();
		expect(scrollIntoView).toHaveBeenCalledTimes(1);
		expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
		expect(screen.queryByRole("button", { name: "Ir a hoy" })).toBeNull();
	});

	it("el desplazamiento inicial es instantáneo aunque el usuario no pida menos movimiento", () => {
		reducirMovimiento(false);
		dibujar();
		const argumentos = scrollIntoView.mock.calls[0]?.[0] as ScrollIntoViewOptions;
		expect(argumentos.behavior).toBeUndefined();
	});

	it("observa la sección de hoy descontando la barra fija de arriba", () => {
		dibujar();
		expect(observers).toHaveLength(1);
		expect(observers[0]?.observe).toHaveBeenCalledWith(document.getElementById("today"));
		expect(observers[0]?.options?.rootMargin).toBe("-160px 0px 0px 0px");
	});

	it("no muestra «Ir a hoy» mientras hoy se ve y lo muestra cuando deja de verse", () => {
		dibujar();
		observers[0]?.emit(true);
		expect(screen.queryByRole("button", { name: "Ir a hoy" })).toBeNull();

		observers[0]?.emit(false);
		expect(screen.getByRole("button", { name: "Ir a hoy" })).toBeTruthy();

		observers[0]?.emit(true);
		expect(screen.queryByRole("button", { name: "Ir a hoy" })).toBeNull();
	});

	it("es un botón de tipo button con altura táctil mínima", () => {
		dibujar();
		observers[0]?.emit(false);
		const boton = screen.getByRole("button", { name: "Ir a hoy" });
		expect(boton.getAttribute("type")).toBe("button");
		expect(boton.className).toContain("min-h-11");
	});

	it("al pulsarlo se desplaza a hoy con animación y pasa el foco al encabezado", () => {
		dibujar();
		observers[0]?.emit(false);
		scrollIntoView.mockClear();

		fireEvent.click(screen.getByRole("button", { name: "Ir a hoy" }));

		expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "smooth" });
		expect(document.activeElement).toBe(document.getElementById("today-heading"));
	});

	it("con «reducir movimiento» el desplazamiento del botón es inmediato", () => {
		reducirMovimiento(true);
		dibujar();
		observers[0]?.emit(false);
		scrollIntoView.mockClear();

		fireEvent.click(screen.getByRole("button", { name: "Ir a hoy" }));

		expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
	});

	it("deja de observar al desmontarse", () => {
		const { unmount } = dibujar();
		unmount();
		expect(observers[0]?.disconnect).toHaveBeenCalled();
	});
});
