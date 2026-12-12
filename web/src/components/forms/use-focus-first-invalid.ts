import { type RefObject, useEffect } from "react";

/**
 * Pone el foco en el primer control marcado `aria-invalid` cuando llega un resultado nuevo
 * (errores locales o respuesta de la acción), para que el teclado y los lectores lo encuentren.
 */
export function useFocusFirstInvalid(
	formRef: RefObject<HTMLFormElement | null>,
	localSignal: unknown,
	serverSignal: unknown,
) {
	useEffect(() => {
		formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
	}, [formRef, localSignal, serverSignal]);
}
