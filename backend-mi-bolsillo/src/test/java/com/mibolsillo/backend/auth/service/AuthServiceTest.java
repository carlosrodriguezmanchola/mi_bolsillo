package com.mibolsillo.backend.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import com.mibolsillo.backend.auth.dto.LoginRequest;
import com.mibolsillo.backend.auth.dto.LoginResponse;
import com.mibolsillo.backend.auth.dto.RefreshRequest;
import com.mibolsillo.backend.auth.dto.RefreshResponse;
import com.mibolsillo.backend.auth.dto.RegisterRequest;
import com.mibolsillo.backend.common.exception.InvalidCredentialsException;
import com.mibolsillo.backend.common.exception.InvalidTokenException;
import com.mibolsillo.backend.user.dto.UserResponse;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.service.UserService;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

	@Mock
	private UserService userService;

	@Mock
	private TokenService tokenService;

	@Mock
	private PasswordEncoder passwordEncoder;

	private AuthService authService;

	private User ana;

	@BeforeEach
	void setUp() {
		when(passwordEncoder.encode(anyString())).thenReturn("dummy-hash");
		authService = new AuthService(userService, tokenService, passwordEncoder);
		ana = new User("Ana", "ana@correo.com", "$2a$hash-de-ana");
		ReflectionTestUtils.setField(ana, "id", 7L);
	}

	// ---------- registro ----------

	@Test
	void register_returnsPublicUserData_withoutPassword() {
		when(userService.register("Ana", "ana@correo.com", "unaClaveSegura1")).thenReturn(ana);

		UserResponse response = authService.register(new RegisterRequest("Ana", "ana@correo.com", "unaClaveSegura1"));

		assertThat(response).isEqualTo(new UserResponse(7L, "Ana", "ana@correo.com"));
	}

	// ---------- inicio de sesión ----------

	private void stubTokens() {
		when(tokenService.issueAccessToken(7L)).thenReturn("access-token");
		when(tokenService.issueRefreshToken(7L)).thenReturn("refresh-token");
		when(tokenService.accessTokenTtl()).thenReturn(Duration.ofHours(1));
		when(tokenService.refreshTokenTtl()).thenReturn(Duration.ofDays(7));
	}

	@Test
	void login_returnsBothTokens_whenCredentialsAreCorrect() {
		when(userService.findByEmail("ana@correo.com")).thenReturn(Optional.of(ana));
		when(passwordEncoder.matches("unaClaveSegura1", "$2a$hash-de-ana")).thenReturn(true);
		stubTokens();

		LoginResponse response = authService.login(new LoginRequest("ana@correo.com", "unaClaveSegura1"));

		assertThat(response).isEqualTo(new LoginResponse("access-token", "refresh-token", "Bearer", 3600, 604800));
	}

	@Test
	void login_throwsInvalidCredentials_whenPasswordIsWrong() {
		when(userService.findByEmail("ana@correo.com")).thenReturn(Optional.of(ana));
		when(passwordEncoder.matches("incorrecta1", "$2a$hash-de-ana")).thenReturn(false);

		assertThatThrownBy(() -> authService.login(new LoginRequest("ana@correo.com", "incorrecta1")))
				.isInstanceOf(InvalidCredentialsException.class)
				.hasMessage("Email o clave incorrectos.");
		verify(tokenService, never()).issueAccessToken(any());
	}

	@Test
	void login_throwsInvalidCredentials_whenPasswordDiffersOnlyInCase() {
		// BCrypt distingue mayúsculas: el encoder responde false para la clave con otro uso de mayúsculas.
		when(userService.findByEmail("ana@correo.com")).thenReturn(Optional.of(ana));
		when(passwordEncoder.matches("UnaClaveSegura1", "$2a$hash-de-ana")).thenReturn(false);

		assertThatThrownBy(() -> authService.login(new LoginRequest("ana@correo.com", "UnaClaveSegura1")))
				.isInstanceOf(InvalidCredentialsException.class);
	}

	@Test
	void login_throwsSameErrorAndComparesAgainstDummyHash_whenEmailDoesNotExist() {
		when(userService.findByEmail("nadie@correo.com")).thenReturn(Optional.empty());
		when(passwordEncoder.matches("unaClaveSegura1", "dummy-hash")).thenReturn(false);

		assertThatThrownBy(() -> authService.login(new LoginRequest("nadie@correo.com", "unaClaveSegura1")))
				.isInstanceOf(InvalidCredentialsException.class)
				.hasMessage("Email o clave incorrectos.");
		// Se compara igualmente contra un hash ficticio para igualar el tiempo de respuesta.
		verify(passwordEncoder).matches("unaClaveSegura1", "dummy-hash");
	}

	// ---------- renovación ----------

	@Test
	void refresh_returnsOnlyNewAccessToken_whenRefreshTokenIsValid() {
		when(tokenService.parseRefreshToken("refresh-token")).thenReturn(7L);
		when(userService.findById(7L)).thenReturn(Optional.of(ana));
		when(tokenService.issueAccessToken(7L)).thenReturn("new-access-token");
		when(tokenService.accessTokenTtl()).thenReturn(Duration.ofHours(1));

		RefreshResponse response = authService.refresh(new RefreshRequest("refresh-token"));

		assertThat(response).isEqualTo(new RefreshResponse("new-access-token", "Bearer", 3600));
		// No se emite otro token de renovación: el actual conserva su vencimiento.
		verify(tokenService, never()).issueRefreshToken(any());
	}

	@Test
	void refresh_throwsInvalidToken_whenTokenServiceRejectsToken() {
		when(tokenService.parseRefreshToken("malo")).thenThrow(new InvalidTokenException());

		assertThatThrownBy(() -> authService.refresh(new RefreshRequest("malo")))
				.isInstanceOf(InvalidTokenException.class);
	}

	@Test
	void refresh_throwsInvalidToken_whenUserNoLongerExists() {
		when(tokenService.parseRefreshToken("refresh-token")).thenReturn(7L);
		when(userService.findById(7L)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> authService.refresh(new RefreshRequest("refresh-token")))
				.isInstanceOf(InvalidTokenException.class);
		verify(tokenService, never()).issueAccessToken(any());
	}

}
