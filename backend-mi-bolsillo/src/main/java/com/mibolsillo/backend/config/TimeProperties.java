package com.mibolsillo.backend.config;

import java.time.ZoneId;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotNull;

/**
 * Zona horaria única de la aplicación ({@code app.time-zone}). Las fechas de los movimientos se
 * guardan tal como las indica el usuario; la zona decide cuál es el mes actual. Un valor no válido
 * impide arrancar.
 */
@Validated
@ConfigurationProperties("app")
public record TimeProperties(
		@NotNull(message = "La zona horaria de la aplicación es obligatoria") ZoneId timeZone) {
}
