"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";

/** Tiempo que el aviso permanece visible antes de ocultarse solo. */
const HIDE_AFTER_MS = 6_000;

/**
 * Aviso de que se eliminó un movimiento. Llega con `?deleted=1` en la dirección; al montarse quita
 * ese parámetro (sin recargar ni añadir al historial) para que recargar la lista no lo repita, y se
 * oculta solo pasados unos segundos o con el botón de cerrar.
 */
export function DeletedNotice({ message }: { message: string }) {
	const [visible, setVisible] = useState(true);

	// Sincroniza con la dirección del navegador (sistema externo) y programa el ocultado.
	useEffect(() => {
		const url = new URL(window.location.href);
		if (url.searchParams.has("deleted")) {
			url.searchParams.delete("deleted");
			// Se conserva el estado de historial que Next.js guarda para su propio enrutador.
			window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
		}
		const timer = window.setTimeout(() => setVisible(false), HIDE_AFTER_MS);
		return () => window.clearTimeout(timer);
	}, []);

	if (!visible) return null;
	return (
		<Alert variant="success" dismissible>
			{message}
		</Alert>
	);
}
