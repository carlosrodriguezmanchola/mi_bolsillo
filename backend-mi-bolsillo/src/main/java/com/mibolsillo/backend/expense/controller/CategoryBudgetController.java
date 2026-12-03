package com.mibolsillo.backend.expense.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mibolsillo.backend.expense.dto.BudgetStatus;
import com.mibolsillo.backend.expense.service.BudgetService;
import com.mibolsillo.backend.shared.controller.CurrentUser;
import com.mibolsillo.backend.shared.service.MonthRange;

import jakarta.validation.constraints.Pattern;

/**
 * Consumo del presupuesto de una categoría de gasto. La ruta cuelga de la categoría, pero el cálculo
 * pertenece a los gastos.
 */
@RestController
public class CategoryBudgetController {

	private final BudgetService budgetService;

	public CategoryBudgetController(BudgetService budgetService) {
		this.budgetService = budgetService;
	}

	@GetMapping("/api/v1/categories/{categoryId}/budget")
	public BudgetStatus budget(@AuthenticationPrincipal Jwt jwt, @PathVariable Long categoryId,
			@RequestParam(required = false)
			@Pattern(regexp = MonthRange.PATTERN, message = "El mes debe tener el formato AAAA-MM") String month) {
		return budgetService.getForCategory(CurrentUser.id(jwt), categoryId, month);
	}

}
