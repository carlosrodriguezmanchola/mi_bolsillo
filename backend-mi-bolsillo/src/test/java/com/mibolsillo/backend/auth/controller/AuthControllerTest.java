package com.mibolsillo.backend.auth.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.mibolsillo.backend.auth.dto.LoginResponse;
import com.mibolsillo.backend.auth.dto.RefreshResponse;
import com.mibolsillo.backend.auth.dto.RegisterRequest;
import com.mibolsillo.backend.auth.service.AuthService;
import com.mibolsillo.backend.common.GlobalExceptionHandler;
import com.mibolsillo.backend.common.exception.EmailAlreadyRegisteredException;
import com.mibolsillo.backend.common.exception.InvalidCredentialsException;
import com.mibolsillo.backend.common.exception.InvalidTokenException;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.ProblemDetailAuthenticationEntryPoint;
import com.mibolsillo.backend.config.SecurityConfig;
import com.mibolsillo.backend.user.dto.UserResponse;

@WebMvcTest(AuthController.class)
@Import({ SecurityConfig.class, JwtConfig.class, ProblemDetailAuthenticationEntryPoint.class,
		GlobalExceptionHandler.class })
@ActiveProfiles("test")
class AuthControllerTest {

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private AuthService authService;

	private static String registerJson(String name, String email, String password) {
		return """
				{"name": %s, "email": %s, "password": %s}
				""".formatted(quote(name), quote(email), quote(password));
	}

	private static String quote(String value) {
		return value == null ? "null" : "\"" + value + "\"";
	}

	// ---------- registro ----------

