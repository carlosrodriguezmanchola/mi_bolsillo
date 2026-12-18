"use client";

import { useEffect, useState } from "react";

/** Alto aproximado de la barra fija de totales: hoy «se ve» solo si queda debajo de ella. */
const FIXED_BAR_HEIGHT = 160;

/**
 * Sitúa la vista en el día de hoy y da una forma de volver a él.
 *
 * - Al abrir la página y cada vez que se vuelve a mostrar (Next oculta las páginas con Activity en
 *   vez de desmontarlas, y un efecto se ejecuta de nuevo al mostrarse), desplaza hoy a la vista de
 *   forma instantánea: no hay animación al abrir.
 * - Cuando hoy deja de verse, muestra el botón «Ir a hoy». Al pulsarlo se desplaza (con animación,
 *   salvo que el usuario pida menos movimiento) y pasa el foco al encabezado de hoy.
 */
export function TodayControl({ targetId = "today" }: { targetId?: string }) {
	const [todayVisible, setTodayVisible] = useState(true);

	useEffect(() => {
		document.getElementById(targetId)?.scrollIntoView({ block: "start" });
	}, [targetId]);

	useEffect(() => {
		const target = document.getElementById(targetId);
		if (!target) return;
		const observer = new IntersectionObserver(
			([entry]) => setTodayVisible(entry?.isIntersecting ?? true),
			{ rootMargin: `-${FIXED_BAR_HEIGHT}px 0px 0px 0px` },
		);
		observer.observe(target);
		return () => observer.disconnect();
	}, [targetId]);

	function goToToday() {
		const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		document
			.getElementById(targetId)
			?.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
		// El foco pasa al encabezado de hoy para que lectores de pantalla y teclado sigan al usuario.
		document.getElementById(`${targetId}-heading`)?.focus({ preventScroll: true });
	}

	if (todayVisible) return null;
	return (
		<button
			type="button"
			onClick={goToToday}
			className="fixed bottom-4 right-4 z-20 inline-flex min-h-11 min-w-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-base font-medium text-on-primary shadow-lg shadow-text/25 hover:bg-primary-hover"
		>
			Ir a hoy
		</button>
	);
}
