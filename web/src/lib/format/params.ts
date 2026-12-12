type SearchParam = string | string[] | undefined;

const MONTH = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
const MAX_PAGE = 21_474_836;

/** Mes `AAAA-MM` válido (expresión del contrato) o `null`. */
export function parseMonth(value: SearchParam): string | null {
	return typeof value === "string" && MONTH.test(value) ? value : null;
}

/**
 * La URL cuenta las páginas desde 1 (`?page=2` es la segunda, como la ve el usuario); la API las
 * cuenta desde 0. Devuelve el índice de la API; un valor inválido o fuera de rango es la primera.
 */
export function parsePage(value: SearchParam): number {
	if (typeof value !== "string" || !/^\d+$/.test(value)) return 0;
	const page = Number(value) - 1;
	return page >= 0 && page <= MAX_PAGE ? page : 0;
}

export function parseType(value: SearchParam): "INCOME" | "EXPENSE" | null {
	return value === "INCOME" || value === "EXPENSE" ? value : null;
}

/** Identificador de una ruta: entero positivo seguro; `null` si es otra cosa. */
export function parseId(value: string): number | null {
	if (!/^\d+$/.test(value)) return null;
	const id = Number(value);
	return Number.isSafeInteger(id) && id >= 1 ? id : null;
}

/**
 * Dirección de la lista (`/incomes` o `/expenses`) a la que se vuelve tras eliminar un movimiento:
 * el mes del movimiento y el aviso de eliminado. El mes se valida con `AAAA-MM`; si no cumple, se
 * omite y la lista usa el mes actual. La ruta base es siempre una de las dos fijas, nunca texto
 * recibido del cliente.
 */
export function deletedListUrl(basePath: "/incomes" | "/expenses", month: string): string {
	const valid = parseMonth(month);
	return valid ? `${basePath}?month=${valid}&deleted=1` : `${basePath}?deleted=1`;
}
