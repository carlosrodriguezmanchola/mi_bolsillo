package com.mibolsillo.backend.shared.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDateTime;
import java.time.YearMonth;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class MonthRangeTest {

	@Test
	void of_goesFromTheFirstDayToTheFirstDayOfTheNextMonth() {
		MonthRange range = MonthRange.of(YearMonth.of(2026, 2));

		assertThat(range.from()).isEqualTo(LocalDateTime.of(2026, 2, 1, 0, 0));
		assertThat(range.to()).isEqualTo(LocalDateTime.of(2026, 3, 1, 0, 0));
	}

	@Test
	void of_crossesTheYear_inDecember() {
		MonthRange range = MonthRange.of(YearMonth.of(2026, 12));

		assertThat(range.from()).isEqualTo(LocalDateTime.of(2026, 12, 1, 0, 0));
		assertThat(range.to()).isEqualTo(LocalDateTime.of(2027, 1, 1, 0, 0));
	}

	@ParameterizedTest
	@ValueSource(strings = { "2026-01", "2026-12", "0001-01" })
	void pattern_acceptsYearAndMonth(String month) {
		assertThat(month).matches(MonthRange.PATTERN);
	}

	@ParameterizedTest
	@ValueSource(strings = { "2026-13", "2026-00", "2026", "12", "0000-01", "2026-1", "+12026-01", "" })
	void pattern_rejectsAnythingElse(String month) {
		assertThat(month).doesNotMatch(MonthRange.PATTERN);
	}

}
