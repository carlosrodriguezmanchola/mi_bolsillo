import { describe, expect, it } from "vitest";
import { validateLogin, validateRegister } from "@/lib/validation/auth";

const valido = { name: "Ana Pérez", email: "ana@correo.com", password: "ClaveSegura1" };

describe("validateRegister", () => {
	it("no devuelve errores con datos válidos", () => {
		expect(validateRegister(valido)).toEqual({});
	});

	it("name: 1 a 100 caracteres", () => {
		expect(validateRegister({ ...valido, name: "" }).name).toBe("El nombre es obligatorio.");
		expect(validateRegister({ ...valido, name: "   " }).name).toBe("El nombre es obligatorio.");
		expect(validateRegister({ ...valido, name: "a".repeat(101) }).name).toBe(
			"El nombre no puede superar 100 caracteres.",
		);
		expect(validateRegister({ ...valido, name: "a".repeat(100) }).name).toBeUndefined();
	});

	it("email: formato válido y hasta 150 caracteres", () => {
		expect(validateRegister({ ...valido, email: "" }).email).toBe("El email es obligatorio.");
		expect(validateRegister({ ...valido, email: "ana@" }).email).toBe("El email no tiene un formato válido.");
		expect(validateRegister({ ...valido, email: `${"a".repeat(145)}@c.com` }).email).toBe(
			"El email no puede superar 150 caracteres.",
		);
	});

	it("password: 8 a 72 caracteres y como máximo 72 bytes en UTF-8", () => {
		expect(validateRegister({ ...valido, password: "" }).password).toBe("La clave es obligatoria.");
		expect(validateRegister({ ...valido, password: "corta" }).password).toBe(
			"La clave debe tener entre 8 y 72 caracteres.",
		);
		expect(validateRegister({ ...valido, password: "a".repeat(73) }).password).toBe(
			"La clave debe tener entre 8 y 72 caracteres.",
		);
		expect(validateRegister({ ...valido, password: "ñ".repeat(40) }).password).toBe(
			"La clave no puede superar 72 bytes en UTF-8.",
		);
	});

	it("informa todos los campos con error a la vez", () => {
		expect(Object.keys(validateRegister({ name: "", email: "x", password: "" })).sort()).toEqual([
			"email",
			"name",
			"password",
		]);
	});
});

describe("validateLogin", () => {
	it("no devuelve errores con datos válidos", () => {
		expect(validateLogin({ email: "ana@correo.com", password: "x" })).toEqual({});
	});

	it("email válido hasta 150 y password no vacía", () => {
		expect(validateLogin({ email: "", password: "" })).toEqual({
			email: "El email es obligatorio.",
			password: "La clave es obligatoria.",
		});
		expect(validateLogin({ email: "ana@", password: "x" }).email).toBe("El email no tiene un formato válido.");
	});

	it("no exige el largo de la clave al iniciar sesión", () => {
		expect(validateLogin({ email: "ana@correo.com", password: "1" })).toEqual({});
	});
});
