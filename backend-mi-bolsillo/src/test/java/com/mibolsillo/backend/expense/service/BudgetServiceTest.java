package com.mibolsillo.backend.expense.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.service.CategoryService;
import com.mibolsillo.backend.common.exception.BusinessRuleException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.expense.dto.BudgetStatus;
import com.mibolsillo.backend.expense.persistence.ExpenseRepository;
import com.mibolsillo.backend.shared.service.CurrentMonth;
import com.mibolsillo.backend.user.model.User;

@ExtendWith(MockitoExtension.class)
class BudgetServiceTest {

	private static final long USER_ID = 1L;
	private static final YearMonth MONTH = YearMonth.of(2026, 12);
	private static final String ALERT = "Superaste el presupuesto de esta categoría en este mes.";

	@Mock
	private ExpenseRepository expenseRepository;

	@Mock
	private CategoryService categoryService;

	@Mock
	private CurrentMonth currentMonth;

	private BudgetService budgetService;

	@BeforeEach
	void setUp() {
		budgetService = new BudgetService(expenseRepository, categoryService, currentMonth);
	}

	private static Category category(CategoryType type, String limit) {
		Category category = new Category(new User("Ana", "ana@correo.com", "$2a$hash"), "Comida", type, "icono",
				limit == null ? null : new BigDecimal(limit));
		ReflectionTestUtils.setField(category, "id", 3L);
		return category;
	}

	private void spent(String amount) {
		when(expenseRepository.sumAmount(USER_ID, 3L, LocalDateTime.of(2026, 12, 1, 0, 0),
				LocalDateTime.of(2027, 1, 1, 0, 0))).thenReturn(new BigDecimal(amount));
	}

	private BudgetStatus status(String limit, String amount) {
		spent(amount);
		return budgetService.statusFor(USER_ID, category(CategoryType.EXPENSE, limit), MONTH);
	}

	@Test
	void statusFor_reportsZero_whenThereAreNoExpenses() {
		BudgetStatus status = status("100", "0");

		assertThat(status.categoryId()).isEqualTo(3L);
		assertThat(status.month()).isEqualTo("2026-12");
		assertThat(status.spent()).isEqualTo(new BigDecimal("0.00"));
		assertThat(status.limit()).isEqualTo(new BigDecimal("100.00"));
		assertThat(status.usedPercentage()).isEqualTo(new BigDecimal("0.00"));
		assertThat(status.exceeded()).isFalse();
		assertThat(status.alert()).isNull();
	}

	@Test
	void statusFor_roundsThePercentageHalfUp() {
		assertThat(status("800", "1.00").usedPercentage()).isEqualTo(new BigDecimal("0.13"));
	}

	@Test
	void statusFor_alertsOnlyWhenTheLimitIsExceeded() {
		BudgetStatus equal = status("100", "100.00");
		assertThat(equal.exceeded()).isFalse();
		assertThat(equal.alert()).isNull();

		BudgetStatus over = status("100", "250.00");
		assertThat(over.usedPercentage()).isEqualTo(new BigDecimal("250.00"));
		assertThat(over.exceeded()).isTrue();
		assertThat(over.alert()).isEqualTo(ALERT);
	}

	@Test
	void statusFor_hasNoLimitPercentageNorAlert_withoutABudget() {
		BudgetStatus status = status(null, "40.00");

		assertThat(status.spent()).isEqualTo(new BigDecimal("40.00"));
		assertThat(status.limit()).isNull();
		assertThat(status.usedPercentage()).isNull();
		assertThat(status.exceeded()).isFalse();
		assertThat(status.alert()).isNull();
	}

	@Test
	void getForCategory_usesTheResolvedMonth() {
		when(categoryService.getOwned(USER_ID, 3L)).thenReturn(category(CategoryType.EXPENSE, "100"));
		when(currentMonth.resolve(null)).thenReturn(MONTH);
		spent("40.00");

		assertThat(budgetService.getForCategory(USER_ID, 3L, null).usedPercentage())
				.isEqualTo(new BigDecimal("40.00"));
	}

	@Test
	void getForCategory_rejectsIncomeCategories() {
		when(categoryService.getOwned(USER_ID, 3L)).thenReturn(category(CategoryType.INCOME, null));

		BusinessRuleException exception = catchThrowableOfType(BusinessRuleException.class,
				() -> budgetService.getForCategory(USER_ID, 3L, null));

		assertThat(exception.getField()).isEqualTo("categoryId");
		assertThat(exception).hasMessage("Solo las categorías de gasto tienen presupuesto.");
	}

	@Test
	void getForCategory_throwsNotFound_forAForeignCategory() {
		when(categoryService.getOwned(USER_ID, 9L))
				.thenThrow(new ResourceNotFoundException("La categoría no existe."));

		assertThatThrownBy(() -> budgetService.getForCategory(USER_ID, 9L, null))
				.isInstanceOf(ResourceNotFoundException.class);
	}

}
