package com.mibolsillo.backend.auth.dto;

/**
 * Sesión iniciada: token de acceso (1 hora) y token de renovación (1 semana). Las vigencias van
 * en segundos.
 */
public record LoginResponse(
		String accessToken,
		String refreshToken,
		String tokenType,
		long accessTokenExpiresIn,
		long refreshTokenExpiresIn) {

	public static final String BEARER = "Bearer";

}
