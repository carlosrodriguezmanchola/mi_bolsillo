// Sin "server-only": también lo usa el proxy.

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const AUTH_ROUTES = /^\/(login|register)/;

/**
 * Valida la ruta a la que se vuelve después de iniciar sesión. Solo acepta rutas internas;
 * en cualquier otro caso devuelve `/` (evita redirecciones abiertas).
 */
export function safeNext(value: unknown): string {
	if (typeof value !== "string") return "/";
	if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
	if (CONTROL_CHARS.test(value) || value.includes("\\")) return "/";

	const path = value.split(/[?#]/, 1)[0];
	const firstSegment = path.slice(1).split("/", 1)[0];
	if (firstSegment.includes(":")) return "/";
	if (AUTH_ROUTES.test(path)) return "/";

	return value;
}
