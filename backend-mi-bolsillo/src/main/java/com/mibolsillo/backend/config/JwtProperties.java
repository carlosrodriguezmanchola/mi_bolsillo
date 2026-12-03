package com.mibolsillo.backend.config;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Configuración de los tokens JWT leída de {@code app.security.jwt.*}.
 *
 * @param secret          clave secreta para firmar con HS256 (variable JWT_SECRET)
 * @param accessTokenTtl  vigencia del token de acceso
 * @param refreshTokenTtl vigencia del token de renovación
 */
@Validated
@ConfigurationProperties("app.security.jwt")
public record JwtProperties(
        @NotBlank(message = "JWT_SECRET es obligatoria")
        @Size(min = 32, message = "JWT_SECRET debe tener mínimo 32 caracteres")
        String secret,
        @NotNull(message = "El tiempo de vigencia del token de acceso es obligatorio")
        Duration accessTokenTtl,
        @NotNull(message = "El tiempo de vigencia del token de renovación es obligatorio")
        Duration refreshTokenTtl) {
}
