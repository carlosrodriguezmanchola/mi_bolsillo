package com.mibolsillo.backend.shared.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import com.mibolsillo.backend.common.exception.InvalidFieldsException;
import com.mibolsillo.backend.common.exception.InvalidFieldsException.FieldMessage;
import com.mibolsillo.backend.shared.dto.StrictLocalDateTimeDeserializer;

import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.annotation.JsonDeserialize;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

class MergePatcherTest {

	record Sample(
			@NotBlank(message = "El nombre es obligatorio") String name,
			String note,
			@NotNull(message = "El valor es obligatorio") BigDecimal amount,
			@JsonDeserialize(using = StrictLocalDateTimeDeserializer.class) LocalDateTime at) {

		Sample {
			name = name == null ? null : name.strip();
		}

	}

	private static final Sample CURRENT =
			new Sample("Comida", "nota", new BigDecimal("100.00"), LocalDateTime.of(2026, 12, 2, 10, 30));

	private static ValidatorFactory factory;

	private final JsonMapper mapper = JsonMapper.builder()
			.enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS)
			.build();

	@BeforeAll
	static void setUp() {
		factory = Validation.buildDefaultValidatorFactory();
	}

	@AfterAll
	static void tearDown() {
		factory.close();
	}

	private Sample apply(String json) {
		return new MergePatcher(mapper, factory.getValidator())
				.apply(CURRENT, (ObjectNode) mapper.readTree(json), Sample.class);
	}

	private FieldMessage rejected(String json) {
		InvalidFieldsException exception = catchThrowableOfType(InvalidFieldsException.class, () -> apply(json));
		assertThat(exception).isNotNull();
		return exception.getFields().getFirst();
	}

	@Test
	void apply_keepsAbsentFields() {
		Sample result = apply("{\"note\": \"otra\"}");

		assertThat(result.name()).isEqualTo("Comida");
		assertThat(result.note()).isEqualTo("otra");
		assertThat(result.amount()).isEqualByComparingTo("100.00");
		assertThat(result.at()).isEqualTo(CURRENT.at());
	}

	@Test
	void apply_removesOptionalFieldWithNull() {
		assertThat(apply("{\"note\": null}").note()).isNull();
	}

	@Test
	void apply_keepsExactDecimals() {
		assertThat(apply("{\"amount\": 9999999999.99}").amount()).isEqualTo(new BigDecimal("9999999999.99"));
	}

	@Test
	void apply_normalizesThroughTheCompactConstructor() {
		assertThat(apply("{\"name\": \"  Casa  \"}").name()).isEqualTo("Casa");
	}

	@Test
	void apply_rejectsNullOnRequiredField() {
		assertThat(rejected("{\"amount\": null}"))
				.isEqualTo(new FieldMessage("amount", "El valor es obligatorio"));
	}

	@Test
	void apply_rejectsUnknownField() {
		assertThat(rejected("{\"type\": \"INCOME\"}"))
				.isEqualTo(new FieldMessage("type", "Este campo no se puede modificar."));
	}

	@Test
	void apply_rejectsDateWithZoneNamingTheField() {
		assertThat(rejected("{\"at\": \"2026-12-02T10:30:00Z\"}").field()).isEqualTo("at");
	}

	@Test
	void apply_rejectsUnreadableNumberNamingTheField() {
		assertThat(rejected("{\"amount\": \"abc\"}")).isEqualTo(new FieldMessage("amount", "Valor no válido"));
	}

	@Test
	void apply_rejectsBeanValidationViolations() {
		assertThat(rejected("{\"name\": \"   \"}"))
				.isEqualTo(new FieldMessage("name", "El nombre es obligatorio"));
	}

}
