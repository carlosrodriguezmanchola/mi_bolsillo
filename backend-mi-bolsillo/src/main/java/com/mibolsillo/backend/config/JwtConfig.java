package com.mibolsillo.backend.config;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import com.nimbusds.jose.jwk.source.ImmutableSecret;

/**
 * Infraestructura JWT con Nimbus: clave HS256, codificador y los dos decodificadores (acceso y
 * renovación). No se usan librerías de terceros.
 */
@Configuration
@EnableConfigurationProperties(JwtProperties.class)
public class JwtConfig {

    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }

    /**
     * Clave HMAC construida con los bytes UTF-8 de {@code JWT_SECRET}.
     */
    @Bean
    public SecretKey jwtSecretKey(JwtProperties properties) {
        return new SecretKeySpec(properties.secret().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    @Bean
    public JwtEncoder jwtEncoder(SecretKey jwtSecretKey) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtSecretKey));
    }

    /**
     * Decodificador que usa el filtro de recursos protegidos: solo acepta tokens de acceso.
     */
    @Bean
    public JwtDecoder accessTokenDecoder(SecretKey jwtSecretKey, Clock clock) {
        return buildDecoder(jwtSecretKey, TokenType.ACCESS, clock);
    }

    /**
     * Decodificador de {@code /auth/refresh}: solo acepta tokens de renovación.
     */
    @Bean
    public RefreshTokenDecoder refreshTokenDecoder(SecretKey jwtSecretKey, Clock clock) {
        return new RefreshTokenDecoder(buildDecoder(jwtSecretKey, TokenType.REFRESH, clock));
    }

    /**
     * Decodificador HS256 (rechaza cualquier otro algoritmo) que valida la vigencia sin
     * tolerancia de reloj y exige el tipo de token indicado. No se usa
     * {@code JwtValidators.createDefault()} porque tolera 60 segundos de vencimiento.
     */
    public static JwtDecoder buildDecoder(SecretKey secretKey, TokenType expectedType, Clock clock) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(secretKey)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
        JwtTimestampValidator timestampValidator = new JwtTimestampValidator(Duration.ZERO);
        timestampValidator.setClock(clock);
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(List.of(
                timestampValidator,
                expirationRequired(),
                tokenTypeValidator(expectedType))));
        return decoder;
    }

    private static OAuth2TokenValidator<Jwt> expirationRequired() {
        return jwt -> jwt.getExpiresAt() != null
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(
                new OAuth2Error("invalid_token", "El token no tiene fecha de vencimiento.", null));
    }

    private static OAuth2TokenValidator<Jwt> tokenTypeValidator(TokenType expectedType) {
        return jwt -> expectedType.claimValue().equals(jwt.getClaimAsString(TokenType.CLAIM))
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(
                new OAuth2Error("invalid_token", "El token no es del tipo esperado.", null));
    }

}
