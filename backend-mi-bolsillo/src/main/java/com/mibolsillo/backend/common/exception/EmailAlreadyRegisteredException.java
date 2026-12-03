package com.mibolsillo.backend.common.exception;

/** Se intentó registrar un email que ya pertenece a otra cuenta. */
public class EmailAlreadyRegisteredException extends RuntimeException {

	public EmailAlreadyRegisteredException() {
		super("El email ya está registrado.");
	}

}
