package com.mibolsillo.backend.auth.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Service;

import com.mibolsillo.backend.common.exception.InvalidTokenException;
import com.mibolsillo.backend.config.JwtProperties;
import com.mibolsillo.backend.config.RefreshTokenDecoder;
import com.mibolsillo.backend.config.TokenType;

/** Emite los tokens de la sesión (JWT HS256) y valida el token de renovación. */
@Service
public class TokenService {

	private final JwtEncoder jwtEncoder;
	private final RefreshTokenDecoder refreshTokenDecoder;
	private final JwtProperties properties;
	private final Clock clock;

	public TokenService(JwtEncoder jwtEncoder, RefreshTokenDecoder refreshTokenDecoder,
			JwtProperties properties, Clock clock) {
		this.jwtEncoder = jwtEncoder;
		this.refreshTokenDecoder = refreshTokenDecoder;
		this.properties = properties;
		this.clock = clock;
	}

	/** Emite un token de acceso para el usuario, con la vigencia configurada (1 hora). */
	public String issueAccessToken(Long userId) {
		return issue(userId, TokenType.ACCESS, properties.accessTokenTtl());
	}

	/** Emite un token de renovación para el usuario, con la vigencia configurada (1 semana). */
	public String issueRefreshToken(Long userId) {
		return issue(userId, TokenType.REFRESH, properties.refreshTokenTtl());
	}

	public Duration accessTokenTtl() {
		return properties.accessTokenTtl();
	}

	public Duration refreshTokenTtl() {
		return properties.refreshTokenTtl();
	}

	/**
	 * Valida un token de renovación y devuelve el id del usuario. Solo se aceptan tokens de
	 * renovación vigentes y firmados con la clave del servidor; un token de acceso no sirve.
	 *
	 * @throws InvalidTokenException si el token no es válido, ya venció o su {@code sub} no es un id
	 */
	public Long parseRefreshToken(String token) {
		try {
			Jwt jwt = refreshTokenDecoder.decode(token);
			return Long.valueOf(jwt.getSubject());
		} catch (JwtException | NumberFormatException e) {
			throw new InvalidTokenException();
		}
	}

	private String issue(Long userId, TokenType type, Duration ttl) {
		Instant now = clock.instant();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.subject(String.valueOf(userId))
				.issuedAt(now)
				.expiresAt(now.plus(ttl))
				.claim(TokenType.CLAIM, type.claimValue())
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		return jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
	}

}
