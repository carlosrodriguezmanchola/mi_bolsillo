package com.mibolsillo.backend.shared.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

import com.mibolsillo.backend.config.TimeProperties;

class CurrentMonthTest {

	// 1 de diciembre a las 03:00 UTC: en Bogotá todavía es 30 de noviembre.
	private final Clock clock = Clock.fixed(Instant.parse("2026-12-01T03:00:00Z"), ZoneOffset.UTC);

	private CurrentMonth currentMonth(String zone) {
		return new CurrentMonth(clock, new TimeProperties(ZoneId.of(zone)));
	}

	@Test
	void resolve_usesTheApplicationZone_whenNoMonthIsGiven() {
		assertThat(currentMonth("America/Bogota").resolve(null)).isEqualTo(YearMonth.of(2026, 11));
		assertThat(currentMonth("UTC").resolve(null)).isEqualTo(YearMonth.of(2026, 12));
	}

	@Test
	void resolve_prefersTheGivenMonth() {
		assertThat(currentMonth("America/Bogota").resolve("2025-03")).isEqualTo(YearMonth.of(2025, 3));
	}

}
