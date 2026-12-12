import type { components } from "@api-client/schema";
import type { ApiProblem } from "./errors";

export type BudgetStatus = components["schemas"]["BudgetStatus"];

/** Estado de un formulario que usa una Server Action con `useActionState`. */
export interface FormState<TValues, TResult = unknown> {
	status: "idle" | "success" | "error";
	/** Lo enviado, para volver a rellenar el formulario (React 19 lo reinicia). */
	values: TValues;
	fieldErrors: Record<string, string>;
	formError: string | null;
	/** Recurso guardado, para el panel de confirmación. */
	result: TResult | null;
	/** Solo gastos con límite de presupuesto. */
	budget: BudgetStatus | null;
}

export function initialFormState<TValues, TResult = unknown>(
	values: TValues,
): FormState<TValues, TResult> {
	return { status: "idle", values, fieldErrors: {}, formError: null, result: null, budget: null };
}

/**
 * Convierte un `ApiProblem` en estado de formulario. Cada `errors[].field` va a su campo si el
 * formulario lo tiene; el resto va a `formError`. Un conflicto sin campos se asigna a
 * `conflictField` (por ejemplo `name`) si el formulario lo tiene.
 */
export function problemToFormState<TValues, TResult = unknown>(
	problem: ApiProblem,
	values: TValues,
	knownFields: readonly string[],
	conflictField?: string,
): FormState<TValues, TResult> {
	const fieldErrors: Record<string, string> = {};
	const leftovers: string[] = [];

	for (const { field, message } of problem.fields) {
		if (knownFields.includes(field)) {
			fieldErrors[field] ??= message;
		} else {
			leftovers.push(message);
		}
	}

	let formError: string | null = leftovers.length > 0 ? leftovers.join(" ") : null;
	if (problem.fields.length === 0) {
		if (problem.kind === "conflict" && conflictField && knownFields.includes(conflictField)) {
			fieldErrors[conflictField] = problem.detail;
		} else {
			formError = problem.detail;
		}
	}

	return { status: "error", values, fieldErrors, formError, result: null, budget: null };
}
