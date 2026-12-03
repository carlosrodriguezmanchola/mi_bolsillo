package com.mibolsillo.backend.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

// Sin Spring: valida las reglas de JwtProperties con Bean Validation.
class JwtPropertiesTest {

	private static ValidatorFactory factory;
	private static Validator validator;

	@BeforeAll
	static void setUp() {
		factory = Validation.buildDefaultValidatorFactory();
		validator = factory.getValidator();
	}

	@AfterAll
	static void tearDown() {
		factory.close();
	}

	private Set<ConstraintViolation<JwtProperties>> validate(String secret, Duration access, Duration refresh) {
		return validator.validate(new JwtProperties(secret, access, refresh));
	}

	@Test
	void validate_hasNoViolations_whenSecretHas32CharactersAndTtlsAreSet() {
		assertThat(validate("a".repeat(32), Duration.ofHours(1), Duration.ofDays(7))).isEmpty();
	}

	@Test
	void validate_rejectsBlankSecret() {
		assertThat(validate("  ", Duration.ofHours(1), Duration.ofDays(7))).isNotEmpty();
	}

	@Test
	void validate_rejectsSecretShorterThan32Characters() {
		assertThat(validate("a".repeat(31), Duration.ofHours(1), Duration.ofDays(7)))
				.extracting(ConstraintViolation::getMessage)
				.contains("JWT_SECRET debe tener mínimo 32 caracteres");
	}

	@Test
	void validate_rejectsMissingTtls() {
		assertThat(validate("a".repeat(32), null, null)).hasSize(2);
	}

}
