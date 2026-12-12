"use server";

import { redirect } from "next/navigation";
import { apiCall } from "@/lib/api/client";
import { type FormState, initialFormState, problemToFormState } from "@/lib/api/form-state";
import { clearSessionCookies, setSessionCookies } from "@/lib/session/cookies";
import { safeNext } from "@/lib/session/safe-next";
import { validateLogin, validateRegister } from "@/lib/validation/auth";

export type RegisterValues = { name: string; email: string };
export type LoginValues = { email: string };

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

/** Pública. Valida de nuevo en el servidor aunque el cliente ya lo haya hecho. */
export async function registerAction(
	_previous: FormState<RegisterValues>,
	formData: FormData,
): Promise<FormState<RegisterValues>> {
	const input = { name: text(formData, "name").trim(), email: text(formData, "email").trim(), password: text(formData, "password") };
	const values = { name: input.name, email: input.email };

	const fieldErrors = validateRegister(input);
	if (Object.keys(fieldErrors).length > 0) {
		return { ...initialFormState(values), status: "error", fieldErrors };
	}

	const result = await apiCall((client) => client.POST("/api/v1/auth/register", { body: input }), {
		auth: false,
		creating: true,
	});
	if (!result.ok) {
		// Un conflicto (email ya registrado) se muestra junto al campo email.
		return problemToFormState(result.problem, values, ["name", "email", "password"], "email");
	}

	redirect("/login?registered=1");
}

/** Pública. `next` llega ya enlazado desde la página y se vuelve a validar aquí. */
export async function loginAction(
	next: string,
	_previous: FormState<LoginValues>,
	formData: FormData,
): Promise<FormState<LoginValues>> {
	const input = { email: text(formData, "email").trim(), password: text(formData, "password") };
	const values = { email: input.email };

	const fieldErrors = validateLogin(input);
	if (Object.keys(fieldErrors).length > 0) {
		return { ...initialFormState(values), status: "error", fieldErrors };
	}

	const result = await apiCall((client) => client.POST("/api/v1/auth/login", { body: input }), {
		auth: false,
	});
	if (!result.ok) {
		return problemToFormState(result.problem, values, ["email", "password"]);
	}

	await setSessionCookies(result.data);
	redirect(safeNext(next));
}

/** La API no tiene cierre de sesión: solo se borran las credenciales del navegador. */
export async function logoutAction(): Promise<void> {
	await clearSessionCookies();
	redirect("/login");
}
