import type { components } from "@api-client/schema";
import { parseId } from "@/lib/format/params";
import { type FieldErrors, checkDateTimeLocal, checkText, parseMoney } from "./core";
import { LIMITS } from "./limits";

type IncomeRequest = components["schemas"]["IncomeRequest"];
type ExpenseRequest = components["schemas"]["ExpenseRequest"];

export type TransactionKind = "income" | "expense";

/** Lo escrito en el formulario de un movimiento (todo texto, tal como llega de `FormData`). */
export interface TransactionInput {
	categoryId: string;
	/** Vacío = sin subcategoría. */
	subcategoryId: string;
	description: string;
	amount: string;
	/** Método de pago (gasto) o de recepción (ingreso). */
	method: string;
	/** `AAAA-MM-DDTHH:mm` o `…:ss`. */
	transactionDate: string;
}

/** Cuerpo listo para enviar: `subcategoryId` siempre presente (número o `null`). */
export type IncomeBody = IncomeRequest & { subcategoryId: number | null };
export type ExpenseBody = ExpenseRequest & { subcategoryId: number | null };

export interface TransactionValidation<TBody> {
	errors: FieldErrors;
	value: TBody | null;
}

const METHOD_LABEL: Record<TransactionKind, string> = {
	income: "El método de recepción",
	expense: "El método de pago",
};

export function validateTransaction(
	kind: "income",
	input: TransactionInput,
): TransactionValidation<IncomeBody>;
export function validateTransaction(
	kind: "expense",
	input: TransactionInput,
): TransactionValidation<ExpenseBody>;
export function validateTransaction(
	kind: TransactionKind,
	input: TransactionInput,
): TransactionValidation<IncomeBody | ExpenseBody>;

/** Reglas de `IncomeRequest` y `ExpenseRequest` del contrato. */
export function validateTransaction(
	kind: TransactionKind,
	input: TransactionInput,
): TransactionValidation<IncomeBody | ExpenseBody> {
	const errors: FieldErrors = {};

	const categoryId = parseId(input.categoryId.trim());
	if (categoryId === null) errors.categoryId = "Elige una categoría.";

	let subcategoryId: number | null = null;
	if (input.subcategoryId.trim() !== "") {
		subcategoryId = parseId(input.subcategoryId.trim());
		if (subcategoryId === null) errors.subcategoryId = "La subcategoría elegida no es válida.";
	}

	const descriptionError = checkText(input.description, "La descripción", LIMITS.description, {
		feminine: true,
	});
	if (descriptionError) errors.description = descriptionError;

	const money = parseMoney(input.amount);
	if (!money.ok) errors.amount = money.message;

	const methodError = checkText(input.method, METHOD_LABEL[kind], LIMITS.method);
	if (methodError) errors.method = methodError;

	const date = checkDateTimeLocal(input.transactionDate);
	if (!date.ok) errors.transactionDate = date.message;

	if (Object.keys(errors).length > 0 || categoryId === null || !money.ok || !date.ok) {
		return { errors, value: null };
	}

	const common = {
		categoryId,
		subcategoryId,
		description: input.description.trim(),
		amount: money.value,
		transactionDate: date.value,
	};
	const method = input.method.trim();
	return {
		errors,
		value: kind === "income" ? { ...common, receiptMethod: method } : { ...common, paymentMethod: method },
	};
}
