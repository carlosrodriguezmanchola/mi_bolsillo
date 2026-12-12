package com.mibolsillo.backend.common.exception;

/** El nombre ya está en uso dentro del ámbito que debe ser único. */
public class DuplicateNameException extends RuntimeException {

	public DuplicateNameException(String message) {
		super(message);
	}

}
