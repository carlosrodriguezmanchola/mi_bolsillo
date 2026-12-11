import { LIMITS } from "./limits";

// Funciones puras, compartidas por los formularios (cliente) y las Server Actions (servidor).
// Devuelven el mensaje de error en español o `null` si el valor es válido.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MONEY = /^-?\d+(\.\d+)?$/;
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/** Mensajes de error por campo; vacío si todo es válido. */
export type FieldErrors = Record<string, string>;

const encoder = new TextEncoder();

/** `label` lleva el artículo ("El nombre"); `feminine` ajusta "obligatoria" ("La descripción"). */
export function checkText(
	value: string,
	label: string,
	max: number,
	options: { feminine?: boolean } = {},
): string | null {
	const text = value.trim();
	if (text === "") return `${label} es ${options.feminine ? "obligatoria" : "obligatorio"}.`;
	if (text.length > max) return `${label} no puede superar ${max} caracteres.`;
	return null;
}

export function checkEmail(value: string): string | null {
	const email = value.trim();
	if (email === "") return "El email es obligatorio.";
	if (email.length > LIMITS.email) return `El email no puede superar ${LIMITS.email} caracteres.`;
	if (!EMAIL.test(email)) return "El email no tiene un formato válido.";
	return null;
}

export function checkPassword(value: string): string | null {
	if (value === "") return "La clave es obligatoria.";
	if (value.length < LIMITS.passwordMin || value.length > LIMITS.passwordMax) {
		return `La clave debe tener entre ${LIMITS.passwordMin} y ${LIMITS.passwordMax} caracteres.`;
	}
	if (encoder.encode(value).length > LIMITS.passwordMax) {
		return `La clave no puede superar ${LIMITS.passwordMax} bytes en UTF-8.`;
	}
	return null;
}

export type ParsedMoney = { ok: true; value: number } | { ok: false; message: string };

/** Lee un valor escrito con `.` o `,` como separador decimal (sin separador de miles). */
export function parseMoney(input: string): ParsedMoney {
	const text = input.trim().replace(",", ".");
	if (text === "") return { ok: false, message: "El valor es obligatorio." };
	if (!MONEY.test(text)) return { ok: false, message: "El valor no es un número válido." };

	const value = Number(text);
	if (value <= 0) return { ok: false, message: "El valor debe ser mayor que cero." };

	const [integer, decimals = ""] = text.split(".");
	if (decimals.length > LIMITS.moneyDecimals) {
		return {
			ok: false,
			message: `El valor puede tener como máximo ${LIMITS.moneyDecimals} decimales.`,
		};
	}
	if (integer.replace(/^0+(?=\d)/, "").length > LIMITS.moneyIntegerDigits) {
		return {
			ok: false,
			message: `El valor puede tener como máximo ${LIMITS.moneyIntegerDigits} dígitos enteros.`,
		};
	}
	return { ok: true, value };
}

export type ParsedDateTime = { ok: true; value: string } | { ok: false; message: string };

function daysInMonth(year: number, month: number): number {
	if (month === 2) {
		const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
		return leap ? 29 : 28;
	}
	return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/**
 * Valida `AAAA-MM-DDTHH:mm` (o con `:ss`) sin usar `Date` y lo devuelve como
 * `AAAA-MM-DDTHH:mm:ss`, sin zona horaria ni milisegundos.
 */
export function checkDateTimeLocal(input: string): ParsedDateTime {
	const text = input.trim();
	if (text === "") return { ok: false, message: "La fecha y hora son obligatorias." };

	const invalid: ParsedDateTime = { ok: false, message: "La fecha y hora no son válidas." };
	const match = DATE_TIME.exec(text);
	if (!match) return invalid;

	const [year, month, day, hour, minute] = match.slice(1, 6).map(Number);
	const second = match[6] === undefined ? 0 : Number(match[6]);
	if (
		year < 1 ||
		month < 1 ||
		month > 12 ||
		day < 1 ||
		day > daysInMonth(year, month) ||
		hour > 23 ||
		minute > 59 ||
		second > 59
	) {
		return invalid;
	}

	return { ok: true, value: `${text.slice(0, 16)}:${match[6] ?? "00"}` };
}
