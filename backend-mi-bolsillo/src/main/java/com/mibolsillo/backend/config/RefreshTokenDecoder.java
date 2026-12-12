package com.mibolsillo.backend.config;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;

/**
 * Decodificador de tokens de renovación. Es una clase propia y no un {@link JwtDecoder} para que
 * no compita con el decodificador de acceso que usa el filtro de recursos protegidos.
 */
public class RefreshTokenDecoder {

    private final JwtDecoder delegate;

    RefreshTokenDecoder(JwtDecoder delegate) {
        this.delegate = delegate;
    }

    /**
     * Decodifica y valida un token de renovación: firma HS256, vigencia y {@code token_type = refresh}.
     *
     * @throws JwtException si el token está alterado, vencido, firmado con otra clave o es de otro tipo
     */
    public Jwt decode(String token) throws JwtException {
        return delegate.decode(token);
    }

}
