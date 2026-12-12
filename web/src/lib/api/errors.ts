/** Mensaje genérico cuando no hay respuesta útil del servidor. */
export const GENERIC_MESSAGE = "No pudimos comunicarnos con el servidor. Inténtalo de nuevo.";

/** Aviso extra cuando una creación agota el tiempo: puede haberse guardado. */
export const CREATE_TIMEOUT_HINT =
	"Antes de reintentar, revisa el historial: es posible que se haya guardado.";

export type ApiProblemKind =
	| "validation"
	| "business"
	| "conflict"
	| "not-found"
	| "unauthorized"
	| "unavailable"
	| "unknown";

export interface ApiProblem {
	kind: ApiProblemKind;
	/** Código HTTP, o `null` si no hubo respuesta. */
	status: number | null;
	/** `detail` de la API sin traducir, o el mensaje genérico en español. */
	detail: string;
	fields: { field: string; message: string }[];
}

export interface HttpFailure {
	status: number;
	body: unknown;
}

const KIND_BY_STATUS: Record<number, ApiProblemKind> = {
	400: "validation",
	401: "unauthorized",
	404: "not-found",
	409: "conflict",
	422: "business",
};

function isHttpFailure(value: unknown): value is HttpFailure {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof (value as HttpFailure).status === "number" &&
		"body" in value
	);
}

function readDetail(body: unknown): string | null {
	if (typeof body !== "object" || body === null) return null;
	const detail = (body as { detail?: unknown }).detail;
	return typeof detail === "string" && detail.trim() !== "" ? detail : null;
}

function readFields(body: unknown): ApiProblem["fields"] {
	if (typeof body !== "object" || body === null) return [];
	const errors = (body as { errors?: unknown }).errors;
	if (!Array.isArray(errors)) return [];
	return errors.flatMap((item) => {
		if (typeof item !== "object" || item === null) return [];
		const { field, message } = item as { field?: unknown; message?: unknown };
		return typeof field === "string" && typeof message === "string" ? [{ field, message }] : [];
	});
}

function isTimeout(error: unknown): boolean {
	return (
		typeof error === "object" &&
		error !== null &&
		((error as { name?: unknown }).name === "TimeoutError" ||
			(error as { name?: unknown }).name === "AbortError")
	);
}

/**
 * Normaliza un fallo de la API (respuesta HTTP no exitosa) o un error de red
 * (conexión caída, tiempo agotado) a un `ApiProblem`. Los mensajes de la API pasan sin traducir.
 */
export function toApiProblem(
	input: HttpFailure | unknown,
	options: { creating?: boolean } = {},
): ApiProblem {
	if (!isHttpFailure(input)) {
		const hint = options.creating && isTimeout(input) ? ` ${CREATE_TIMEOUT_HINT}` : "";
		return { kind: "unavailable", status: null, detail: `${GENERIC_MESSAGE}${hint}`, fields: [] };
	}

	const { status, body } = input;
	const detail = readDetail(body);

	if (status >= 500) {
		return { kind: "unavailable", status, detail: GENERIC_MESSAGE, fields: [] };
	}
	if (detail === null) {
		return { kind: "unknown", status, detail: GENERIC_MESSAGE, fields: [] };
	}
	return {
		kind: KIND_BY_STATUS[status] ?? "unknown",
		status,
		detail,
		fields: readFields(body),
	};
}
