import { describe, expect, it } from "vitest";
import {
	CREATE_TIMEOUT_HINT,
	GENERIC_MESSAGE,
	toApiProblem,
} from "@/lib/api/errors";

const problema = (status: number, extra: object = {}) => ({
	type: "about:blank",
	title: "x",
	status,
	detail: "Mensaje de la API.",
	instance: "/api/v1/x",
	...extra,
});

describe("toApiProblem", () => {
	it("400 es validation y conserva los errores por campo sin traducirlos", () => {
		const p = toApiProblem({
			status: 400,
			body: problema(400, {
				errors: [{ field: "email", message: "El email no tiene un formato válido." }],
			}),
		});
		expect(p.kind).toBe("validation");
		expect(p.status).toBe(400);
		expect(p.detail).toBe("Mensaje de la API.");
		expect(p.fields).toEqual([
			{ field: "email", message: "El email no tiene un formato válido." },
		]);
	});

	it.each([
		[401, "unauthorized"],
		[404, "not-found"],
		[409, "conflict"],
		[422, "business"],
	] as const)("%i es %s con el detalle de la API", (status, kind) => {
		const p = toApiProblem({ status, body: problema(status) });
		expect(p.kind).toBe(kind);
		expect(p.detail).toBe("Mensaje de la API.");
		expect(p.fields).toEqual([]);
	});

	it("5xx usa el mensaje genérico en español y no filtra detalles", () => {
		const p = toApiProblem({ status: 500, body: problema(500, { detail: "NullPointerException" }) });
		expect(p.kind).toBe("unavailable");
		expect(p.detail).toBe(GENERIC_MESSAGE);
	});

	it("un cuerpo que no es ProblemDetail usa el mensaje genérico", () => {
		const p = toApiProblem({ status: 400, body: "<html>Bad Gateway</html>" });
		expect(p.kind).toBe("unknown");
		expect(p.detail).toBe(GENERIC_MESSAGE);
		expect(p.fields).toEqual([]);
	});

	it("red caída o tiempo agotado son unavailable", () => {
		expect(toApiProblem(new TypeError("fetch failed")).kind).toBe("unavailable");
		const timeout = new DOMException("The operation timed out.", "TimeoutError");
		const p = toApiProblem(timeout);
		expect(p.kind).toBe("unavailable");
		expect(p.status).toBeNull();
		expect(p.detail).toBe(GENERIC_MESSAGE);
	});

	it("una creación que agota el tiempo avisa de revisar el historial", () => {
		const p = toApiProblem(new DOMException("t", "TimeoutError"), { creating: true });
		expect(p.detail).toBe(`${GENERIC_MESSAGE} ${CREATE_TIMEOUT_HINT}`);
		expect(CREATE_TIMEOUT_HINT).toBe(
			"Antes de reintentar, revisa el historial: es posible que se haya guardado.",
		);
	});
});
