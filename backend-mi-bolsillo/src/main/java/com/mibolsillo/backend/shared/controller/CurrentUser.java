package com.mibolsillo.backend.shared.controller;

import org.springframework.security.oauth2.jwt.Jwt;

/** Identifica al usuario autenticado a partir de su token de acceso. */
public final class CurrentUser {

	private CurrentUser() {
	}

	/** Id del usuario: el claim {@code sub} del token. Nunca se toma de la petición. */
	public static Long id(Jwt jwt) {
		return Long.valueOf(jwt.getSubject());
	}

}
