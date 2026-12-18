const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

/**
 * Hora de 12 horas, sin segundos ni cero a la izquierda: `14`, `30` → `2:30 p. m.`
 * (FR-025). El mediodía es `12:00 p. m.` y la medianoche `12:00 a. m.`. Se arma a mano, con
 * espacios normales, para no depender de la versión de ICU del navegador o del servidor.
 */
function to12Hour(hour: string, minute: string): string {
	const h = Number(hour);
	const suffix = h >= 12 ? "p. m." : "a. m.";
	return `${h % 12 === 0 ? 12 : h % 12}:${minute} ${suffix}`;
}

/**
 * `2026-12-02T14:30:00` → `02/12/2026 2:30 p. m.`. Corta el texto: la fecha de un movimiento
 * nunca pasa por `Date`, así que no hay conversión de zona horaria.
 */
export function formatDateTime(value: string): string {
	const match = DATE_TIME.exec(value);
	if (!match) return value;
	const [, year, month, day, hour, minute] = match;
	return `${day}/${month}/${year} ${to12Hour(hour, minute)}`;
}

/** `2026-12-02T14:30:45` → `2026-12-02T14:30` (valor de un campo `datetime-local`). */
export function toDateTimeInput(value: string): string {
	const match = DATE_TIME.exec(value);
	return match ? match[0] : value;
}

/** `2026-12-02T19:45:10` → `7:45 p. m.`. Corta el texto, sin pasar por `Date`. */
export function formatTime(value: string): string {
	const match = DATE_TIME.exec(value);
	return match ? to12Hour(match[4], match[5]) : value;
}
