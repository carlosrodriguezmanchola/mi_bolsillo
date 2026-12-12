/** Límites del contrato `contracts/openapi.yaml`; una prueba comprueba que no se desvíen. */
export const LIMITS = {
	userName: 100,
	email: 150,
	passwordMin: 8,
	passwordMax: 72,
	categoryName: 80,
	icon: 255,
	description: 150,
	method: 50,
	moneyIntegerDigits: 10,
	moneyDecimals: 2,
} as const;
