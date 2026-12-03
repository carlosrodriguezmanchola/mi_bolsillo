package com.mibolsillo.backend.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.ZoneId;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

// Sin base de datos: solo comprueba el enlace y la validación de app.time-zone.
class TimePropertiesTest {

	private final ApplicationContextRunner runner = new ApplicationContextRunner()
			.withUserConfiguration(TimeConfig.class);

	@Test
	void bind_createsZoneId_whenZoneIsValid() {
		runner.withPropertyValues("app.time-zone=America/Bogota")
				.run(context -> assertThat(context.getBean(TimeProperties.class).timeZone())
						.isEqualTo(ZoneId.of("America/Bogota")));
	}

	@Test
	void startup_fails_whenZoneDoesNotExist() {
		runner.withPropertyValues("app.time-zone=Zona/Inexistente")
				.run(context -> assertThat(context).hasFailed());
	}

	@Test
	void startup_fails_whenZoneIsMissing() {
		runner.run(context -> assertThat(context).hasFailed());
	}

}
