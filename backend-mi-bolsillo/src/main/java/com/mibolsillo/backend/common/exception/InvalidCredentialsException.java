package com.mibolsillo.backend.common.exception;

/** Email o clave incorrectos al iniciar sesión; el mensaje no revela cuál de los dos falló. */
public class InvalidCredentialsException extends RuntimeException {

	public InvalidCredentialsException() {
		super("Email o clave incorrectos.");
	}

}
