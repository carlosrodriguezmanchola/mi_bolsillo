package com.mibolsillo.backend.auth.dto;

import com.mibolsillo.backend.common.validation.MaxUtf8Bytes;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Solicitud de registro. Los espacios al inicio y al final del email se ignoran; la clave no se
 * recorta. La clave admite de 8 a 72 caracteres y como máximo 72 bytes en UTF-8 (límite de BCrypt).
 */
public record RegisterRequest(
		@NotBlank(message = "El nombre es obligatorio")
		@Size(max = 100, message = "El nombre no puede superar los 100 caracteres")
		String name,

		@NotBlank(message = "El email es obligatorio")
		@Email(message = "El email no tiene un formato válido")
		@Size(max = 150, message = "El email no puede superar los 150 caracteres")
		String email,

		@NotBlank(message = "La clave es obligatoria")
		@Size(min = 8, message = "La clave debe tener entre 8 y 72 caracteres")
		@MaxUtf8Bytes(value = 72, message = "La clave debe tener entre 8 y 72 caracteres")
		String password) {

	public RegisterRequest {
		email = email == null ? null : email.trim();
	}

}
