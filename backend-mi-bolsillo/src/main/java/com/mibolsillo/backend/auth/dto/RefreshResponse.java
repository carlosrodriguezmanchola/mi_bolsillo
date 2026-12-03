package com.mibolsillo.backend.auth.dto;

/**
 * Nuevo token de acceso. No incluye token de renovación: el actual conserva su vencimiento
 * original. La vigencia va en segundos.
 */
public record RefreshResponse(
		String accessToken,
		String tokenType,
		long accessTokenExpiresIn) {
}
