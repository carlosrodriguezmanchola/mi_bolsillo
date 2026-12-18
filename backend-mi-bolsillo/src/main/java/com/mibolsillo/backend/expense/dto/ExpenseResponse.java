package com.mibolsillo.backend.expense.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.mibolsillo.backend.expense.model.Expense;
import com.mibolsillo.backend.shared.dto.NamedReference;

/**
 * Gasto tal como lo devuelve la API. {@code subcategory} y {@code budget} van como {@code null}
 * cuando no aplican, y {@code createdAt} (fecha y hora de registro) si es un gasto anterior a ese
 * dato.
 */
public record ExpenseResponse(Long id, NamedReference category, NamedReference subcategory, String description,
		BigDecimal amount, String paymentMethod,
		@JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss")
		LocalDateTime transactionDate,
		@JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ss")
		LocalDateTime createdAt,
		BudgetStatus budget) {

	public static ExpenseResponse from(Expense expense) {
		var category = expense.getCategory();
		var subcategory = expense.getSubcategory();
		return new ExpenseResponse(expense.getId(), new NamedReference(category.getId(), category.getName()),
				subcategory == null ? null : new NamedReference(subcategory.getId(), subcategory.getName()),
				expense.getDescription(), expense.getAmount(), expense.getPaymentMethod(),
				expense.getTransactionDate(), expense.getCreatedAt(), null);
	}

	/** La misma respuesta con el consumo del presupuesto. */
	public ExpenseResponse withBudget(BudgetStatus status) {
		return new ExpenseResponse(id, category, subcategory, description, amount, paymentMethod, transactionDate,
				createdAt, status);
	}

}
