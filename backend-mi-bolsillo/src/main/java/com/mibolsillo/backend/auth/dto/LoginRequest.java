package com.mibolsillo.backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Solicitud de inicio de sesión: solo email y clave. Los espacios al inicio y al final del email
 * se ignoran. La clave solo se exige no vacía (no se revalida la política del registro).
 */
public record LoginRequest(
		@NotBlank(message = "El email es obligatorio")
		@Email(message = "El email no tiene un formato válido")
		@Size(max = 150, message = "El email no puede superar los 150 caracteres")
		String email,

		@NotBlank(message = "La clave es obligatoria")
		String password) {

	public LoginRequest {
		email = email == null ? null : email.trim();
	}

}
