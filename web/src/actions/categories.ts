"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { apiCall } from "@/lib/api/client";
import { type FormState, initialFormState, problemToFormState } from "@/lib/api/form-state";
import { requireSession } from "@/lib/session/require-session";
import { type CategoryType, validateCategory } from "@/lib/validation/category";

export type CategoryValues = { name: string; type: CategoryType; icon: string; budgetLimit: string };

const FIELDS = ["name", "type", "icon", "budgetLimit"] as const;
const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

function read(formData: FormData, type: CategoryType): CategoryValues {
	return {
		name: text(formData, "name").trim(),
		type,
		icon: text(formData, "icon"),
		budgetLimit: text(formData, "budgetLimit").trim(),
	};
}

export async function createCategoryAction(
	_previous: FormState<CategoryValues>,
	formData: FormData,
): Promise<FormState<CategoryValues>> {
	await requireSession();
	const type = text(formData, "type") as CategoryType;
	const values = read(formData, type);

	const { errors, value } = validateCategory(values);
	if (!value) return { ...initialFormState(values), status: "error", fieldErrors: errors };

	const result = await apiCall(
		(client) => client.POST("/api/v1/categories", { body: value }),
		{ auth: true, creating: true },
	);
	if (!result.ok) return problemToFormState(result.problem, values, FIELDS, "name");

	revalidatePath("/categories");
	redirect("/categories?created=1");
}

/**
 * `PUT` con el cuerpo completo: `budgetLimit` se envía siempre (número o `null`) porque un
 * campo omitido borraría el límite. El tipo no se edita; llega enlazado desde la pantalla.
 */
export async function updateCategoryAction(
	categoryId: number,
	type: CategoryType,
	_previous: FormState<CategoryValues>,
	formData: FormData,
): Promise<FormState<CategoryValues>> {
	await requireSession();
	const values = read(formData, type);

	const { errors, value } = validateCategory(values);
	if (!value) return { ...initialFormState(values), status: "error", fieldErrors: errors };

	const result = await apiCall(
		(client) =>
			client.PUT("/api/v1/categories/{categoryId}", {
				params: { path: { categoryId } },
				body: { name: value.name, icon: value.icon, budgetLimit: value.budgetLimit },
			}),
		{ auth: true },
	);
	if (!result.ok) return problemToFormState(result.problem, values, FIELDS, "name");

	revalidatePath("/categories");
	revalidatePath(`/categories/${categoryId}`);
	revalidatePath("/budget");
	return { ...initialFormState(values), status: "success", result: result.data };
}
