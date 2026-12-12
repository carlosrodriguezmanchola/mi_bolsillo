"use server";

import type { components } from "@api-client/schema";
import { revalidatePath } from "next/cache";
import { apiCall } from "@/lib/api/client";
import { type FormState, initialFormState, problemToFormState } from "@/lib/api/form-state";
import {
	TRANSACTION_FIELDS,
	type TransactionValues,
	readTransactionValues,
	withFormFieldNames,
} from "@/lib/api/transaction-form";
import { requireSession } from "@/lib/session/require-session";
import { validateTransaction } from "@/lib/validation/transaction";

type IncomeResponse = components["schemas"]["IncomeResponse"];

export async function createIncomeAction(
	_previous: FormState<TransactionValues, IncomeResponse>,
	formData: FormData,
): Promise<FormState<TransactionValues, IncomeResponse>> {
	await requireSession();
	const values = readTransactionValues(formData);

	const { errors, value } = validateTransaction("income", values);
	if (!value) return { ...initialFormState(values), status: "error", fieldErrors: errors };

	const result = await apiCall(
		(client) => client.POST("/api/v1/incomes", { body: value }),
		{ auth: true, creating: true },
	);
	if (!result.ok) {
		return problemToFormState(withFormFieldNames(result.problem), values, TRANSACTION_FIELDS);
	}

	revalidatePath("/incomes");
	revalidatePath("/");
	return { ...initialFormState(values), status: "success", result: result.data };
}

/**
 * `PUT` con el cuerpo completo: `subcategoryId` viaja siempre (número o `null`), porque omitirlo
 * quitaría la subcategoría sin que el usuario lo haya pedido.
 */
export async function updateIncomeAction(
	incomeId: number,
	_previous: FormState<TransactionValues, IncomeResponse>,
	formData: FormData,
): Promise<FormState<TransactionValues, IncomeResponse>> {
	await requireSession();
	const values = readTransactionValues(formData);

	const { errors, value } = validateTransaction("income", values);
	if (!value) return { ...initialFormState(values), status: "error", fieldErrors: errors };

	const result = await apiCall(
		(client) =>
			client.PUT("/api/v1/incomes/{incomeId}", { params: { path: { incomeId } }, body: value }),
		{ auth: true },
	);
	if (!result.ok) {
		return problemToFormState(withFormFieldNames(result.problem), values, TRANSACTION_FIELDS);
	}

	revalidatePath("/incomes");
	revalidatePath("/");
	revalidatePath(`/incomes/${incomeId}`);
	return { ...initialFormState(values), status: "success", result: result.data };
}
