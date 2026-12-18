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

/**
 * Elimina un ingreso propio. Si la API responde 204 revalida lo que lo muestra (lista, inicio y
 * detalle) y redirige a la lista del mes del ingreso con el aviso de eliminado, reemplazando el
 * detalle en el historial del navegador. Si el ingreso ya no existe (404: ajeno, inexistente o ya
 * eliminado) o falla la comunicación, no redirige: devuelve el resultado para que la pantalla lo
 * explique.
 */
export async function deleteIncomeAction(incomeId: number, month: string): Promise<DeleteResult> {
	await requireSession();

	const result = await apiCall(
		(client) => client.DELETE("/api/v1/incomes/{incomeId}", { params: { path: { incomeId } } }),
		{ auth: true },
	);
	if (result.ok) {
		revalidatePath("/incomes");
		revalidatePath("/");
		revalidatePath(`/incomes/${incomeId}`);
		redirect(deletedListUrl("/incomes", month), RedirectType.replace);
	}
	if (result.problem.kind === "not-found") {
		// Sin revalidar nada: tras una acción que revalida, Next vuelve a pintar la página actual, y el
		// detalle ya no existe (404): taparía el aviso de "ya no existe" con la pantalla de "No
		// encontrado". La lista se pide de nuevo al navegar a ella.
		return { status: "not-found" };
	}
	return { status: "error", message: result.problem.detail };
}
