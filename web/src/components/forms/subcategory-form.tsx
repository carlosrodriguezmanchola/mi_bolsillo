"use client";

import dynamic from "next/dynamic";
import { useActionState, useId, useRef, useState } from "react";
import type { SubcategoryValues } from "@/actions/subcategories";
import { createSubcategoryAction, updateSubcategoryAction } from "@/actions/subcategories";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, controlClass } from "@/components/ui/field";
import { initialFormState } from "@/lib/api/form-state";
import { validateSubcategory } from "@/lib/validation/category";
import type { FieldErrors } from "@/lib/validation/core";
import { useFocusFirstInvalid } from "./use-focus-first-invalid";

const IconPicker = dynamic(() => import("./icon-picker").then((module) => module.IconPicker), {
	loading: () => <p className="text-sm text-text-muted">Cargando logos…</p>,
});

type Props =
	| { mode: "create"; categoryId: number }
	| {
			mode: "edit";
			categoryId: number;
			subcategoryId: number;
			initial: { name: string; icon: string | null };
	  };

export function SubcategoryForm(props: Props) {
	const uid = useId();
	const initialValues: SubcategoryValues =
		props.mode === "edit"
			? { name: props.initial.name, icon: props.initial.icon ?? "" }
			: { name: "", icon: "" };

	const action =
		props.mode === "edit"
			? updateSubcategoryAction.bind(null, props.categoryId, props.subcategoryId)
			: createSubcategoryAction.bind(null, props.categoryId);
	const [state, formAction, pending] = useActionState(action, initialFormState(initialValues));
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
				const { errors } = validateSubcategory({
					name: String(data.get("name") ?? ""),
					icon: String(data.get("icon") ?? ""),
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

			<div className="flex flex-col gap-1.5">
				<span className="text-sm font-medium">
					Logo <span className="text-text-muted">(opcional)</span>
				</span>
				<IconPicker
					name="icon"
					label="Logo"
					defaultValue={state.values.icon}
					optional
					error={errorOf("icon")}
				/>
			</div>

			<Button type="submit" pending={pending} pendingLabel="Guardando…">
				Guardar
			</Button>
		</form>
	);
}
