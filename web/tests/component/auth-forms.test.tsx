// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initialFormState } from "@/lib/api/form-state";

const loginAction = vi.fn();
const registerAction = vi.fn();
vi.mock("@/actions/auth", () => ({
	loginAction: (...args: unknown[]) => loginAction(...args),
	registerAction: (...args: unknown[]) => registerAction(...args),
}));

import { LoginForm } from "@/components/forms/login-form";
import { RegisterForm } from "@/components/forms/register-form";

beforeEach(() => {
	loginAction.mockReset();
	registerAction.mockReset();
});

const escribir = (etiqueta: string | RegExp, valor: string) =>
	fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });

describe("LoginForm", () => {
	const props = { next: "/", registered: false, expired: false };

	it("tiene título, botón y campos sin validación del navegador; la clave va oculta", () => {
		const { container } = render(<LoginForm {...props} />);
		expect(screen.getByRole("heading", { name: "Iniciar sesión" })).toBeTruthy();
		expect(screen.getByRole("button", { name: "Ingresar" })).toBeTruthy();
		expect(container.querySelector("form")?.hasAttribute("novalidate")).toBe(true);
		expect((screen.getByLabelText(/Clave/) as HTMLInputElement).type).toBe("password");
	});

	it("al enviar vacío muestra errores en español junto al campo, enfoca el primero y no llama a la acción", async () => {
		render(<LoginForm {...props} />);
		fireEvent.submit(screen.getByRole("button", { name: "Ingresar" }).closest("form")!);

		expect((await screen.findAllByText("El email es obligatorio.")).length).toBeGreaterThan(0);
		expect(screen.getByText("La clave es obligatoria.")).toBeTruthy();
		const email = screen.getByLabelText(/Email/) as HTMLInputElement;
		expect(email.getAttribute("aria-invalid")).toBe("true");
		expect(email.getAttribute("aria-describedby")).toBeTruthy();
		await waitFor(() => expect(document.activeElement).toBe(email));
		expect(loginAction).not.toHaveBeenCalled();
	});

	it("muestra el mensaje de la API sin traducir y conserva el email, pero no la clave", async () => {
		loginAction.mockResolvedValue({
			...initialFormState({ email: "ana@correo.com" }),
			status: "error",
			formError: "Email o clave incorrectos.",
		});
		render(<LoginForm {...props} />);
		escribir(/Email/, "ana@correo.com");
		escribir(/Clave/, "ClaveSegura1");
		fireEvent.submit(screen.getByRole("button", { name: "Ingresar" }).closest("form")!);

		expect(await screen.findByText("Email o clave incorrectos.")).toBeTruthy();
		expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe("ana@correo.com");
		expect((screen.getByLabelText(/Clave/) as HTMLInputElement).value).toBe("");
	});

	it("deshabilita el botón mientras envía", async () => {
		let terminar: (valor: unknown) => void = () => {};
		loginAction.mockReturnValue(new Promise((resolver) => (terminar = resolver)));
		render(<LoginForm {...props} />);
		escribir(/Email/, "ana@correo.com");
		escribir(/Clave/, "ClaveSegura1");
		fireEvent.submit(screen.getByRole("button", { name: "Ingresar" }).closest("form")!);

		const boton = await screen.findByRole("button", { name: /Ingresando/ });
		expect((boton as HTMLButtonElement).disabled).toBe(true);
		terminar(initialFormState({ email: "ana@correo.com" }));
	});

	it("muestra el aviso de cuenta creada y el de sesión vencida", () => {
		const { rerender } = render(<LoginForm {...props} registered />);
		expect(screen.getByText(/cuenta fue creada/i)).toBeTruthy();
		rerender(<LoginForm {...props} expired />);
		expect(screen.getByText(/vuelve a iniciar sesión/i)).toBeTruthy();
	});
});

describe("RegisterForm", () => {
	it("indica los límites de la clave y usa noValidate", () => {
		const { container } = render(<RegisterForm />);
		expect(container.querySelector("form")?.hasAttribute("novalidate")).toBe(true);
		expect(screen.getByText(/entre 8 y 72 caracteres/)).toBeTruthy();
		expect((screen.getByLabelText(/Clave/) as HTMLInputElement).type).toBe("password");
	});

	it("valida en el cliente con los mensajes en español y enfoca el primer campo con error", async () => {
		render(<RegisterForm />);
		escribir(/Nombre/, "Ana");
		escribir(/Email/, "ana@");
		escribir(/Clave/, "corta");
		fireEvent.submit(screen.getByRole("button", { name: "Crear cuenta" }).closest("form")!);

		expect(await screen.findByText("El email no tiene un formato válido.")).toBeTruthy();
		expect(screen.getByText("La clave debe tener entre 8 y 72 caracteres.")).toBeTruthy();
		await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/Email/)));
		expect(registerAction).not.toHaveBeenCalled();
	});

	it("muestra el error de la API junto al campo y conserva lo escrito salvo la clave", async () => {
		registerAction.mockResolvedValue({
			...initialFormState({ name: "Ana", email: "ana@correo.com" }),
			status: "error",
			fieldErrors: { email: "El email ya está registrado." },
		});
		render(<RegisterForm />);
		escribir(/Nombre/, "Ana");
		escribir(/Email/, "ana@correo.com");
		escribir(/Clave/, "ClaveSegura1");
		fireEvent.submit(screen.getByRole("button", { name: "Crear cuenta" }).closest("form")!);

		expect(await screen.findByText("El email ya está registrado.")).toBeTruthy();
		expect((screen.getByLabelText(/Nombre/) as HTMLInputElement).value).toBe("Ana");
		expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe("ana@correo.com");
		expect((screen.getByLabelText(/Clave/) as HTMLInputElement).value).toBe("");
	});
});
