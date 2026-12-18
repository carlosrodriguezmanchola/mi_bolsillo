package com.mibolsillo.backend.shared.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

import com.mibolsillo.backend.config.TimeProperties;

class CurrentDateTimeTest {

	private static CurrentDateTime currentDateTime(String instant, String zone) {
		Clock clock = Clock.fixed(Instant.parse(instant), ZoneOffset.UTC);
		return new CurrentDateTime(clock, new TimeProperties(ZoneId.of(zone)));
	}

	@Test
	void now_usesTheApplicationZone_withoutFractionsOfSecond() {
		// 14:15:42,987 UTC son las 09:15:42 en Bogotá: se trunca, no se redondea a las 09:15:43.
		CurrentDateTime bogota = currentDateTime("2026-12-11T14:15:42.987654321Z", "America/Bogota");

		assertThat(bogota.now()).isEqualTo(LocalDateTime.of(2026, 12, 11, 9, 15, 42));
	}

	@Test
	void now_changesWithTheZone() {
		CurrentDateTime tokyo = currentDateTime("2026-12-11T14:15:42Z", "Asia/Tokyo");

		assertThat(tokyo.now()).isEqualTo(LocalDateTime.of(2026, 12, 11, 23, 15, 42));
	}

	@Test
	void now_crossesTheDay_inTheApplicationZone() {
		// 03:00 UTC del 12 es todavía 22:00 del 11 en Bogotá.
		CurrentDateTime bogota = currentDateTime("2026-12-12T03:00:00Z", "America/Bogota");

		assertThat(bogota.now()).isEqualTo(LocalDateTime.of(2026, 12, 11, 22, 0, 0));
	}

}
