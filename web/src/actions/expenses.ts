"use server";

import type { components } from "@api-client/schema";
import { revalidatePath } from "next/cache";
import { RedirectType, redirect } from "next/navigation";
import { apiCall } from "@/lib/api/client";
import type { DeleteResult } from "@/lib/api/delete-result";
import { type FormState, initialFormState, problemToFormState } from "@/lib/api/form-state";
import {
	TRANSACTION_FIELDS,
	type TransactionValues,
	readTransactionValues,
	withFormFieldNames,
} from "@/lib/api/transaction-form";
import { deletedListUrl } from "@/lib/format/params";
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

/**
 * Elimina un gasto propio. Si la API responde 204 revalida lo que lo muestra (lista, inicio,
 * detalle y presupuesto) y redirige a la lista del mes del gasto con el aviso de eliminado,
 * reemplazando el detalle en el historial del navegador. Si el gasto ya no existe (404: ajeno,
 * inexistente o ya eliminado) o falla la comunicación, no redirige: devuelve el resultado para
 * que la pantalla lo explique.
 */
export async function deleteExpenseAction(expenseId: number, month: string): Promise<DeleteResult> {
	await requireSession();

	const result = await apiCall(
		(client) => client.DELETE("/api/v1/expenses/{expenseId}", { params: { path: { expenseId } } }),
		{ auth: true },
	);
	if (result.ok) {
		revalidatePath("/expenses");
		revalidatePath("/");
		revalidatePath(`/expenses/${expenseId}`);
		revalidatePath("/budget");
		redirect(deletedListUrl("/expenses", month), RedirectType.replace);
	}
	if (result.problem.kind === "not-found") {
		// Sin revalidar nada: tras una acción que revalida, Next vuelve a pintar la página actual, y el
		// detalle ya no existe (404): taparía el aviso de "ya no existe" con la pantalla de "No
		// encontrado". La lista se pide de nuevo al navegar a ella.
		return { status: "not-found" };
	}
	return { status: "error", message: result.problem.detail };
}
