import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "./cookie-options";
import { safeNext } from "./safe-next";

/** Hay credencial de renovación pero no se pudo renovar el acceso (red caída o error 5xx). */
export class SessionUnavailableError extends Error {
	constructor() {
		super("No pudimos renovar tu sesión. Inténtalo de nuevo.");
		this.name = "SessionUnavailableError";
	}
}

/** Ruta y consulta de la petición actual, escritas por el proxy en `x-mb-path`. */
async function currentPath(): Promise<string> {
	const store = await headers();
	return safeNext(store.get("x-mb-path"));
}

export function loginUrl(next: string, reason?: "expired"): string {
	const params = new URLSearchParams();
	if (reason) params.set("reason", reason);
	if (next !== "/") params.set("next", next);
	const query = params.toString();
	return query ? `/login?${query}` : "/login";
}

/** Redirige a iniciar sesión volviendo después a la pantalla actual. */
export async function redirectToLogin(reason?: "expired"): Promise<never> {
	redirect(loginUrl(await currentPath(), reason));
}

/**
 * Devuelve el token de acceso. Sin sesión redirige a `/login?next=…`. Si solo falta el acceso
 * pero hay credencial de renovación, no redirige (evita un bucle): lanza
 * `SessionUnavailableError` para que se muestre el estado de error con "Reintentar".
 */
export async function requireSession(): Promise<string> {
	const jar = await cookies();
	const token = jar.get(ACCESS_COOKIE)?.value;
	if (token) return token;
	if (jar.has(REFRESH_COOKIE)) throw new SessionUnavailableError();
	return redirectToLogin();
}

/** Variante para Route Handlers: responde `401` en JSON en vez de redirigir. */
export async function requireSessionForRoute(): Promise<{ token: string } | { response: Response }> {
	const jar = await cookies();
	const token = jar.get(ACCESS_COOKIE)?.value;
	if (token) return { token };
	return {
		response: Response.json(
			{ detail: "Tu sesión no está activa. Inicia sesión de nuevo." },
			{ status: 401, headers: { "Cache-Control": "no-store" } },
		),
	};
}
