import type { ReactNode } from "react";
import { InlineError } from "./inline-error";

/** Clases comunes de los controles: alto táctil de 44 px y borde con contraste. */
export const controlClass =
	"min-h-11 w-full rounded-md border border-border bg-surface px-3 py-2 text-base text-text placeholder:text-text-muted aria-[invalid=true]:border-alert-strong disabled:bg-surface-muted disabled:text-text-disabled";

export interface ControlProps {
	id: string;
	"aria-describedby"?: string;
	"aria-invalid"?: true;
}

/**
 * Etiqueta, control y mensaje de error enlazados. El control se recibe como función para que
 * reciba `id`, `aria-describedby` y `aria-invalid` sin que cada formulario los repita.
 */
export function Field({
	id,
	label,
	error,
	hint,
	required,
	children,
}: {
	id: string;
	label: string;
	error?: string | null;
	hint?: string;
	required?: boolean;
	children: (control: ControlProps) => ReactNode;
}) {
	const hintId = hint ? `${id}-hint` : undefined;
	const errorId = error ? `${id}-error` : undefined;
	const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

	return (
		<div className="flex flex-col gap-1.5">
			<label htmlFor={id} className="text-sm font-medium">
				{label}
				{required ? <span className="text-text-muted"> (obligatorio)</span> : null}
			</label>
			{children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
			{hint ? (
				<p id={hintId} className="text-sm text-text-muted">
					{hint}
				</p>
			) : null}
			{error ? (
				<InlineError id={errorId}>{error}</InlineError>
			) : null}
		</div>
	);
}
