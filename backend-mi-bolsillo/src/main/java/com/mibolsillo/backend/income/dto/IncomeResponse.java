package com.mibolsillo.backend.income.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.mibolsillo.backend.income.model.Income;
import com.mibolsillo.backend.shared.dto.NamedReference;

/**
 * Ingreso tal como lo devuelve la API. {@code subcategory} va como {@code null} si no tiene y
 * {@code createdAt} (fecha y hora de registro) si es un ingreso anterior a ese dato.
 */
public record IncomeResponse(Long id, NamedReference category, NamedReference subcategory, String description,
		BigDecimal amount, String receiptMethod,
		@JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss")
		LocalDateTime transactionDate,
		@JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss")
		LocalDateTime createdAt) {

	public static IncomeResponse from(Income income) {
		var category = income.getCategory();
		var subcategory = income.getSubcategory();
		return new IncomeResponse(income.getId(), new NamedReference(category.getId(), category.getName()),
				subcategory == null ? null : new NamedReference(subcategory.getId(), subcategory.getName()),
				income.getDescription(), income.getAmount(), income.getReceiptMethod(), income.getTransactionDate(),
				income.getCreatedAt());
	}

}