	@Test
	void register_returnsCreated_whenRequestIsValid() throws Exception {
		when(authService.register(any())).thenReturn(new UserResponse(1L, "Ana", "ana@correo.com"));

		mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
				.content(registerJson("Ana", "ana@correo.com", "unaClaveSegura1")))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.id").value(1))
				.andExpect(jsonPath("$.name").value("Ana"))
				.andExpect(jsonPath("$.email").value("ana@correo.com"))
				.andExpect(jsonPath("$.password").doesNotExist())
				.andExpect(jsonPath("$.passwordHash").doesNotExist());
	}

	@Test
	void register_trimsEmail_beforeCallingService() throws Exception {
		when(authService.register(any())).thenReturn(new UserResponse(1L, "Ana", "ana@correo.com"));

		mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
				.content(registerJson("Ana", "  ana@correo.com  ", "unaClaveSegura1")))
				.andExpect(status().isCreated());

		ArgumentCaptor<RegisterRequest> request = ArgumentCaptor.forClass(RegisterRequest.class);
		verify(authService).register(request.capture());
		org.assertj.core.api.Assertions.assertThat(request.getValue().email()).isEqualTo("ana@correo.com");
	}

	@Test
	void register_returnsBadRequestWithFieldErrors_whenNameIsBlank() throws Exception {
		assertRegisterRejected(registerJson("", "ana@correo.com", "unaClaveSegura1"), "name",
				"El nombre es obligatorio");
	}

	@Test
	void register_returnsBadRequest_whenNameExceeds100Characters() throws Exception {
		assertRegisterRejected(registerJson("a".repeat(101), "ana@correo.com", "unaClaveSegura1"), "name",
				"El nombre no puede superar los 100 caracteres");
	}

	@Test
	void register_returnsBadRequest_whenEmailHasInvalidFormat() throws Exception {
		assertRegisterRejected(registerJson("Ana", "no-es-un-email", "unaClaveSegura1"), "email",
				"El email no tiene un formato válido");
	}

	@Test
	void register_returnsBadRequest_whenEmailExceeds150Characters() throws Exception {
		// Formato válido (parte local y etiquetas de dominio dentro de sus límites) pero de 151 caracteres.
		String longEmail = "a".repeat(60) + "@" + "d".repeat(63) + "." + "e".repeat(22) + ".com";
		assertRegisterRejected(registerJson("Ana", longEmail, "unaClaveSegura1"), "email",
				"El email no puede superar los 150 caracteres");
	}

	@Test
	void register_returnsBadRequest_whenPasswordIsShorterThan8() throws Exception {
		assertRegisterRejected(registerJson("Ana", "ana@correo.com", "1234567"), "password",
				"La clave debe tener entre 8 y 72 caracteres");
	}

	@Test
	void register_returnsBadRequest_whenPasswordExceeds72Characters() throws Exception {
		assertRegisterRejected(registerJson("Ana", "ana@correo.com", "a".repeat(73)), "password",
				"La clave debe tener entre 8 y 72 caracteres");
	}

	@Test
	void register_returnsBadRequest_whenPasswordHas72CharactersButMoreThan72Bytes() throws Exception {
		// 72 caracteres "ñ" ocupan 144 bytes en UTF-8; BCrypt los truncaría.
		assertRegisterRejected(registerJson("Ana", "ana@correo.com", "ñ".repeat(72)), "password",
				"La clave debe tener entre 8 y 72 caracteres");
	}

	@Test
	void register_returnsCreated_whenPasswordHas72AsciiCharacters() throws Exception {
		when(authService.register(any())).thenReturn(new UserResponse(1L, "Ana", "ana@correo.com"));

		mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
				.content(registerJson("Ana", "ana@correo.com", "a".repeat(72))))
				.andExpect(status().isCreated());
	}

	@Test
	void register_returnsBadRequest_whenBodyIsMalformedJson() throws Exception {
		mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content("{no es json"))
				.andExpect(status().isBadRequest())
				.andExpect(content().contentTypeCompatibleWith("application/problem+json"));
		verify(authService, never()).register(any());
	}

	@Test
	void register_returnsConflict_whenEmailIsAlreadyRegistered() throws Exception {
		when(authService.register(any())).thenThrow(new EmailAlreadyRegisteredException());

		mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
				.content(registerJson("Ana", "ana@correo.com", "unaClaveSegura1")))
				.andExpect(status().isConflict())
				.andExpect(content().contentTypeCompatibleWith("application/problem+json"))
				.andExpect(jsonPath("$.detail").value("El email ya está registrado."));
	}

	// ---------- inicio de sesión ----------

	private static String loginJson(String email, String password) {
		return """
				{"email": %s, "password": %s}
				""".formatted(quote(email), quote(password));
	}

	@Test
	void login_returnsOk_withSessionTokens() throws Exception {
		when(authService.login(any()))
				.thenReturn(new LoginResponse("access", "refresh", "Bearer", 3600, 604800));

		mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(loginJson("ana@correo.com", "unaClaveSegura1")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accessToken").value("access"))
				.andExpect(jsonPath("$.refreshToken").value("refresh"))
				.andExpect(jsonPath("$.tokenType").value("Bearer"))
				.andExpect(jsonPath("$.accessTokenExpiresIn").value(3600))
				.andExpect(jsonPath("$.refreshTokenExpiresIn").value(604800))
				.andExpect(jsonPath("$.password").doesNotExist());
	}

	@Test
	void login_returnsBadRequest_whenEmailIsBlank() throws Exception {
		assertRejected("/api/v1/auth/login", loginJson("", "unaClaveSegura1"), "email", "El email es obligatorio");
	}

	@Test
	void login_returnsBadRequest_whenEmailHasInvalidFormat() throws Exception {
		assertRejected("/api/v1/auth/login", loginJson("no-es-un-email", "unaClaveSegura1"), "email",
				"El email no tiene un formato válido");
	}

	@Test
	void login_returnsBadRequest_whenPasswordIsBlank() throws Exception {
		assertRejected("/api/v1/auth/login", loginJson("ana@correo.com", ""), "password", "La clave es obligatoria");
	}

	@Test
	void login_returnsUnauthorizedWithGenericMessage_whenCredentialsAreWrong() throws Exception {
		when(authService.login(any())).thenThrow(new InvalidCredentialsException());

		mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(loginJson("ana@correo.com", "incorrecta1")))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith("application/problem+json"))
				.andExpect(jsonPath("$.detail").value("Email o clave incorrectos."));
	}

	// ---------- renovación ----------

	@Test
	void refresh_returnsOk_withNewAccessTokenOnly() throws Exception {
		when(authService.refresh(any())).thenReturn(new RefreshResponse("new-access", "Bearer", 3600));

		mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
				.content("{\"refreshToken\": \"un-token\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.accessToken").value("new-access"))
				.andExpect(jsonPath("$.tokenType").value("Bearer"))
				.andExpect(jsonPath("$.accessTokenExpiresIn").value(3600))
				.andExpect(jsonPath("$.refreshToken").doesNotExist());
	}

	@Test
	void refresh_returnsBadRequest_whenRefreshTokenIsBlank() throws Exception {
		assertRejected("/api/v1/auth/refresh", "{\"refreshToken\": \"\"}", "refreshToken",
				"El token de renovación es obligatorio");
	}

	@Test
	void refresh_returnsUnauthorized_whenTokenIsInvalid() throws Exception {
		when(authService.refresh(any())).thenThrow(new InvalidTokenException());

		mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
				.content("{\"refreshToken\": \"malo\"}"))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith("application/problem+json"))
				.andExpect(jsonPath("$.detail").value("La sesión no es válida o venció. Inicia sesión de nuevo."));
	}

	// ---------- errores generales de la API ----------

	@Test
	void unknownRoute_returnsNotFoundInSpanish() throws Exception {
		mockMvc.perform(get("/api/v1/auth/ruta-inexistente").with(jwt()))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("La ruta solicitada no existe."));
	}

	@Test
	void unsupportedMethod_returnsMethodNotAllowedInSpanish() throws Exception {
		mockMvc.perform(get("/api/v1/auth/register").with(jwt()))
				.andExpect(status().isMethodNotAllowed())
				.andExpect(jsonPath("$.detail").value("Método no permitido."));
	}

	@Test
	void unsupportedContentType_returnsUnsupportedMediaTypeInSpanish() throws Exception {
		mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.TEXT_PLAIN).content("hola"))
				.andExpect(status().isUnsupportedMediaType())
				.andExpect(jsonPath("$.detail").value("Tipo de contenido no soportado."));
	}

	private void assertRejected(String path, String json, String field, String message) throws Exception {
		mockMvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json))
				.andExpect(status().isBadRequest())
				.andExpect(content().contentTypeCompatibleWith("application/problem+json"))
				.andExpect(jsonPath("$.errors[?(@.field == '" + field + "')].message").value(message));
	}

	private void assertRegisterRejected(String json, String field, String message) throws Exception {
		mockMvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(json))
				.andExpect(status().isBadRequest())
				.andExpect(content().contentTypeCompatibleWith("application/problem+json"))
				.andExpect(jsonPath("$.detail").value("Hay campos con errores. Corrígelos e inténtalo de nuevo."))
				.andExpect(jsonPath("$.errors[?(@.field == '" + field + "')].message").value(message));
		verify(authService, never()).register(any());
	}

}
