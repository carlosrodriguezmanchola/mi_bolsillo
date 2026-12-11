package com.mibolsillo.backend.common.exception;

/** El recurso pedido en la ruta no existe o pertenece a otro usuario (no se distingue). */
public class ResourceNotFoundException extends RuntimeException {

	public ResourceNotFoundException(String message) {
		super(message);
	}

}
