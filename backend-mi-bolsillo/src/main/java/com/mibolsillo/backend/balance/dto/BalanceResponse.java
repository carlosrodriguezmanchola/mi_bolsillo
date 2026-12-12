package com.mibolsillo.backend.balance.dto;

import java.math.BigDecimal;

/**
 * Totales y saldos de un mes tal como los devuelve la API. Todos los valores tienen dos decimales.
 *
 * @param month              el mes calculado, {@code AAAA-MM}
 * @param incomeTotal        suma de los ingresos con fecha dentro del mes
 * @param expenseTotal       suma de los gastos con fecha dentro del mes
 * @param monthBalance       ingresos menos gastos del mes; puede ser negativo
 * @param accumulatedBalance ingresos menos gastos de todo el historial hasta el final del mes; puede
 *                           ser negativo
 */
public record BalanceResponse(String month, BigDecimal incomeTotal, BigDecimal expenseTotal,
		BigDecimal monthBalance, BigDecimal accumulatedBalance) {
}
