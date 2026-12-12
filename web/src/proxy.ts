import { type NextRequest, NextResponse } from "next/server";
import { getApiBaseUrl } from "@/lib/api/config";
import { ACCESS_COOKIE, REFRESH_COOKIE, accessCookieOptions } from "@/lib/session/cookie-options";
import { safeNext } from "@/lib/session/safe-next";

// Proxy de Next 16 (antes "middleware"): renueva el acceso y protege las rutas privadas.
// Reglas completas en specs/003-web-screens/research.md R3 y contracts/routes.md.

/** Tiempo máximo de la llamada de renovación: es lo único lento que hace el proxy. */
const REFRESH_TIMEOUT_MS = 5_000;
const PUBLIC_ROUTES = new Set(["/login", "/register"]);
const PATH_HEADER = "x-mb-path";

export const config = {
	// Sin estáticos (`_next/static`, `_next/image`), favicon ni archivos con extensión.
	matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.[^/]+$).*)"],
};

function redirectTo(request: NextRequest, path: string): NextResponse {
	return NextResponse.redirect(new URL(path, request.url), 303);
}

function loginPath(next: string, reason?: "expired"): string {
	const params = new URLSearchParams();
	if (reason) params.set("reason", reason);
	const safe = safeNext(next);
	if (safe !== "/") params.set("next", safe);
	const query = params.toString();
	return query ? `/login?${query}` : "/login";
}

function unauthorizedJson(): NextResponse {
	return NextResponse.json(
		{ detail: "Tu sesión no está activa. Inicia sesión de nuevo." },
		{ status: 401, headers: { "Cache-Control": "no-store" } },
	);
}

function clearSession(response: NextResponse): NextResponse {
	response.cookies.delete(ACCESS_COOKIE);
	response.cookies.delete(REFRESH_COOKIE);
	return response;
}

/** Cabecera `cookie` sin una cookie dada. */
function withoutCookie(header: string, name: string): string {
	return header
		.split(";")
		.map((part) => part.trim())
		.filter((part) => part !== "" && !part.startsWith(`${name}=`))
		.join("; ");
}

type Renewal =
	| { kind: "renewed"; accessToken: string; expiresIn: number }
	| { kind: "rejected" }
	| { kind: "unavailable" };

async function renewAccess(refreshToken: string): Promise<Renewal> {
	try {
		const response = await fetch(`${getApiBaseUrl()}/api/v1/auth/refresh`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ refreshToken }),
			signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
			cache: "no-store",
		});
		if (response.status === 401) return { kind: "rejected" };
		if (!response.ok) return { kind: "unavailable" };

		const body = (await response.json()) as { accessToken?: unknown; accessTokenExpiresIn?: unknown };
		if (typeof body.accessToken !== "string" || typeof body.accessTokenExpiresIn !== "number") {
			return { kind: "unavailable" };
		}
		return { kind: "renewed", accessToken: body.accessToken, expiresIn: body.accessTokenExpiresIn };
	} catch {
		return { kind: "unavailable" };
	}
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
	const { pathname, search } = request.nextUrl;
	const isAction = request.headers.has("next-action");
	const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
	const hasAccess = request.cookies.has(ACCESS_COOKIE);

	// Rutas públicas.
	if (PUBLIC_ROUTES.has(pathname)) {
		// Un envío de formulario decide por sí mismo: ni se redirige ni se tocan las cookies.
		if (isAction) return NextResponse.next();
		if (pathname === "/login" && request.method === "GET" && request.nextUrl.searchParams.get("reason") === "expired") {
			return clearSession(NextResponse.next());
		}
		if (refreshToken) return redirectTo(request, "/");
		return NextResponse.next();
	}

	// Todo lo demás es privado.
	const isApi = pathname.startsWith("/api/");
	const currentPath = `${pathname}${search}`;
	const requestHeaders = new Headers(request.headers);
	// Siempre se sobrescribe: nunca se confía en la que traiga el cliente.
	requestHeaders.set(PATH_HEADER, currentPath);

	if (!refreshToken) {
		if (isAction) return NextResponse.next({ request: { headers: requestHeaders } });
		if (isApi) return unauthorizedJson();
		return redirectTo(request, loginPath(currentPath));
	}

	if (hasAccess) return NextResponse.next({ request: { headers: requestHeaders } });

	const renewal = await renewAccess(refreshToken);

	if (renewal.kind === "renewed") {
		// El acceso nuevo viaja en la cabecera `cookie` para que `cookies()` lo vea en esta misma
		// petición (incluido el POST de una Server Action) y en la respuesta para el navegador.
		const cookieHeader = requestHeaders.get("cookie") ?? "";
		requestHeaders.set("cookie", `${cookieHeader}; ${ACCESS_COOKIE}=${renewal.accessToken}`.replace(/^; /, ""));
		const response = NextResponse.next({ request: { headers: requestHeaders } });
		response.cookies.set(ACCESS_COOKIE, renewal.accessToken, accessCookieOptions(renewal.expiresIn));
		return response;
	}

	if (renewal.kind === "rejected") {
		if (isApi) return unauthorizedJson();
		if (isAction) {
			// No se puede redirigir un POST de acción: se quita la renovación y la propia acción
			// (requireSession) redirige a iniciar sesión.
			requestHeaders.set("cookie", withoutCookie(requestHeaders.get("cookie") ?? "", REFRESH_COOKIE));
			return clearSession(NextResponse.next({ request: { headers: requestHeaders } }));
		}
		return redirectTo(request, loginPath(currentPath, "expired"));
	}

	// Red caída o error 5xx: no se cierra la sesión; la página muestra el error con "Reintentar".
	return NextResponse.next({ request: { headers: requestHeaders } });
}
