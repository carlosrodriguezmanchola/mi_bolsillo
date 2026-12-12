import type { ReactNode } from "react";

/** Clases comunes de los controles: alto táctil de 44 px y borde con contraste. */
export const controlClass =
	"min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-base text-foreground placeholder:text-muted aria-[invalid=true]:border-danger disabled:opacity-60";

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
				{required ? <span className="text-muted"> (obligatorio)</span> : null}
			</label>
			{children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
			{hint ? (
				<p id={hintId} className="text-sm text-muted">
					{hint}
				</p>
			) : null}
			{error ? (
				<p id={errorId} role="alert" className="text-sm font-medium text-danger">
					{error}
				</p>
			) : null}
		</div>
	);
}
