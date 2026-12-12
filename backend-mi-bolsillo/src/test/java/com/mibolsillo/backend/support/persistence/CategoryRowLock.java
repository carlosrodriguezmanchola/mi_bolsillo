package com.mibolsillo.backend.support.persistence;

import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Bloquea la fila de una categoría desde una prueba, hasta que termine su transacción.
 */
public final class CategoryRowLock {

	private CategoryRowLock() {
	}

	/**
	 * Bloqueo compartido: convive con la comprobación de la llave foránea al insertar un gasto
	 * ({@code for key share}) y solo hace esperar a quien pida la fila para modificarla o para
	 * serializar los gastos de la categoría.
	 */
	public static void share(JdbcTemplate jdbcTemplate, long categoryId) {
		jdbcTemplate.queryForObject("select id from categories where id = ? for share", Long.class, categoryId);
	}

}
