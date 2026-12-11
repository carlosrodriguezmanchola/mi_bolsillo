type SearchParam = string | string[] | undefined;

const MONTH = /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/;
const MAX_PAGE = 21_474_836;

/** Mes `AAAA-MM` válido (expresión del contrato) o `null`. */
export function parseMonth(value: SearchParam): string | null {
	return typeof value === "string" && MONTH.test(value) ? value : null;
}

/** Número de página de 0 a 21474836; `0` si es inválido. */
export function parsePage(value: SearchParam): number {
	if (typeof value !== "string" || !/^\d+$/.test(value)) return 0;
	const page = Number(value);
	return page <= MAX_PAGE ? page : 0;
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
