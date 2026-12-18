// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { ErrorSummary } from "@/components/ui/error-summary";
import { Field, controlClass } from "@/components/ui/field";

describe("Field (spec 006)", () => {
	const dibujar = (error?: string) =>
		render(
			<Field id="nombre" label="Nombre" error={error}>
				{(control) => <input {...control} />}
			</Field>,
		);

	it("con error: el campo queda inválido y el mensaje lleva ícono, texto y rol de alerta", () => {
		const { container } = dibujar("Obligatorio");
		const campo = screen.getByLabelText("Nombre");
		expect(campo.getAttribute("aria-invalid")).toBe("true");
		const mensaje = screen.getByRole("alert");
		expect(mensaje.textContent).toBe("Obligatorio");
		expect(campo.getAttribute("aria-describedby")).toBe(mensaje.id);
		expect(container.querySelector("[role='alert'] svg[aria-hidden='true']")).not.toBeNull();
	});

	it("sin error: no hay mensaje ni ícono", () => {
		const { container } = dibujar();
		expect(screen.queryByRole("alert")).toBeNull();
		expect(container.querySelector("svg")).toBeNull();
	});

	it("los controles usan solo tokens: borde de alerta si es inválido y colores propios al deshabilitarse", () => {
		expect(controlClass).toContain("aria-[invalid=true]:border-alert-strong");
		expect(controlClass).toContain("disabled:bg-surface-muted");
		expect(controlClass).toContain("disabled:text-text-disabled");
		expect(controlClass).toContain("bg-surface");
		expect(controlClass).not.toContain("opacity");
	});
});

describe("ErrorSummary (spec 006)", () => {
	it("con errores muestra el título con ícono y la lista, con rol de alerta", () => {
		const { container } = render(<ErrorSummary errors={["Falta el nombre.", "Valor inválido."]} signal={1} />);
		const resumen = screen.getByRole("alert");
		expect(resumen.textContent).toContain("Revisa el formulario");
		expect(resumen.textContent).toContain("Falta el nombre.");
		expect(resumen.className).toContain("bg-alert-surface");
		expect(resumen.className).toContain("border-alert-strong");
		expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull();
	});

	it("sin errores no dibuja nada", () => {
		const { container } = render(<ErrorSummary errors={[]} signal={1} />);
		expect(container.innerHTML).toBe("");
	});
});

describe("Button (spec 006)", () => {
	it("la acción destructiva usa la variante de alerta con texto blanco y «secundario» es neutro", () => {
		render(
			<>
				<Button variant="danger">Eliminar</Button>
				<Button variant="secondary">Cancelar</Button>
				<Button>Guardar</Button>
			</>,
		);
		const peligro = screen.getByRole("button", { name: "Eliminar" });
		expect(peligro.className).toContain("bg-alert-strong");
		expect(peligro.className).toContain("text-on-primary");
		expect(peligro.className).toContain("hover:bg-alert-strong-hover");
		const secundario = screen.getByRole("button", { name: "Cancelar" });
		expect(secundario.className).toContain("bg-surface");
		expect(secundario.className).toContain("text-text");
		expect(secundario.className).not.toMatch(/alert|positive/);
		const primario = screen.getByRole("button", { name: "Guardar" });
		expect(primario.className).toContain("bg-primary");
		expect(primario.className).toContain("hover:bg-primary-hover");
	});

	it("deshabilitado usa colores propios, no opacidad", () => {
		render(<Button disabled>Guardar</Button>);
		const boton = screen.getByRole("button", { name: "Guardar" });
		expect((boton as HTMLButtonElement).disabled).toBe(true);
		expect(boton.className).toContain("disabled:bg-surface-muted");
		expect(boton.className).toContain("disabled:text-text-disabled");
		expect(boton.className).not.toContain("opacity");
	});
});
