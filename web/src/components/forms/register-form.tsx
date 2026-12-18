"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { registerAction } from "@/actions/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, controlClass } from "@/components/ui/field";
import { initialFormState } from "@/lib/api/form-state";
import { validateRegister } from "@/lib/validation/auth";
import type { FieldErrors } from "@/lib/validation/core";
import { useFocusFirstInvalid } from "./use-focus-first-invalid";

export function RegisterForm() {
	const uid = useId();
	const [state, formAction, pending] = useActionState(
		registerAction,
		initialFormState({ name: "", email: "" }),
	);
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
				const errors = validateRegister({
					name: String(data.get("name") ?? "").trim(),
					email: String(data.get("email") ?? "").trim(),
					password: String(data.get("password") ?? ""),
				});
				setLocalErrors(errors);
				if (Object.keys(errors).length > 0) event.preventDefault();
			}}
			className="flex w-full max-w-md flex-col gap-5"
		>
			<h1 className="text-2xl font-semibold">Crear cuenta</h1>

			{state.formError ? <Alert variant="error">{state.formError}</Alert> : null}

			<Field id={`${uid}-name`} label="Nombre" error={errorOf("name")} required>
				{(control) => (
					<input
						{...control}
						name="name"
						type="text"
						autoComplete="name"
						defaultValue={state.values.name}
						className={controlClass}
					/>
				)}
			</Field>
			<Field id={`${uid}-email`} label="Email" error={errorOf("email")} required>
				{(control) => (
					<input
						{...control}
						name="email"
						type="email"
						autoComplete="email"
						defaultValue={state.values.email}
						className={controlClass}
					/>
				)}
			</Field>
			<Field
				id={`${uid}-password`}
				label="Clave"
				hint="Usa entre 8 y 72 caracteres."
				error={errorOf("password")}
				required
			>
				{(control) => (
					<input
						{...control}
						name="password"
						type="password"
						autoComplete="new-password"
						className={controlClass}
					/>
				)}
			</Field>

			<Button type="submit" pending={pending} pendingLabel="Creando cuenta…">
				Crear cuenta
			</Button>
			<p className="text-sm text-text-muted">
				¿Ya tienes cuenta?{" "}
				<Link href="/login" className="font-medium text-primary underline">
					Iniciar sesión
				</Link>
			</p>
		</form>
	);
}
