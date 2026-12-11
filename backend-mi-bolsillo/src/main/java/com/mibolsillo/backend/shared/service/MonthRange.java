package com.mibolsillo.backend.shared.service;

import java.time.LocalDateTime;
import java.time.YearMonth;

/** Intervalo de un mes: desde su primer instante (incluido) hasta el del mes siguiente (excluido). */
public record MonthRange(LocalDateTime from, LocalDateTime to) {

	/** Formato {@code AAAA-MM} admitido en las peticiones. */
	public static final String PATTERN = "^(?!0000)\\d{4}-(0[1-9]|1[0-2])$";

	public static MonthRange of(YearMonth month) {
		return new MonthRange(month.atDay(1).atStartOfDay(), month.plusMonths(1).atDay(1).atStartOfDay());
	}

}
