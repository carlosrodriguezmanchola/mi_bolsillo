import { hasIcon } from "@/lib/icons/catalog";
import { type FieldErrors, checkText, parseMoney } from "./core";
import { LIMITS } from "./limits";

export type CategoryType = "INCOME" | "EXPENSE";

export interface CategoryInput {
	name: string;
	type: CategoryType;
	icon: string;
	/** Texto escrito; vacío = sin límite. */
	budgetLimit: string;
}

export interface CategoryValue {
	name: string;
	type: CategoryType;
	icon: string;
	budgetLimit: number | null;
}

const NOT_AVAILABLE = "El logo elegido no está disponible.";

/** Reglas de `CategoryCreateRequest` / `CategoryUpdateRequest` del contrato. */
export function validateCategory(input: CategoryInput): { errors: FieldErrors; value: CategoryValue | null } {
	const errors: FieldErrors = {};

	const nameError = checkText(input.name, "El nombre", LIMITS.categoryName);
	if (nameError) errors.name = nameError;

	if (input.type !== "INCOME" && input.type !== "EXPENSE") {
		errors.type = "Elige si es de ingreso o de gasto.";
	}

	if (input.icon === "") errors.icon = "Elige un logo.";
	else if (input.icon.length > LIMITS.icon || !hasIcon(input.icon)) errors.icon = NOT_AVAILABLE;

	// El límite solo existe en las categorías de gasto; vacío significa "sin límite".
	let budgetLimit: number | null = null;
	if (input.type === "EXPENSE" && input.budgetLimit.trim() !== "") {
		const money = parseMoney(input.budgetLimit);
		if (money.ok) budgetLimit = money.value;
		else errors.budgetLimit = money.message;
	}

	if (Object.keys(errors).length > 0) return { errors, value: null };
	return {
		errors,
		value: { name: input.name.trim(), type: input.type, icon: input.icon, budgetLimit },
	};
}

export interface SubcategoryInput {
	name: string;
	/** Vacío = sin logo. */
	icon: string;
}

/** Reglas de `SubcategoryRequest`: el logo es opcional. */
export function validateSubcategory(input: SubcategoryInput): {
	errors: FieldErrors;
	value: { name: string; icon: string | null } | null;
} {
	const errors: FieldErrors = {};

	const nameError = checkText(input.name, "El nombre", LIMITS.categoryName);
	if (nameError) errors.name = nameError;
	if (input.icon !== "" && (input.icon.length > LIMITS.icon || !hasIcon(input.icon))) {
		errors.icon = NOT_AVAILABLE;
	}

	if (Object.keys(errors).length > 0) return { errors, value: null };
	return { errors, value: { name: input.name.trim(), icon: input.icon === "" ? null : input.icon } };
}
