"use client";

import dynamic from "next/dynamic";
import { useActionState, useId, useRef, useState } from "react";
import { createCategoryAction, updateCategoryAction } from "@/actions/categories";
import type { CategoryValues } from "@/actions/categories";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/components/ui/inline-error";
import { Field, controlClass } from "@/components/ui/field";
import { initialFormState } from "@/lib/api/form-state";
import { type CategoryType, validateCategory } from "@/lib/validation/category";
import type { FieldErrors } from "@/lib/validation/core";
import { useFocusFirstInvalid } from "./use-focus-first-invalid";

// El selector es pesado (catálogo de íconos): se carga solo en las pantallas que lo usan.
const IconPicker = dynamic(() => import("./icon-picker").then((module) => module.IconPicker), {
	loading: () => <p className="text-sm text-text-muted">Cargando logos…</p>,
});

const TYPE_LABEL: Record<CategoryType, string> = { INCOME: "Ingreso", EXPENSE: "Gasto" };

type Props =
	| { mode: "create" }
	| {
			mode: "edit";
			categoryId: number;
			initial: { name: string; type: CategoryType; icon: string; budgetLimit: number | null };
	  };

export function CategoryForm(props: Props) {
	const uid = useId();
	const initialValues: CategoryValues =
		props.mode === "edit"
			? {
					name: props.initial.name,
					type: props.initial.type,
					icon: props.initial.icon,
					budgetLimit: props.initial.budgetLimit === null ? "" : String(props.initial.budgetLimit),
				}
			: { name: "", type: "EXPENSE", icon: "", budgetLimit: "" };

	const action =
		props.mode === "edit"
			? updateCategoryAction.bind(null, props.categoryId, props.initial.type)
			: createCategoryAction;
	const [state, formAction, pending] = useActionState(action, initialFormState(initialValues));
	const [type, setType] = useState<CategoryType>(initialValues.type);
	const [localErrors, setLocalErrors] = useState<FieldErrors>({});
	const formRef = useRef<HTMLFormElement>(null);
	useFocusFirstInvalid(formRef, localErrors, state);

	const hasLocalErrors = Object.keys(localErrors).length > 0;
	const errorOf = (field: string) => (hasLocalErrors ? localErrors[field] : state.fieldErrors[field]);

	return (
		<form
			ref={formRef}
			action={formAction}
			noValidate
			onSubmit={(event) => {
				const data = new FormData(event.currentTarget);
				const { errors } = validateCategory({
					name: String(data.get("name") ?? ""),
					type,
					icon: String(data.get("icon") ?? ""),
					budgetLimit: String(data.get("budgetLimit") ?? ""),
				});
				setLocalErrors(errors);
				if (Object.keys(errors).length > 0) event.preventDefault();
			}}
			className="flex w-full max-w-xl flex-col gap-5"
		>
			{state.status === "success" ? (
				<Alert variant="success" dismissible>
					Guardado.
				</Alert>
			) : null}
			{state.formError ? <Alert variant="error">{state.formError}</Alert> : null}

			<Field id={`${uid}-name`} label="Nombre" error={errorOf("name")} required>
				{(control) => (
					<input
						{...control}
						name="name"
						type="text"
						defaultValue={state.values.name}
						className={controlClass}
					/>
				)}
			</Field>

			{props.mode === "create" ? (
				<fieldset className="flex flex-col gap-2">
					<legend className="text-sm font-medium">Tipo</legend>
					<div className="flex gap-4">
						{(Object.keys(TYPE_LABEL) as CategoryType[]).map((option) => (
							<label key={option} className="inline-flex min-h-11 items-center gap-2">
								<input
									type="radio"
									name="type"
									value={option}
									checked={type === option}
									onChange={() => setType(option)}
								/>
								{TYPE_LABEL[option]}
							</label>
						))}
					</div>
					{errorOf("type") ? (
						<InlineError>{errorOf("type")}</InlineError>
					) : null}
				</fieldset>
			) : (
				// El tipo no se puede cambiar después de crear la categoría.
				<p className="text-sm">
					<span className="font-medium">Tipo: </span>
					<span>{TYPE_LABEL[props.initial.type]}</span>
				</p>
			)}

			<div className="flex flex-col gap-1.5">
				<span className="text-sm font-medium">
					Logo <span className="text-text-muted">(obligatorio)</span>
				</span>
				<IconPicker name="icon" label="Logo" defaultValue={state.values.icon} error={errorOf("icon")} />
			</div>

			{type === "EXPENSE" ? (
				<Field
					id={`${uid}-budgetLimit`}
					label="Límite de presupuesto"
					hint="Opcional. Déjalo vacío si no quieres un límite."
					error={errorOf("budgetLimit")}
				>
					{(control) => (
						<input
							{...control}
							name="budgetLimit"
							type="text"
							inputMode="decimal"
							defaultValue={state.values.budgetLimit}
							className={controlClass}
						/>
					)}
				</Field>
			) : null}

			<Button type="submit" pending={pending} pendingLabel="Guardando…">
				Guardar
			</Button>
		</form>
	);
}
