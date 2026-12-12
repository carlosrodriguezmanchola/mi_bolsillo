import type { ApiProblem } from "./errors";
import type { TransactionInput } from "@/lib/validation/transaction";

/** Lo escrito en el formulario de un movimiento; se devuelve tal cual para rellenarlo de nuevo. */
export type TransactionValues = TransactionInput;

/** Campos que tiene el formulario: los errores de la API de otros campos van a `formError`. */
export const TRANSACTION_FIELDS = [
	"categoryId",
	"subcategoryId",
	"description",
	"amount",
	"method",
	"transactionDate",
] as const;

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

export function readTransactionValues(formData: FormData): TransactionValues {
	return {
		categoryId: text(formData, "categoryId").trim(),
		subcategoryId: text(formData, "subcategoryId").trim(),
		description: text(formData, "description").trim(),
		amount: text(formData, "amount").trim(),
		method: text(formData, "method").trim(),
		transactionDate: text(formData, "transactionDate").trim(),
	};
}

/**
 * El formulario usa un solo campo `method`; la API lo llama `paymentMethod` (gasto) o
 * `receiptMethod` (ingreso). Se renombra para que el error aparezca junto al campo.
 */
export function withFormFieldNames(problem: ApiProblem): ApiProblem {
	return {
		...problem,
		fields: problem.fields.map((entry) =>
			entry.field === "paymentMethod" || entry.field === "receiptMethod"
				? { ...entry, field: "method" }
				: entry,
		),
	};
}
