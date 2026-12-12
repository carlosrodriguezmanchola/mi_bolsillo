package com.mibolsillo.backend.support.persistence;

import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Vacía la base entre pruebas de integración. Borrar los usuarios arrastra todos sus datos.
 */
public final class DatabaseCleaner {

	private DatabaseCleaner() {
	}

	/**
	 * @throws IllegalStateException si la conexión no es de pruebas, para no borrar datos de
	 *                               desarrollo
	 */
	public static void clean(JdbcTemplate jdbcTemplate) {
		Boolean isTestTarget = jdbcTemplate.queryForObject(
				"select current_schema() = 'pruebas' or current_database() like '%\\_test'", Boolean.class);
		if (!Boolean.TRUE.equals(isTestTarget)) {
			throw new IllegalStateException(
					"La limpieza solo se permite en el esquema 'pruebas' o en una base terminada en _test");
		}
		jdbcTemplate.execute("truncate table users restart identity cascade");
	}

}
