import { formatMonthLabel } from "./month";

export interface MonthOption {
	/** `AAAA-MM`. */
	value: string;
	/** `Diciembre de 2026`. */
	label: string;
}

const MONTHS_BACK = 36;
const MONTHS_FORWARD = 12;

/** Número de meses desde el año 0, para sumar y restar meses sin pasar por `Date`. */
function toIndex(month: string): number {
	const [year, monthNumber] = month.split("-").map(Number);
	return year * 12 + (monthNumber - 1);
}

function fromIndex(index: number): string {
	const year = Math.floor(index / 12);
	const month = (index % 12) + 1;
	return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

export const previousMonth = (month: string): string => fromIndex(toIndex(month) - 1);
export const nextMonth = (month: string): string => fromIndex(toIndex(month) + 1);

function label(month: string): string {
	const text = formatMonthLabel(month);
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Meses del selector: 36 hacia atrás y 12 hacia delante desde el mes actual, en orden
 * cronológico. Si el mes de la URL queda fuera, se añade en su lugar para que el selector
 * siempre lo muestre.
 */
export function buildMonthOptions(current: string, selected: string): MonthOption[] {
	const start = toIndex(current) - MONTHS_BACK;
	const months: string[] = [];
	for (let index = start; index <= toIndex(current) + MONTHS_FORWARD; index++) months.push(fromIndex(index));
	if (!months.includes(selected)) months.push(selected);
	months.sort();
	return months.map((value) => ({ value, label: label(value) }));
}
