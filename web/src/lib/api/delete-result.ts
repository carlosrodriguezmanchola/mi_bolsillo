/**
 * Resultado de una acción de eliminar un movimiento cuando **no** redirige (si elimina, la acción
 * redirige a la lista del mes y no devuelve nada). Solo tipos: el archivo de acciones únicamente
 * puede exportar funciones asíncronas.
 */
export type DeleteResult =
	/** La API respondió 404: el movimiento es de otra cuenta, no existe o ya se eliminó. */
	| { status: "not-found" }
	/** Error de red, tiempo agotado o 5xx: el movimiento sigue existiendo. */
	| { status: "error"; message: string };
