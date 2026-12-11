package com.mibolsillo.backend.expense.dto;

import java.math.BigDecimal;

/**
 * Consumo del presupuesto de una categoría de gasto en un mes. Sin límite, {@code limit},
 * {@code usedPercentage} y {@code alert} son {@code null}.
 *
 * @param month mes en formato {@code AAAA-MM}
 */
public record BudgetStatus(Long categoryId, String month, BigDecimal spent, BigDecimal limit,
		BigDecimal usedPercentage, boolean exceeded, String alert) {
}
