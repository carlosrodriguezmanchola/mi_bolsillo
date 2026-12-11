const formatter = new Intl.NumberFormat("es-CO", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});

/** `45000.5` → `45.000,50`. */
export function formatMoney(value: number): string {
	return formatter.format(value);
}
