package com.mibolsillo.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

/** Solicitud de renovación de la sesión con el token de renovación entregado al iniciar sesión. */
public record RefreshRequest(
		@NotBlank(message = "El token de renovación es obligatorio")
		String refreshToken) {
}
