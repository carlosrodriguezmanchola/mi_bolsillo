"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { Button } from "./button";

/**
 * Diálogo modal de confirmación sobre el elemento nativo `<dialog>`: el navegador atrapa el foco,
 * deja inerte el resto de la página y devuelve el foco al botón que lo abrió. `open` lo controla
 * quien lo usa: `Escape` y el clic en el fondo piden cerrar con `onCancel`, pero el cierre real
 * ocurre cuando `open` pasa a `false`. Mientras `pending` no se puede cancelar.
 */
export function ConfirmDialog({
	open,
	title,
	children,
	confirmLabel,
	pendingLabel,
	cancelLabel = "Cancelar",
	pending = false,
	onConfirm,
	onCancel,
}: {
	open: boolean;
	title: string;
	/** Lo que se va a confirmar: qué se elimina y sus consecuencias. */
	children: ReactNode;
	confirmLabel: string;
	/** Texto del botón de confirmar mientras la acción está en curso. */
	pendingLabel: string;
	cancelLabel?: string;
	pending?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const uid = useId();
	const titleId = `${uid}-title`;
	const bodyId = `${uid}-body`;

	// El navegador solo abre y cierra un `<dialog>` modal con métodos imperativos: se sincroniza con `open`.
	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (open && !dialog.open) {
			dialog.showModal();
			// La opción segura recibe el foco inicial, no la destructiva.
			dialog.querySelector<HTMLButtonElement>("[data-initial-focus]")?.focus();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	}, [open]);

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={titleId}
			aria-describedby={bodyId}
			onCancel={(event) => {
				// Escape: el cierre lo decide `open`, no el navegador.
				event.preventDefault();
				if (!pending) onCancel();
			}}
			onClick={(event) => {
				// Un clic en el fondo tiene al propio `<dialog>` como objetivo; dentro del cuadro, no.
				if (event.target === event.currentTarget && !pending) onCancel();
			}}
			className="m-auto w-[calc(100%-2rem)] max-w-md rounded-md border border-border bg-background p-0 text-foreground backdrop:bg-black/50"
		>
			<div className="flex flex-col gap-4 p-5">
				<h2 id={titleId} className="text-lg font-semibold">
					{title}
				</h2>
				<div id={bodyId} className="flex flex-col gap-2 text-sm">
					{children}
				</div>
				<div className="flex flex-wrap justify-end gap-3">
					<Button type="button" variant="secondary" data-initial-focus disabled={pending} onClick={onCancel}>
						{cancelLabel}
					</Button>
					<Button
						type="button"
						variant="danger"
						pending={pending}
						pendingLabel={pendingLabel}
						onClick={onConfirm}
					>
						{confirmLabel}
					</Button>
				</div>
			</div>
		</dialog>
	);
}
