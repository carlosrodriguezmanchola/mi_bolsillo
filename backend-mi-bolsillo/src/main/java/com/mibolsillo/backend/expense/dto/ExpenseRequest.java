package com.mibolsillo.backend.expense.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.mibolsillo.backend.expense.model.Expense;
import com.mibolsillo.backend.shared.dto.StrictLocalDateTimeDeserializer;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * Datos de un gasto: es el cuerpo de {@code POST} y {@code PUT} y la base sobre la que se aplica un
 * {@code PATCH}. Los espacios extremos de los textos se ignoran.
 */
public record ExpenseRequest(
		@NotNull(message = "La categoría es obligatoria")
		Long categoryId,

		Long subcategoryId,

		@NotBlank(message = "La descripción es obligatoria")
		@Size(max = 150, message = "La descripción no puede superar los 150 caracteres")
		String description,

		@NotNull(message = "El valor es obligatorio")
		@Positive(message = "El valor debe ser mayor que cero")
		@Digits(integer = 10, fraction = 2, message = "El valor admite hasta 10 dígitos enteros y 2 decimales")
		BigDecimal amount,

		@NotBlank(message = "El método de pago es obligatorio")
		@Size(max = 50, message = "El método de pago no puede superar los 50 caracteres")
		String paymentMethod,

		@NotNull(message = "La fecha y hora es obligatoria")
		@JsonDeserialize(using = StrictLocalDateTimeDeserializer.class)
		LocalDateTime transactionDate) {

	public ExpenseRequest {
		description = description == null ? null : description.strip();
		paymentMethod = paymentMethod == null ? null : paymentMethod.strip();
	}

	/** Petición equivalente al estado actual del gasto. */
	public static ExpenseRequest from(Expense expense) {
		return new ExpenseRequest(expense.getCategory().getId(),
				expense.getSubcategory() == null ? null : expense.getSubcategory().getId(),
				expense.getDescription(), expense.getAmount(), expense.getPaymentMethod(),
				expense.getTransactionDate());
	}

}
