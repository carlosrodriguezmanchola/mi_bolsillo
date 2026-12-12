package com.mibolsillo.backend.auth.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.mibolsillo.backend.auth.dto.LoginRequest;
import com.mibolsillo.backend.auth.dto.LoginResponse;
import com.mibolsillo.backend.auth.dto.RefreshRequest;
import com.mibolsillo.backend.auth.dto.RefreshResponse;
import com.mibolsillo.backend.auth.dto.RegisterRequest;
import com.mibolsillo.backend.common.exception.EmailAlreadyRegisteredException;
import com.mibolsillo.backend.common.exception.InvalidCredentialsException;
import com.mibolsillo.backend.common.exception.InvalidTokenException;
import com.mibolsillo.backend.user.dto.UserResponse;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.service.UserService;

@Service
public class AuthService {

	private final UserService userService;
	private final TokenService tokenService;
	private final PasswordEncoder passwordEncoder;

	/**
	 * Hash BCrypt ficticio contra el que se compara cuando el email no existe, para que el
	 * tiempo de respuesta no revele si la cuenta existe.
	 */
	private final String dummyPasswordHash;

	public AuthService(UserService userService, TokenService tokenService, PasswordEncoder passwordEncoder) {
		this.userService = userService;
		this.tokenService = tokenService;
		this.passwordEncoder = passwordEncoder;
		this.dummyPasswordHash = passwordEncoder.encode("clave-ficticia-para-igualar-tiempos");
	}

	/**
	 * Registra una cuenta nueva (CU-05). No inicia sesión: el usuario debe iniciarla después.
	 *
	 * @throws EmailAlreadyRegisteredException si el email ya existe
	 */
	public UserResponse register(RegisterRequest request) {
		return UserResponse.from(userService.register(request.name(), request.email(), request.password()));
	}

	/**
	 * Inicia sesión con email y clave (CU-04) y entrega un token de acceso (1 hora) y uno de
	 * renovación (1 semana). Una clave incorrecta y un email inexistente producen el mismo error.
	 *
	 * @throws InvalidCredentialsException si las credenciales no son correctas
	 */
	public LoginResponse login(LoginRequest request) {
		User user = userService.findByEmail(request.email()).orElse(null);
		String hashToCompare = user == null ? dummyPasswordHash : user.getPasswordHash();
		boolean passwordMatches = passwordEncoder.matches(request.password(), hashToCompare);
		if (user == null || !passwordMatches) {
			throw new InvalidCredentialsException();
		}
		return new LoginResponse(
				tokenService.issueAccessToken(user.getId()),
				tokenService.issueRefreshToken(user.getId()),
				LoginResponse.BEARER,
				tokenService.accessTokenTtl().toSeconds(),
				tokenService.refreshTokenTtl().toSeconds());
	}

	/**
	 * Entrega un nuevo token de acceso a partir de un token de renovación vigente. No emite otro
	 * token de renovación, así que su vencimiento original nunca se extiende: una semana después
	 * del inicio de sesión hay que iniciar sesión de nuevo.
	 *
	 * @throws InvalidTokenException si el token no es válido, venció o su usuario ya no existe
	 */
	public RefreshResponse refresh(RefreshRequest request) {
		Long userId = tokenService.parseRefreshToken(request.refreshToken());
		User user = userService.findById(userId).orElseThrow(InvalidTokenException::new);
		return new RefreshResponse(
				tokenService.issueAccessToken(user.getId()),
				LoginResponse.BEARER,
				tokenService.accessTokenTtl().toSeconds());
	}

}
