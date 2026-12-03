package com.mibolsillo.backend.common.exception;

/** El token de renovación está alterado, vencido, es de otro tipo o su usuario ya no existe. */
public class InvalidTokenException extends RuntimeException {

	public InvalidTokenException() {
		super("La sesión no es válida o venció. Inicia sesión de nuevo.");
	}

}
