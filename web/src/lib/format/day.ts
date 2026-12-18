const formatter = new Intl.DateTimeFormat("es-CO", {
	weekday: "long",
	day: "numeric",
	month: "long",
	// El día se arma en UTC a partir del texto: así no hay desfase con la zona del proceso.
	timeZone: "UTC",
});

/**
 * `2026-12-11` → `Viernes, 11 de diciembre`; con `isToday`, `Hoy · Viernes, 11 de diciembre`.
 * Solo recibe el texto `AAAA-MM-DD`: nunca convierte una fecha de la API con zona horaria.
 */
export function formatDayLabel(day: string, isToday = false): string {
	const [year, month, date] = day.split("-").map(Number);
	const text = formatter.format(new Date(Date.UTC(year, month - 1, date)));
	// es-CO da «viernes, 11 de diciembre»: se pone en mayúscula solo la primera letra.
	const label = text.charAt(0).toUpperCase() + text.slice(1);
	return isToday ? `Hoy · ${label}` : label;
}
