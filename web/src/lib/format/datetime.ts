const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

/**
 * `2026-12-02T14:30:00` → `02/12/2026 14:30`. Corta el texto: la fecha de un movimiento
 * nunca pasa por `Date`, así que no hay conversión de zona horaria.
 */
export function formatDateTime(value: string): string {
	const match = DATE_TIME.exec(value);
	if (!match) return value;
	const [, year, month, day, hour, minute] = match;
	return `${day}/${month}/${year} ${hour}:${minute}`;
}

/** `2026-12-02T14:30:45` → `2026-12-02T14:30` (valor de un campo `datetime-local`). */
export function toDateTimeInput(value: string): string {
	const match = DATE_TIME.exec(value);
	return match ? match[0] : value;
}
