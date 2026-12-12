// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

import { DeleteTransaction } from "@/components/forms/delete-transaction";
import { formatDateTime } from "@/lib/format/datetime";
import { formatMoney } from "@/lib/format/money";
import type { DeleteResult } from "@/lib/api/delete-result";
import { installDialogStub } from "../stubs/dialog";

beforeAll(installDialogStub);
beforeEach(() => replace.mockReset());

const SUMMARY = { description: "Duplicado", amount: 100000, transactionDate: "2026-12-05T14:30:00" };

function setup(
	kind: "income" | "expense" = "expense",
	action: () => Promise<DeleteResult> = vi.fn(() => new Promise<DeleteResult>(() => {})),
) {
	render(
		<DeleteTransaction
			kind={kind}
			summary={SUMMARY}
			action={action}
			listHref={kind === "expense" ? "/expenses?month=2026-12" : "/incomes?month=2026-12"}
		/>,
	);
	return action;
}

const abrir = (nombre: string) => fireEvent.click(screen.getByRole("button", { name: nombre }));

describe("DeleteTransaction: confirmación", () => {
	it("antes de pulsar Eliminar no hay confirmación ni se llama a la acción", () => {
		const action = setup();
		expect(screen.getByRole("button", { name: "Eliminar gasto" })).toBeTruthy();
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(action).not.toHaveBeenCalled();
	});

	it("gasto: la confirmación dice qué se elimina, que no se puede deshacer y avisa del presupuesto", () => {
		setup("expense");
		abrir("Eliminar gasto");
		const dialog = screen.getByRole("dialog", { name: "¿Eliminar este gasto?" });
		expect(within(dialog).getByText("Duplicado")).toBeTruthy();
		expect(within(dialog).getByText(formatMoney(100000), { exact: false })).toBeTruthy();
		expect(within(dialog).getByText(formatDateTime("2026-12-05T14:30:00"), { exact: false })).toBeTruthy();
		expect(within(dialog).getByText("Esta acción no se puede deshacer.")).toBeTruthy();
		expect(
			within(dialog).getByText("El consumo del presupuesto de su categoría se recalculará sin este valor."),
		).toBeTruthy();
	});

	it("ingreso: mismos datos, sin el aviso del presupuesto", () => {
		setup("income");
		abrir("Eliminar ingreso");
		const dialog = screen.getByRole("dialog", { name: "¿Eliminar este ingreso?" });
		expect(within(dialog).getByText("Duplicado")).toBeTruthy();
		expect(within(dialog).getByText("Esta acción no se puede deshacer.")).toBeTruthy();
		expect(within(dialog).queryByText(/presupuesto/)).toBeNull();
	});

	it("Cancelar cierra la confirmación sin llamar a la acción", () => {
		const action = setup();
		abrir("Eliminar gasto");
		fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(action).not.toHaveBeenCalled();
		// Se puede volver a abrir.
		abrir("Eliminar gasto");
		expect(screen.getByRole("dialog")).toBeTruthy();
	});

	it("Escape cuenta como cancelar", () => {
		const action = setup();
		abrir("Eliminar gasto");
		fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
		expect(screen.queryByRole("dialog")).toBeNull();
		expect(action).not.toHaveBeenCalled();
	});

	it("Eliminar llama a la acción exactamente una vez y muestra que está en curso", async () => {
		let release: (result: DeleteResult) => void = () => {};
		const action = setup(
			"expense",
			vi.fn(() => new Promise<DeleteResult>((resolve) => (release = resolve))),
		);
		abrir("Eliminar gasto");
		fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		await waitFor(() => expect(screen.getByRole("button", { name: "Eliminando…" })).toBeTruthy());
		expect(action).toHaveBeenCalledTimes(1);
		expect(screen.getByRole("button", { name: "Cancelar" })).toHaveProperty("disabled", true);

		// React encadena las transiciones asíncronas: una acción que nunca termina dejaría
		// pendiente la transición de las pruebas siguientes. Se resuelve antes de salir.
		release({ status: "not-found" });
		await waitFor(() => expect(screen.getByRole("button", { name: "Eliminar" })).toHaveProperty("disabled", false));
	});

	it("la red de seguridad: si la acción devuelve error o no encontrado muestra un aviso y vuelve a habilitar los botones", async () => {
		const action = vi.fn().mockResolvedValue({ status: "error", message: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo." });
		setup("expense", action);
		abrir("Eliminar gasto");
		fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
		// La transición termina un instante después de mostrar el aviso: los botones se rehabilitan.
		await waitFor(() => expect(screen.getByRole("button", { name: "Eliminar" })).toHaveProperty("disabled", false));
		expect(screen.getByRole("button", { name: "Cancelar" })).toHaveProperty("disabled", false);
	});
});

const confirmar = () => fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));

