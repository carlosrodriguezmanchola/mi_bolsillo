const formatter = new Intl.NumberFormat("es-CO", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});

/** `45000.5` → `45.000,50`. */
export function formatMoney(value: number): string {
	return formatter.format(value);
}

const percentFormatter = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

/** `90.55` → `90,55 %`. El porcentaje lo calcula la API; aquí solo se le da formato. */
export function formatPercent(value: number): string {
	return `${percentFormatter.format(value)} %`;
}
