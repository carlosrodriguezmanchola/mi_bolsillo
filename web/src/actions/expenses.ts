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

type ExpenseResponse = components["schemas"]["ExpenseResponse"];

export async function createExpenseAction(
	_previous: FormState<TransactionValues, ExpenseResponse>,
	formData: FormData,
): Promise<FormState<TransactionValues, ExpenseResponse>> {
	await requireSession();
	const values = readTransactionValues(formData);

	const { errors, value } = validateTransaction("expense", values);
	if (!value) return { ...initialFormState(values), status: "error", fieldErrors: errors };

	const result = await apiCall(
		(client) => client.POST("/api/v1/expenses", { body: value }),
		{ auth: true, creating: true },
	);
	if (!result.ok) {
		return problemToFormState(withFormFieldNames(result.problem), values, TRANSACTION_FIELDS);
	}

	revalidatePath("/expenses");
	revalidatePath("/");
	revalidatePath("/budget");
	// El gasto ya está guardado: la alerta de presupuesto viaja aparte y no es un error.
	return {
		...initialFormState(values),
		status: "success",
		result: result.data,
		budget: result.data.budget,
	};
}

/** `PUT` con el cuerpo completo (ver `updateIncomeAction`). Devuelve el presupuesto del mes. */
export async function updateExpenseAction(
	expenseId: number,
	_previous: FormState<TransactionValues, ExpenseResponse>,
	formData: FormData,
): Promise<FormState<TransactionValues, ExpenseResponse>> {
	await requireSession();
	const values = readTransactionValues(formData);

	const { errors, value } = validateTransaction("expense", values);
	if (!value) return { ...initialFormState(values), status: "error", fieldErrors: errors };

	const result = await apiCall(
		(client) =>
			client.PUT("/api/v1/expenses/{expenseId}", { params: { path: { expenseId } }, body: value }),
		{ auth: true },
	);
	if (!result.ok) {
		return problemToFormState(withFormFieldNames(result.problem), values, TRANSACTION_FIELDS);
	}

	revalidatePath("/expenses");
	revalidatePath("/");
	revalidatePath(`/expenses/${expenseId}`);
	revalidatePath("/budget");
	return {
		...initialFormState(values),
		status: "success",
		result: result.data,
		budget: result.data.budget,
	};
}
