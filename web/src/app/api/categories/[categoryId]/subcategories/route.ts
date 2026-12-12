import { apiCall } from "@/lib/api/client";
import { parseId } from "@/lib/format/params";
import { requireSessionForRoute } from "@/lib/session/require-session";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Único Route Handler: lo llama el formulario de un movimiento al cambiar de categoría, para
 * cargar sus subcategorías sin recargar la pantalla. Devuelve solo `{ id, name }`.
 */
export async function GET(
	_request: Request,
	{ params }: RouteContext<"/api/categories/[categoryId]/subcategories">,
) {
	const session = await requireSessionForRoute();
	if ("response" in session) return session.response;

	const categoryId = parseId((await params).categoryId);
	if (categoryId === null) {
		return Response.json({ detail: "La categoría no es válida." }, { status: 400, headers: NO_STORE });
	}

	const result = await apiCall(
		(client) =>
			client.GET("/api/v1/categories/{categoryId}/subcategories", {
				params: { path: { categoryId } },
			}),
		{ auth: true },
	);

	if (!result.ok) {
		const { kind, status, detail } = result.problem;
		const code = kind === "unavailable" || status === null || status < 400 ? 503 : status;
		return Response.json({ detail }, { status: code, headers: NO_STORE });
	}

	return Response.json(
		result.data.map(({ id, name }) => ({ id, name })),
		{ headers: NO_STORE },
	);
}
