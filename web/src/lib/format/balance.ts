import { formatMoney } from "./money";

/**
 * Formato de un saldo, que puede ser negativo (`-1.250,50`). El cero nunca lleva signo
 * (`0,00`, no `-0,00`). La web no suma ni resta dinero: los saldos los calcula el servidor y
 * aquí solo se les da formato.
 */
export function formatBalance(value: number): string {
	return formatMoney(value === 0 ? 0 : value);
}
