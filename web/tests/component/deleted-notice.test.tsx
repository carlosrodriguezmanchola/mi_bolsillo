// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeletedNotice } from "@/components/list/deleted-notice";

beforeEach(() => {
	vi.useFakeTimers();
	window.history.replaceState(null, "", "/expenses?month=2026-12&page=2&deleted=1");
});
afterEach(() => {
	vi.useRealTimers();
	window.history.replaceState(null, "", "/");
});

describe("DeletedNotice", () => {
	it("muestra el mensaje como una confirmación con botón para cerrarlo", () => {
		render(<DeletedNotice message="Gasto eliminado." />);
		const alert = screen.getByRole("status");
		expect(alert.textContent).toContain("Gasto eliminado.");
		expect(screen.getByRole("button", { name: "Cerrar aviso" })).toBeTruthy();
	});

	it("al montarse quita solo el parámetro deleted de la dirección y conserva el resto", () => {
		render(<DeletedNotice message="Gasto eliminado." />);
		expect(window.location.pathname).toBe("/expenses");
		expect(window.location.search).toBe("?month=2026-12&page=2");
	});

	it("si deleted era el único parámetro deja la ruta sin consulta", () => {
		window.history.replaceState(null, "", "/incomes?deleted=1");
		render(<DeletedNotice message="Ingreso eliminado." />);
		expect(window.location.pathname + window.location.search).toBe("/incomes");
	});

	it("se oculta solo después de unos segundos", () => {
		render(<DeletedNotice message="Gasto eliminado." />);
		expect(screen.queryByRole("status")).not.toBeNull();
		act(() => {
			vi.advanceTimersByTime(5_900);
		});
		expect(screen.queryByRole("status")).not.toBeNull();
		act(() => {
			vi.advanceTimersByTime(200);
		});
		expect(screen.queryByRole("status")).toBeNull();
	});
});
