// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { installDialogStub } from "../stubs/dialog";

beforeAll(installDialogStub);

const TITLE = "¿Eliminar este gasto?";

function setup(overrides: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) {
	const onConfirm = vi.fn();
	const onCancel = vi.fn();
	const view = render(
		<ConfirmDialog
			open
			title={TITLE}
			confirmLabel="Eliminar"
			pendingLabel="Eliminando…"
			onConfirm={onConfirm}
			onCancel={onCancel}
			{...overrides}
		>
			<p>Esta acción no se puede deshacer.</p>
		</ConfirmDialog>,
	);
	return { onConfirm, onCancel, ...view };
}

describe("ConfirmDialog", () => {
	it("cerrado no se muestra", () => {
		setup({ open: false });
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("abierto es un diálogo con título y descripción accesibles", () => {
		setup();
		const dialog = screen.getByRole("dialog", { name: TITLE });
		expect(dialog).toHaveProperty("open", true);
		expect(dialog.getAttribute("aria-describedby")).not.toBeNull();
		expect(screen.getByText("Esta acción no se puede deshacer.")).toBeTruthy();
	});

	it("el foco inicial queda en Cancelar, la opción segura", () => {
		setup();
		expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancelar" }));
	});

	it("Cancelar llama a onCancel y Eliminar a onConfirm", () => {
		const { onCancel, onConfirm } = setup();
		fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(onConfirm).not.toHaveBeenCalled();
		fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(onConfirm).toHaveBeenCalledTimes(1);
	});

	it("Escape (evento cancel) cancela y deja que React controle el cierre", () => {
		const { onCancel } = setup();
		const event = new Event("cancel", { cancelable: true });
		fireEvent(screen.getByRole("dialog"), event);
		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(event.defaultPrevented).toBe(true);
	});

	it("el clic en el fondo cancela, pero el clic dentro del cuadro no", () => {
		const { onCancel } = setup();
		fireEvent.click(screen.getByText("Esta acción no se puede deshacer."));
		expect(onCancel).not.toHaveBeenCalled();
		fireEvent.click(screen.getByRole("dialog"));
		expect(onCancel).toHaveBeenCalledTimes(1);
	});

	it("mientras elimina: botones deshabilitados, texto en curso y Escape o fondo no cierran", () => {
		const { onCancel } = setup({ pending: true });
		const confirm = screen.getByRole("button", { name: "Eliminando…" });
		expect(confirm).toHaveProperty("disabled", true);
		expect(screen.getByRole("button", { name: "Cancelar" })).toHaveProperty("disabled", true);
		fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
		fireEvent.click(screen.getByRole("dialog"));
		expect(onCancel).not.toHaveBeenCalled();
	});

	it("al pasar open a false se cierra", () => {
		const { rerender } = setup();
		expect(screen.getByRole("dialog")).toBeTruthy();
		rerender(
			<ConfirmDialog
				open={false}
				title={TITLE}
				confirmLabel="Eliminar"
				pendingLabel="Eliminando…"
				onConfirm={() => {}}
				onCancel={() => {}}
			>
				<p>Esta acción no se puede deshacer.</p>
			</ConfirmDialog>,
		);
		expect(screen.queryByRole("dialog")).toBeNull();
	});
});