describe("DeleteTransaction: respuestas del servidor", () => {
	it("no encontrado en el primer intento: mensaje claro, enlace a la lista del mes y sin avisar de eliminado", async () => {
		const action = vi.fn().mockResolvedValue({ status: "not-found" });
		setup("expense", action);
		abrir("Eliminar gasto");
		confirmar();

		const alerta = await screen.findByRole("alert");
		expect(alerta.textContent).toContain("Este gasto ya no existe");
		const enlace = within(alerta).getByRole("link", { name: "Volver a los gastos de diciembre de 2026" });
		expect(enlace.getAttribute("href")).toBe("/expenses?month=2026-12");
		expect(replace).not.toHaveBeenCalled();
	});

	it("el mensaje de no encontrado de un ingreso habla de ingresos", async () => {
		setup("income", vi.fn().mockResolvedValue({ status: "not-found" }));
		abrir("Eliminar ingreso");
		confirmar();

		const alerta = await screen.findByRole("alert");
		expect(alerta.textContent).toContain("Este ingreso ya no existe");
		expect(within(alerta).getByRole("link", { name: "Volver a los ingresos de diciembre de 2026" })).toBeTruthy();
	});

	it("error de red o del servidor: muestra el mensaje recibido y permite reintentar", async () => {
		const action = vi.fn().mockResolvedValue({ status: "error", message: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo." });
		setup("expense", action);
		abrir("Eliminar gasto");
		confirmar();

		const alerta = await screen.findByRole("alert");
		expect(alerta.textContent).toContain("No pudimos comunicarnos con el servidor. Inténtalo de nuevo.");
		await waitFor(() => expect(screen.getByRole("button", { name: "Eliminar" })).toHaveProperty("disabled", false));
	});

	it("una excepción de la acción se muestra como error de comunicación, sin mensajes técnicos", async () => {
		const action = vi.fn().mockRejectedValue(new Error("fetch failed: ECONNRESET"));
		setup("expense", action);
		abrir("Eliminar gasto");
		confirmar();

		const alerta = await screen.findByRole("alert");
		expect(alerta.textContent).toContain("No pudimos comunicarnos con el servidor. Inténtalo de nuevo.");
		expect(alerta.textContent).not.toContain("ECONNRESET");
	});

	it("reintento tras un error: si ahora responde no encontrado, el primer intento sí borró y se trata como eliminado", async () => {
		const action = vi
			.fn()
			.mockResolvedValueOnce({ status: "error", message: "No pudimos comunicarnos con el servidor. Inténtalo de nuevo." })
			.mockResolvedValueOnce({ status: "not-found" });
		setup("expense", action);
		abrir("Eliminar gasto");
		confirmar();
		await screen.findByRole("alert");
		await waitFor(() => expect(screen.getByRole("button", { name: "Eliminar" })).toHaveProperty("disabled", false));

		confirmar();

		await waitFor(() => expect(replace).toHaveBeenCalledWith("/expenses?month=2026-12&deleted=1"));
		expect(action).toHaveBeenCalledTimes(2);
	});

	it("doble clic: la acción se llama una sola vez", async () => {
		let release: (result: DeleteResult) => void = () => {};
		const action = vi.fn(() => new Promise<DeleteResult>((resolve) => (release = resolve)));
		setup("expense", action);
		abrir("Eliminar gasto");
		const boton = screen.getByRole("button", { name: "Eliminar" });
		fireEvent.click(boton);
		fireEvent.click(boton);
		fireEvent.click(boton);

		expect(action).toHaveBeenCalledTimes(1);
		release({ status: "not-found" });
		await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
	});
});
