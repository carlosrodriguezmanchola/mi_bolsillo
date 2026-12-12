import { type FieldErrors, checkEmail, checkPassword, checkText } from "./core";
import { LIMITS } from "./limits";

export interface RegisterInput {
	name: string;
	email: string;
	password: string;
}

export interface LoginInput {
	email: string;
	password: string;
}

function collect(entries: [string, string | null][]): FieldErrors {
	const errors: FieldErrors = {};
	for (const [field, message] of entries) {
		if (message) errors[field] = message;
	}
	return errors;
}

/** Reglas de `RegisterRequest` del contrato. */
export function validateRegister({ name, email, password }: RegisterInput): FieldErrors {
	return collect([
		["name", checkText(name, "El nombre", LIMITS.userName)],
		["email", checkEmail(email)],
		["password", checkPassword(password)],
	]);
}

/** Al iniciar sesión solo se exige que la clave no esté vacía (no su largo). */
export function validateLogin({ email, password }: LoginInput): FieldErrors {
	return collect([
		["email", checkEmail(email)],
		["password", password === "" ? "La clave es obligatoria." : null],
	]);
}
