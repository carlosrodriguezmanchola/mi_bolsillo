import "server-only";
import type { paths } from "@api-client/schema";
import createClient from "openapi-fetch";
import { redirectToLogin, requireSession } from "@/lib/session/require-session";
import { getApiBaseUrl } from "./config";
import { type ApiProblem, toApiProblem } from "./errors";

/** Tiempo máximo de espera de cada llamada al backend. */
const TIMEOUT_MS = 10_000;

export type ApiClient = ReturnType<typeof createClient<paths>>;

export type ApiResult<D> =
	| { ok: true; data: D; status: number }
	| { ok: false; problem: ApiProblem };

interface RawResponse<D> {
	data?: D;
	error?: unknown;
	response: Response;
}

function buildClient(token?: string): ApiClient {
	return createClient<paths>({
		baseUrl: getApiBaseUrl(),
		fetch: (request) => {
			const headers = new Headers(request.headers);
			if (token) headers.set("Authorization", `Bearer ${token}`);
			return fetch(
				new Request(request, { headers, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" }),
			);
		},
	});
}

/**
 * Llama a la API desde el servidor. Con `auth: true` exige sesión y añade el token; un `401`
 * con acceso presente termina la sesión (redirige a `/login?reason=expired`). Los errores se
 * devuelven normalizados; las rutas y las formas de datos vienen del contrato generado.
 */
export async function apiCall<D>(
	request: (client: ApiClient) => Promise<RawResponse<D>>,
	options: { auth: boolean; creating?: boolean },
): Promise<ApiResult<D>> {
	const token = options.auth ? await requireSession() : undefined;
	const client = buildClient(token);

	let raw: RawResponse<D>;
	try {
		raw = await request(client);
	} catch (error) {
		return { ok: false, problem: toApiProblem(error, { creating: options.creating }) };
	}

	if (raw.response.ok) {
		return { ok: true, data: raw.data as D, status: raw.response.status };
	}
	if (options.auth && raw.response.status === 401) {
		await redirectToLogin("expired");
	}
	return {
		ok: false,
		problem: toApiProblem({ status: raw.response.status, body: raw.error }, options),
	};
}
