// Sin "server-only": también lo usa el proxy, cuyo empaquetado no admite ese paquete. La variable no
// lleva NEXT_PUBLIC_, así que el navegador nunca recibe su valor.

/**
 * Origen del backend (esquema, host y puerto), tomado de `API_BASE_URL` en `web/.env`.
 * No tiene valor por defecto: si falta o no es válido, falla nombrando la variable.
 * Las rutas (`/api/v1/...`) se escriben en el código, no aquí.
 */
export function getApiBaseUrl(): string {
	const raw = process.env.API_BASE_URL?.trim();
	if (!raw) {
		throw new Error(
			"Falta la variable de entorno API_BASE_URL. Copia web/.env.example a web/.env y ajusta la dirección del backend.",
		);
	}

	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		throw new Error(
			"API_BASE_URL no es una URL válida. Usa solo esquema, host y puerto, por ejemplo http://localhost:8080.",
		);
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") {
		throw new Error("API_BASE_URL debe empezar por http:// o https://.");
	}

	return raw.replace(/\/+$/, "");
}
