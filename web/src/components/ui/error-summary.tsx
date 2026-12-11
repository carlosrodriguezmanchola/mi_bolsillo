"use client";

import { useEffect, useRef } from "react";

/**
 * Resumen de los errores de un formulario. Recibe el foco cuando cambia `signal` (el estado
 * devuelto por la acción), para que el teclado y los lectores de pantalla lo encuentren.
 */
export function ErrorSummary({
	errors,
	signal,
}: {
	errors: string[];
	signal: unknown;
}) {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (errors.length > 0) ref.current?.focus();
		// Solo cuando llega un resultado nuevo, no en cada render.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [signal]);

	if (errors.length === 0) return null;

	return (
		<div
			ref={ref}
			tabIndex={-1}
			role="alert"
			className="rounded-md border border-danger bg-danger-surface p-3 text-sm text-foreground"
		>
			<p className="font-semibold text-danger">Revisa el formulario</p>
			<ul className="mt-1 list-disc pl-5">
				{errors.map((message) => (
					<li key={message}>{message}</li>
				))}
			</ul>
		</div>
	);
}
