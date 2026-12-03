package com.mibolsillo.backend.shared.service;

import java.time.Clock;
import java.time.YearMonth;

import org.springframework.stereotype.Component;

import com.mibolsillo.backend.config.TimeProperties;

/** Decide el mes que se consulta: el indicado o, por defecto, el actual en la zona de la aplicación. */
@Component
public class CurrentMonth {

	private final Clock clock;
	private final TimeProperties timeProperties;

	public CurrentMonth(Clock clock, TimeProperties timeProperties) {
		this.clock = clock;
		this.timeProperties = timeProperties;
	}

	/**
	 * @param month {@code AAAA-MM} ya validado, o {@code null} para el mes actual
	 */
	public YearMonth resolve(String month) {
		return month == null ? YearMonth.now(clock.withZone(timeProperties.timeZone())) : YearMonth.parse(month);
	}

}
