// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InlineError } from "@/components/ui/inline-error";

describe("InlineError", () => {
	it("muestra el mensaje con ícono y no depende solo del color", () => {
		const { container } = render(<InlineError id="nombre-error">Falta el nombre.</InlineError>);
		const mensaje = screen.getByRole("alert");
		expect(mensaje.textContent).toBe("Falta el nombre.");
		expect(mensaje.id).toBe("nombre-error");
		expect(mensaje.className).toContain("text-alert-strong");
		expect(mensaje.className).toContain("font-medium");
		expect(container.querySelector("svg[aria-hidden='true']")).not.toBeNull();
	});
});
