package com.mibolsillo.backend.shared.service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

import org.springframework.stereotype.Component;

import com.mibolsillo.backend.config.TimeProperties;

/** Da la fecha y hora de "ahora" en la zona de la aplicación, por ejemplo para fechar un registro. */
@Component
public class CurrentDateTime {

	private final Clock clock;
	private final TimeProperties timeProperties;

	public CurrentDateTime(Clock clock, TimeProperties timeProperties) {
		this.clock = clock;
		this.timeProperties = timeProperties;
	}

	/**
	 * Ahora, hora local de la zona de la aplicación y sin fracciones de segundo. Se trunca, no se
	 * redondea: un instante nunca debe pasar al segundo siguiente (ni, con ello, al día siguiente).
	 */
	public LocalDateTime now() {
		return LocalDateTime.now(clock.withZone(timeProperties.timeZone())).truncatedTo(ChronoUnit.SECONDS);
	}

}
