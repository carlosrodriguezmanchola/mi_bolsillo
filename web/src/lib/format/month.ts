const formatter = new Intl.DateTimeFormat("es-CO", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

/** `2026-12` → `diciembre de 2026`. */
export function formatMonthLabel(month: string): string {
	const [year, monthNumber] = month.split("-").map(Number);
	return formatter.format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}
