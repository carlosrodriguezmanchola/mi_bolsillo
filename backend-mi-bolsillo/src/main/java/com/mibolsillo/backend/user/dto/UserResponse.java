package com.mibolsillo.backend.user.dto;

import com.mibolsillo.backend.user.model.User;

/** Datos públicos de un usuario. Nunca incluye la clave ni su hash. */
public record UserResponse(Long id, String name, String email) {

	public static UserResponse from(User user) {
		return new UserResponse(user.getId(), user.getName(), user.getEmail());
	}

}
