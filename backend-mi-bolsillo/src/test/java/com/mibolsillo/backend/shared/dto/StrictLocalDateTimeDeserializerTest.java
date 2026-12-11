package com.mibolsillo.backend.shared.dto;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import tools.jackson.databind.annotation.JsonDeserialize;
import tools.jackson.databind.exc.MismatchedInputException;
import tools.jackson.databind.json.JsonMapper;

class StrictLocalDateTimeDeserializerTest {

	record Holder(@JsonDeserialize(using = StrictLocalDateTimeDeserializer.class) LocalDateTime at) {
	}

	private final JsonMapper mapper = JsonMapper.builder().build();

	private LocalDateTime read(String jsonValue) {
		return mapper.readValue("{\"at\": " + jsonValue + "}", Holder.class).at();
	}

	@Test
	void deserialize_acceptsDateTimeWithoutZone() {
		assertThat(read("\"2026-12-02T10:30\"")).isEqualTo(LocalDateTime.of(2026, 12, 2, 10, 30));
		assertThat(read("\"2026-12-02T10:30:00\"")).isEqualTo(LocalDateTime.of(2026, 12, 2, 10, 30));
		assertThat(read("\"2026-12-02T23:59:59.999999999\""))
				.isEqualTo(LocalDateTime.of(2026, 12, 2, 23, 59, 59, 999_999_999));
	}

	@Test
	void deserialize_keepsNull() {
		assertThat(read("null")).isNull();
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"\"2026-12-02T10:30:00Z\"",
			"\"2026-12-02T10:30:00+02:00\"",
			"[2026,12,2,10,30]",
			"\"\"",
			"\"+12026-01-01T00:00:00\"",
			"\"0000-01-01T00:00\"",
			"\"2026-02-30T10:00\"",
			"\"2026-12-02\"",
			"123"
	})
	void deserialize_rejectsAnythingElse(String jsonValue) {
		assertThatThrownBy(() -> read(jsonValue)).isInstanceOf(MismatchedInputException.class);
	}

}
