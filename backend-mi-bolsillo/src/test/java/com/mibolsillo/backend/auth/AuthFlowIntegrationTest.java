package com.mibolsillo.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.jayway.jsonpath.JsonPath;
import com.mibolsillo.backend.auth.service.TokenService;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.JwtProperties;
import com.mibolsillo.backend.config.RefreshTokenDecoder;
import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;

/**
 * Recorrido de punta a punta contra el PostgreSQL local (perfil test): registro, inicio
 * de sesión, renovación y acceso a recursos protegidos.
 */
@SpringBootTest
@ActiveProfiles("test")
class AuthFlowIntegrationTest {

	private static final String PROTECTED_PATH = "/api/v1/ruta-inexistente";
	private static final String PASSWORD = "unaClaveSegura1";

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private JwtProperties properties;

	@Autowired
	private JwtEncoder jwtEncoder;

	@Autowired
	private RefreshTokenDecoder refreshTokenDecoder;

	@Autowired
	private TokenService tokenService;

	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		mockMvc = MockMvcBuilders.webAppContextSetup(context).apply(SecurityMockMvcConfigurers.springSecurity()).build();
		DatabaseCleaner.clean(jdbcTemplate);
	}

	@AfterEach
	void tearDown() {
		DatabaseCleaner.clean(jdbcTemplate);
	}

	// ---------- utilidades ----------

	private MvcResult postJson(String path, String json) throws Exception {
		return mockMvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json)).andReturn();
	}

	private static String registerJson(String email) {
		return "{\"name\":\"Ana\",\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}";
	}

	private static String loginJson(String email, String password) {
		return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
	}

	private static String field(MvcResult result, String path) throws Exception {
		return JsonPath.read(result.getResponse().getContentAsString(StandardCharsets.UTF_8), path).toString();
	}

	private Long registerAna() throws Exception {
		MvcResult result = postJson("/api/v1/auth/register", registerJson("ana@correo.com"));
		assertThat(result.getResponse().getStatus()).isEqualTo(201);
		return Long.valueOf(field(result, "$.id"));
	}

	private MvcResult login() throws Exception {
		MvcResult result = postJson("/api/v1/auth/login", loginJson("ana@correo.com", PASSWORD));
		assertThat(result.getResponse().getStatus()).isEqualTo(200);
		return result;
	}

	/** TokenService con el reloj de emisión en el pasado, para fabricar tokens vencidos. */
	private TokenService tokenServiceIssuingAt(Instant instant) {
		return new TokenService(jwtEncoder, refreshTokenDecoder, properties, Clock.fixed(instant, ZoneOffset.UTC));
	}

	private void assertProtectedPathStatus(String bearerToken, int expectedStatus) throws Exception {
		var request = get(PROTECTED_PATH);
		if (bearerToken != null) {
			request.header("Authorization", "Bearer " + bearerToken);
		}
		mockMvc.perform(request).andExpect(status().is(expectedStatus));
	}

	// ---------- recursos protegidos (US3) ----------

	@Test
	void protectedResource_returnsUnauthorizedProblemDetail_withoutToken() throws Exception {
		mockMvc.perform(get(PROTECTED_PATH))
				.andExpect(status().isUnauthorized())
				.andExpect(header().string("WWW-Authenticate", "Bearer"))
				.andExpect(header().string("Content-Type", org.hamcrest.Matchers.startsWith("application/problem+json")))
				.andExpect(jsonPath("$.detail").value("Se requiere un token de acceso válido."));
	}

	@Test
	void protectedResource_returnsUnauthorized_withTamperedToken() throws Exception {
		String token = tokenService.issueAccessToken(1L);
		String[] parts = token.split("\\.");
		String tampered = parts[0] + "." + parts[1] + "." + (parts[2].charAt(0) == 'A' ? 'B' : 'A') + parts[2].substring(1);

		assertProtectedPathStatus(tampered, 401);
	}

	@Test
	void protectedResource_returnsUnauthorized_withExpiredToken() throws Exception {
		String expired = tokenServiceIssuingAt(Instant.now().minus(Duration.ofHours(2))).issueAccessToken(1L);

		assertProtectedPathStatus(expired, 401);
	}

	@Test
	void protectedResource_returnsUnauthorized_withTokenSignedByAnotherSecret() throws Exception {
		JwtConfig config = new JwtConfig();
		JwtProperties other = new JwtProperties("otra-clave-secreta-distinta-de-32-caracteres!!",
				Duration.ofHours(1), Duration.ofDays(7));
		SecretKey otherKey = config.jwtSecretKey(other);
		TokenService foreign = new TokenService(config.jwtEncoder(otherKey),
				config.refreshTokenDecoder(otherKey, Clock.systemUTC()), other, Clock.systemUTC());

		assertProtectedPathStatus(foreign.issueAccessToken(1L), 401);
	}

	@Test
	void protectedResource_returnsUnauthorized_withRefreshTokenInsteadOfAccessToken() throws Exception {
		assertProtectedPathStatus(tokenService.issueRefreshToken(1L), 401);
	}

	@Test
	void protectedResource_passesAuthentication_withValidAccessToken() throws Exception {
		// La ruta no existe: 404 prueba que la autenticación pasó (sin token daría 401).
		assertProtectedPathStatus(tokenService.issueAccessToken(1L), 404);
	}

	// ---------- registro ----------

	@Test
	void register_storesBcryptHash_andRejectsDuplicatesIgnoringCase() throws Exception {
		MvcResult created = postJson("/api/v1/auth/register", registerJson("  Ana@Correo.com "));
		assertThat(created.getResponse().getStatus()).isEqualTo(201);
		assertThat(field(created, "$.email")).isEqualTo("ana@correo.com");
		assertThat(created.getResponse().getContentAsString()).doesNotContain("password").doesNotContain(PASSWORD);

		User stored = userRepository.findByEmail("ana@correo.com").orElseThrow();
		assertThat(stored.getPasswordHash()).startsWith("$2").isNotEqualTo(PASSWORD).doesNotContain(PASSWORD);

		for (String duplicate : new String[] { "ana@correo.com", "ANA@CORREO.COM" }) {
			MvcResult conflict = postJson("/api/v1/auth/register", registerJson(duplicate));
			assertThat(conflict.getResponse().getStatus()).isEqualTo(409);
			assertThat(field(conflict, "$.detail")).isEqualTo("El email ya está registrado.");
		}
		assertThat(userRepository.count()).isEqualTo(1);
	}

	// ---------- inicio de sesión y renovación ----------

	@Test
	void login_returnsTokensWithExpectedLifetimes_andSameErrorForWrongPasswordAndUnknownEmail() throws Exception {
		registerAna();

		MvcResult ok = login();
		assertThat(field(ok, "$.tokenType")).isEqualTo("Bearer");
		assertThat(field(ok, "$.accessTokenExpiresIn")).isEqualTo("3600");
		assertThat(field(ok, "$.refreshTokenExpiresIn")).isEqualTo("604800");
		assertThat(ok.getResponse().getContentAsString()).doesNotContain("password");

		MvcResult wrongPassword = postJson("/api/v1/auth/login", loginJson("ana@correo.com", "incorrecta1"));
		MvcResult unknownEmail = postJson("/api/v1/auth/login", loginJson("nadie@correo.com", PASSWORD));
		assertThat(wrongPassword.getResponse().getStatus()).isEqualTo(401);
		assertThat(unknownEmail.getResponse().getStatus()).isEqualTo(401);
		assertThat(field(wrongPassword, "$.detail")).isEqualTo("Email o clave incorrectos.");
		assertThat(field(unknownEmail, "$.detail")).isEqualTo("Email o clave incorrectos.");
	}

	@Test
	void login_acceptsEmailWithDifferentCaseAndSurroundingSpaces() throws Exception {
		registerAna();

		MvcResult result = postJson("/api/v1/auth/login", loginJson("  ANA@Correo.com ", PASSWORD));

		assertThat(result.getResponse().getStatus()).isEqualTo(200);
	}

	@Test
	void fullFlow_registerLoginRefresh_givesUsableNewAccessTokenWithoutNewRefreshToken() throws Exception {
		registerAna();
		MvcResult session = login();
		String accessToken = field(session, "$.accessToken");
		String refreshToken = field(session, "$.refreshToken");

		assertProtectedPathStatus(accessToken, 404);

		MvcResult refreshed = postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"" + refreshToken + "\"}");
		assertThat(refreshed.getResponse().getStatus()).isEqualTo(200);
		assertThat(field(refreshed, "$.accessTokenExpiresIn")).isEqualTo("3600");
		assertThat(refreshed.getResponse().getContentAsString()).doesNotContain("refreshToken");
		assertProtectedPathStatus(field(refreshed, "$.accessToken"), 404);

		// Se puede renovar varias veces con el mismo token de renovación: nunca se reemplaza ni se extiende.
		MvcResult again = postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"" + refreshToken + "\"}");
		assertThat(again.getResponse().getStatus()).isEqualTo(200);
	}

	@Test
	void refresh_returnsUnauthorized_whenAccessTokenIsPresentedInstead() throws Exception {
		registerAna();
		String accessToken = field(login(), "$.accessToken");

		MvcResult result = postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"" + accessToken + "\"}");

		assertThat(result.getResponse().getStatus()).isEqualTo(401);
		assertThat(field(result, "$.detail")).isEqualTo("La sesión no es válida o venció. Inicia sesión de nuevo.");
	}

	@Test
	void refresh_returnsUnauthorized_whenRefreshTokenIsOlderThanOneWeek() throws Exception {
		Long userId = registerAna();
		String old = tokenServiceIssuingAt(Instant.now().minus(Duration.ofDays(7)).minusSeconds(5))
				.issueRefreshToken(userId);

		MvcResult result = postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"" + old + "\"}");

		assertThat(result.getResponse().getStatus()).isEqualTo(401);
	}

	@Test
	void refresh_returnsUnauthorized_whenUserNoLongerExists() throws Exception {
		Long userId = registerAna();
		String refreshToken = tokenService.issueRefreshToken(userId);
		DatabaseCleaner.clean(jdbcTemplate);

		MvcResult result = postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"" + refreshToken + "\"}");

		assertThat(result.getResponse().getStatus()).isEqualTo(401);
	}

}
