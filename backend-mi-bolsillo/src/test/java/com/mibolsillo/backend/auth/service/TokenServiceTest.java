package com.mibolsillo.backend.auth.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;

import com.mibolsillo.backend.common.exception.InvalidTokenException;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.JwtProperties;
import com.mibolsillo.backend.config.TokenType;

// Sin Spring ni base de datos: usa la clave, el codificador y los decodificadores reales con un reloj fijo.
class TokenServiceTest {

	private static final String SECRET = "clave-de-pruebas-solo-para-tests-0123456789";
	private static final Instant NOW = Instant.parse("2026-12-02T10:00:00Z");

	private final JwtConfig config = new JwtConfig();
	private final JwtProperties properties = new JwtProperties(SECRET, Duration.ofHours(1), Duration.ofDays(7));

	private TokenService tokenService(String secret, Instant decodeAt) {
		JwtProperties props = new JwtProperties(secret, Duration.ofHours(1), Duration.ofDays(7));
		SecretKey key = config.jwtSecretKey(props);
		Clock issueClock = Clock.fixed(NOW, ZoneOffset.UTC);
		Clock decodeClock = Clock.fixed(decodeAt, ZoneOffset.UTC);
		return new TokenService(config.jwtEncoder(key), config.refreshTokenDecoder(key, decodeClock), props, issueClock);
	}

	private TokenService tokenService() {
		return tokenService(SECRET, NOW);
	}

	private Jwt decodeAccess(String token) {
		SecretKey key = config.jwtSecretKey(properties);
		return config.accessTokenDecoder(key, Clock.fixed(NOW, ZoneOffset.UTC)).decode(token);
	}

	@Test
	void issueAccessToken_hasSubjectTypeAndOneHourExpiry() {
		Jwt jwt = decodeAccess(tokenService().issueAccessToken(42L));

		assertThat(jwt.getSubject()).isEqualTo("42");
		assertThat(jwt.getClaimAsString(TokenType.CLAIM)).isEqualTo("access");
		assertThat(jwt.getIssuedAt()).isEqualTo(NOW);
		assertThat(jwt.getExpiresAt()).isEqualTo(NOW.plus(Duration.ofHours(1)));
		assertThat(jwt.getHeaders().get("alg")).hasToString("HS256");
	}

	@Test
	void issueRefreshToken_hasRefreshTypeAndOneWeekExpiry() {
		String token = tokenService().issueRefreshToken(42L);

		SecretKey key = config.jwtSecretKey(properties);
		Jwt jwt = JwtConfig.buildDecoder(key, TokenType.REFRESH, Clock.fixed(NOW, ZoneOffset.UTC)).decode(token);
		assertThat(jwt.getSubject()).isEqualTo("42");
		assertThat(jwt.getClaimAsString(TokenType.CLAIM)).isEqualTo("refresh");
		assertThat(jwt.getExpiresAt()).isEqualTo(NOW.plus(Duration.ofDays(7)));
		assertThat(jwt.getHeaders().get("alg")).hasToString("HS256");
	}

	@Test
	void parseRefreshToken_returnsUserId_whenTokenIsValid() {
		TokenService service = tokenService();

		assertThat(service.parseRefreshToken(service.issueRefreshToken(42L))).isEqualTo(42L);
	}

	@Test
	void parseRefreshToken_stillValidSixDaysLater() {
		String token = tokenService().issueRefreshToken(42L);

		assertThat(tokenService(SECRET, NOW.plus(Duration.ofDays(6))).parseRefreshToken(token)).isEqualTo(42L);
	}

	@Test
	void parseRefreshToken_throwsInvalidToken_whenTokenIsAnAccessToken() {
		TokenService service = tokenService();

		assertThatThrownBy(() -> service.parseRefreshToken(service.issueAccessToken(42L)))
				.isInstanceOf(InvalidTokenException.class);
	}

	@Test
	void parseRefreshToken_throwsInvalidToken_whenTokenIsOlderThanOneWeek() {
		String token = tokenService().issueRefreshToken(42L);
		TokenService later = tokenService(SECRET, NOW.plus(Duration.ofDays(7)).plusSeconds(1));

		assertThatThrownBy(() -> later.parseRefreshToken(token)).isInstanceOf(InvalidTokenException.class);
	}

	@Test
	void parseRefreshToken_throwsInvalidToken_whenTokenIsTampered() {
		TokenService service = tokenService();
		String token = service.issueRefreshToken(42L);
		String[] parts = token.split("\\.");
		// Se altera el primer carácter de la firma: siempre cambia bits de la firma.
		char first = parts[2].charAt(0);
		String tamperedSignature = (first == 'A' ? 'B' : 'A') + parts[2].substring(1);
		String tampered = parts[0] + "." + parts[1] + "." + tamperedSignature;

		assertThatThrownBy(() -> service.parseRefreshToken(tampered)).isInstanceOf(InvalidTokenException.class);
	}

	@Test
	void parseRefreshToken_throwsInvalidToken_whenSignedWithAnotherSecret() {
		String foreign = tokenService("otra-clave-secreta-distinta-de-32-caracteres!!", NOW).issueRefreshToken(42L);

		assertThatThrownBy(() -> tokenService().parseRefreshToken(foreign)).isInstanceOf(InvalidTokenException.class);
	}

	@Test
	void parseRefreshToken_throwsInvalidToken_whenGarbage() {
		assertThatThrownBy(() -> tokenService().parseRefreshToken("esto-no-es-un-jwt"))
				.isInstanceOf(InvalidTokenException.class);
	}

	@Test
	void parseRefreshToken_throwsInvalidToken_whenSubjectIsNotANumber() {
		SecretKey key = config.jwtSecretKey(properties);
		JwtEncoder encoder = config.jwtEncoder(key);
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.subject("no-es-un-id")
				.issuedAt(NOW)
				.expiresAt(NOW.plusSeconds(60))
				.claim(TokenType.CLAIM, "refresh")
				.build();
		String token = encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
				.getTokenValue();

		assertThatThrownBy(() -> tokenService().parseRefreshToken(token)).isInstanceOf(InvalidTokenException.class);
	}

	@Test
	void ttls_matchConfiguration() {
		assertThat(tokenService().accessTokenTtl()).isEqualTo(Duration.ofHours(1));
		assertThat(tokenService().refreshTokenTtl()).isEqualTo(Duration.ofDays(7));
	}

}
