"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { apiCall } from "@/lib/api/client";
import { type FormState, initialFormState, problemToFormState } from "@/lib/api/form-state";
import { requireSession } from "@/lib/session/require-session";
import { validateSubcategory } from "@/lib/validation/category";

export type SubcategoryValues = { name: string; icon: string };

const FIELDS = ["name", "icon"] as const;
const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

export async function createSubcategoryAction(
	categoryId: number,
	_previous: FormState<SubcategoryValues>,
	formData: FormData,
): Promise<FormState<SubcategoryValues>> {
	await requireSession();
	const values = { name: text(formData, "name").trim(), icon: text(formData, "icon") };

	const { errors, value } = validateSubcategory(values);
	if (!value) return { ...initialFormState(values), status: "error", fieldErrors: errors };

	const result = await apiCall(
		(client) =>
			client.POST("/api/v1/categories/{categoryId}/subcategories", {
				params: { path: { categoryId } },
				body: value,
			}),
		{ auth: true, creating: true },
	);
	if (!result.ok) return problemToFormState(result.problem, values, FIELDS, "name");

	revalidatePath(`/categories/${categoryId}`);
	redirect(`/categories/${categoryId}?created=1`);
}

/** `PUT` con `icon` siempre enviado: `null` si se eligió "Sin logo". */
export async function updateSubcategoryAction(
	categoryId: number,
	subcategoryId: number,
	_previous: FormState<SubcategoryValues>,
	formData: FormData,
): Promise<FormState<SubcategoryValues>> {
	await requireSession();
	const values = { name: text(formData, "name").trim(), icon: text(formData, "icon") };

	const { errors, value } = validateSubcategory(values);
	if (!value) return { ...initialFormState(values), status: "error", fieldErrors: errors };

	const result = await apiCall(
		(client) =>
			client.PUT("/api/v1/categories/{categoryId}/subcategories/{subcategoryId}", {
				params: { path: { categoryId, subcategoryId } },
				body: value,
			}),
		{ auth: true },
	);
	if (!result.ok) return problemToFormState(result.problem, values, FIELDS, "name");

	revalidatePath(`/categories/${categoryId}`);
	return { ...initialFormState(values), status: "success", result: result.data };
}
