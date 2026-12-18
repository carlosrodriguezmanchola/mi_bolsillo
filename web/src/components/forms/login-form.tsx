"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { loginAction } from "@/actions/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, controlClass } from "@/components/ui/field";
import { initialFormState } from "@/lib/api/form-state";
import type { FieldErrors } from "@/lib/validation/core";
import { validateLogin } from "@/lib/validation/auth";
import { useFocusFirstInvalid } from "./use-focus-first-invalid";

export function LoginForm({
	next,
	registered,
	expired,
}: {
	/** Ruta de regreso ya validada con `safeNext`. */
	next: string;
	registered: boolean;
	expired: boolean;
}) {
	const uid = useId();
	const [state, formAction, pending] = useActionState(
		loginAction.bind(null, next),
		initialFormState({ email: "" }),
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
				const errors = validateLogin({
					email: String(data.get("email") ?? "").trim(),
					password: String(data.get("password") ?? ""),
				});
				setLocalErrors(errors);
				// Con errores no se llama a la acción: no hace falta ir al servidor.
				if (Object.keys(errors).length > 0) event.preventDefault();
			}}
			className="flex w-full max-w-md flex-col gap-5"
		>
			<h1 className="text-2xl font-semibold">Iniciar sesión</h1>

			{registered ? (
				<Alert variant="success" dismissible>
					Tu cuenta fue creada. Inicia sesión para continuar.
				</Alert>
			) : null}
			{expired ? (
				<Alert variant="warning">Tu sesión venció. Vuelve a iniciar sesión para continuar.</Alert>
			) : null}
			{state.formError ? <Alert variant="error">{state.formError}</Alert> : null}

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
			<Field id={`${uid}-password`} label="Clave" error={errorOf("password")} required>
				{(control) => (
					<input
						{...control}
						name="password"
						type="password"
						autoComplete="current-password"
						className={controlClass}
					/>
				)}
			</Field>

			<Button type="submit" pending={pending} pendingLabel="Ingresando…">
				Ingresar
			</Button>
			<p className="text-sm text-text-muted">
				¿No tienes cuenta?{" "}
				<Link href="/register" className="font-medium text-primary underline">
					Crear cuenta
				</Link>
			</p>
		</form>
	);
}
