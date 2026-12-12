package com.mibolsillo.backend.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

// Sin Spring: comprueba el decodificador de acceso con claves y relojes reales/fijos.
class JwtConfigTest {

	private static final String SECRET = "clave-de-pruebas-solo-para-tests-0123456789";
	private static final Instant NOW = Instant.parse("2026-12-02T10:00:00Z");

	private final JwtConfig config = new JwtConfig();
	private final SecretKey key = config.jwtSecretKey(new JwtProperties(SECRET, Duration.ofHours(1), Duration.ofDays(7)));

	private JwtDecoder accessDecoderAt(Instant instant) {
		return config.accessTokenDecoder(key, Clock.fixed(instant, ZoneOffset.UTC));
	}

	private String token(SecretKey signingKey, MacAlgorithm algorithm, String type, Instant expiresAt) {
		JwtClaimsSet.Builder claims = JwtClaimsSet.builder().subject("1").issuedAt(NOW);
		if (expiresAt != null) {
			claims.expiresAt(expiresAt);
		}
		if (type != null) {
			claims.claim(TokenType.CLAIM, type);
		}
		return new NimbusJwtEncoder(new ImmutableSecret<>(signingKey))
				.encode(JwtEncoderParameters.from(JwsHeader.with(algorithm).build(), claims.build()))
				.getTokenValue();
	}

	private String validAccessToken() {
		return token(key, MacAlgorithm.HS256, "access", NOW.plus(Duration.ofHours(1)));
	}

	@Test
	void accessDecoder_acceptsValidAccessToken() {
		Jwt jwt = accessDecoderAt(NOW).decode(validAccessToken());

		assertThat(jwt.getSubject()).isEqualTo("1");
	}

	@Test
	void accessDecoder_rejectsRefreshToken() {
		String refresh = token(key, MacAlgorithm.HS256, "refresh", NOW.plus(Duration.ofDays(7)));

		assertThatThrownBy(() -> accessDecoderAt(NOW).decode(refresh)).isInstanceOf(JwtException.class);
	}

	@Test
	void accessDecoder_rejectsTokenWithoutType() {
		String untyped = token(key, MacAlgorithm.HS256, null, NOW.plus(Duration.ofHours(1)));

		assertThatThrownBy(() -> accessDecoderAt(NOW).decode(untyped)).isInstanceOf(JwtException.class);
	}

	@Test
	void accessDecoder_rejectsTokenWithoutExpiration() {
		String noExp = token(key, MacAlgorithm.HS256, "access", null);

		assertThatThrownBy(() -> accessDecoderAt(NOW).decode(noExp)).isInstanceOf(JwtException.class);
	}

	@Test
	void accessDecoder_rejectsExpiredToken_withoutClockSkewTolerance() {
		String token = validAccessToken();

		// Un segundo después del vencimiento ya se rechaza (el validador por defecto toleraría 60 s).
		Instant oneSecondAfterExpiry = NOW.plus(Duration.ofHours(1)).plusSeconds(1);
		assertThatThrownBy(() -> accessDecoderAt(oneSecondAfterExpiry).decode(token)).isInstanceOf(JwtException.class);
	}

	@Test
	void accessDecoder_rejectsTamperedToken() {
		String[] parts = validAccessToken().split("\\.");
		char first = parts[2].charAt(0);
		String tampered = parts[0] + "." + parts[1] + "." + (first == 'A' ? 'B' : 'A') + parts[2].substring(1);

		assertThatThrownBy(() -> accessDecoderAt(NOW).decode(tampered)).isInstanceOf(JwtException.class);
	}

	@Test
	void accessDecoder_rejectsTokenSignedWithAnotherSecret() {
		SecretKey other = new SecretKeySpec("otra-clave-secreta-distinta-de-32-caracteres!!".getBytes(StandardCharsets.UTF_8),
				"HmacSHA256");
		String foreign = token(other, MacAlgorithm.HS256, "access", NOW.plus(Duration.ofHours(1)));

		assertThatThrownBy(() -> accessDecoderAt(NOW).decode(foreign)).isInstanceOf(JwtException.class);
	}

	@Test
	void accessDecoder_rejectsOtherAlgorithms() {
		// Token HS512 firmado con una clave de 64 bytes: el decodificador solo acepta HS256.
		SecretKey longKey = new SecretKeySpec("0123456789".repeat(7).getBytes(StandardCharsets.UTF_8), "HmacSHA512");
		String hs512 = token(longKey, MacAlgorithm.HS512, "access", NOW.plus(Duration.ofHours(1)));

		assertThatThrownBy(() -> accessDecoderAt(NOW).decode(hs512)).isInstanceOf(JwtException.class);
	}

	@Test
	void accessDecoder_rejectsUnsignedTokenWithAlgNone() {
		Base64.Encoder b64 = Base64.getUrlEncoder().withoutPadding();
		String header = b64.encodeToString("{\"alg\":\"none\"}".getBytes(StandardCharsets.UTF_8));
		String payload = b64.encodeToString(
				("{\"sub\":\"1\",\"token_type\":\"access\",\"exp\":" + NOW.plus(Duration.ofHours(1)).getEpochSecond() + "}")
						.getBytes(StandardCharsets.UTF_8));
		String unsigned = header + "." + payload + ".";

		assertThatThrownBy(() -> accessDecoderAt(NOW).decode(unsigned)).isInstanceOf(JwtException.class);
	}

}
