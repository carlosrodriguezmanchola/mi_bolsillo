package com.mibolsillo.backend.expense.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.service.CategoryService;
import com.mibolsillo.backend.common.exception.BusinessRuleException;
import com.mibolsillo.backend.expense.dto.BudgetStatus;
import com.mibolsillo.backend.expense.persistence.ExpenseRepository;
import com.mibolsillo.backend.shared.service.CurrentMonth;
import com.mibolsillo.backend.shared.service.MonthRange;

@Service
public class BudgetService {

	private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
	private static final String ALERT = "Superaste el presupuesto de esta categoría en este mes.";

	private final ExpenseRepository expenseRepository;
	private final CategoryService categoryService;
	private final CurrentMonth currentMonth;

	public BudgetService(ExpenseRepository expenseRepository, CategoryService categoryService,
			CurrentMonth currentMonth) {
		this.expenseRepository = expenseRepository;
		this.categoryService = categoryService;
		this.currentMonth = currentMonth;
	}

	/**
	 * Consumo de una categoría propia de gasto en un mes, calculado con su límite vigente. El
	 * porcentaje lleva 2 decimales (la mitad hacia arriba) y puede superar 100; solo hay alerta si el
	 * gasto es mayor que el límite.
	 */
	@Transactional(readOnly = true)
	public BudgetStatus statusFor(Long userId, Category category, YearMonth month) {
		MonthRange range = MonthRange.of(month);
		BigDecimal spent = expenseRepository.sumAmount(userId, category.getId(), range.from(), range.to())
				.setScale(2, RoundingMode.UNNECESSARY);
		BigDecimal limit = category.getBudgetLimit();
		BigDecimal usedPercentage = limit == null ? null
				: spent.multiply(HUNDRED).divide(limit, 2, RoundingMode.HALF_UP);
		boolean exceeded = limit != null && spent.compareTo(limit) > 0;
		return new BudgetStatus(category.getId(), month.toString(), spent, limit, usedPercentage, exceeded,
				exceeded ? ALERT : null);
	}

	/**
	 * Consumo de una categoría del usuario en el mes indicado o, si no se indica, en el actual.
	 *
	 * @param month {@code AAAA-MM} o {@code null}
	 * @throws BusinessRuleException si la categoría es de ingreso
	 */
	@Transactional(readOnly = true)
	public BudgetStatus getForCategory(Long userId, Long categoryId, String month) {
		Category category = categoryService.getOwned(userId, categoryId);
		if (category.getType() != CategoryType.EXPENSE) {
			throw new BusinessRuleException("categoryId", "Solo las categorías de gasto tienen presupuesto.");
		}
		return statusFor(userId, category, currentMonth.resolve(month));
	}

}
