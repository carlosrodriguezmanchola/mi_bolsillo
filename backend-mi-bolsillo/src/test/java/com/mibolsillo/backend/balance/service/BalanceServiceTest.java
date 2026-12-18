package com.mibolsillo.backend.balance.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.mibolsillo.backend.balance.dto.BalanceResponse;
import com.mibolsillo.backend.expense.service.ExpenseService;
import com.mibolsillo.backend.income.service.IncomeService;
import com.mibolsillo.backend.shared.service.CurrentMonth;

@ExtendWith(MockitoExtension.class)
class BalanceServiceTest {

	private static final long USER_ID = 1L;
	private static final LocalDateTime FROM = LocalDateTime.of(2026, 12, 1, 0, 0);
	private static final LocalDateTime TO = LocalDateTime.of(2027, 1, 1, 0, 0);

	@Mock
	private IncomeService incomeService;

	@Mock
	private ExpenseService expenseService;

	@Mock
	private CurrentMonth currentMonth;

	private BalanceService balanceService;

	@BeforeEach
	void setUp() {
		balanceService = new BalanceService(incomeService, expenseService, currentMonth);
		lenient().when(currentMonth.resolve("2026-12")).thenReturn(YearMonth.of(2026, 12));
	}

	private void sums(String monthIncome, String monthExpense, String priorIncome, String priorExpense) {
		when(incomeService.sumInRange(USER_ID, FROM, TO)).thenReturn(new BigDecimal(monthIncome));
		when(expenseService.sumInRange(USER_ID, FROM, TO)).thenReturn(new BigDecimal(monthExpense));
		when(incomeService.sumBefore(USER_ID, FROM)).thenReturn(new BigDecimal(priorIncome));
		when(expenseService.sumBefore(USER_ID, FROM)).thenReturn(new BigDecimal(priorExpense));
	}

	@Test
	void balance_addsThePreviousHistoryToTheMonthBalance() {
		sums("3000000.00", "1250500.00", "500000.00", "200000.00");

		BalanceResponse response = balanceService.balance(USER_ID, "2026-12");

		assertThat(response.month()).isEqualTo("2026-12");
		assertThat(response.incomeTotal()).isEqualTo(new BigDecimal("3000000.00"));
		assertThat(response.expenseTotal()).isEqualTo(new BigDecimal("1250500.00"));
		assertThat(response.monthBalance()).isEqualTo(new BigDecimal("1749500.00"));
		// (500000 - 200000) de lo anterior al mes + 1749500 del mes.
		assertThat(response.accumulatedBalance()).isEqualTo(new BigDecimal("2049500.00"));
	}

	@Test
	void balance_canBeNegative_inTheMonthAndInTheAccumulated() {
		sums("100.00", "400.50", "0.00", "1000.00");

		BalanceResponse response = balanceService.balance(USER_ID, "2026-12");

		assertThat(response.monthBalance()).isEqualTo(new BigDecimal("-300.50"));
		assertThat(response.accumulatedBalance()).isEqualTo(new BigDecimal("-1300.50"));
	}

	@Test
	void balance_isZeroWithScaleTwo_whenThereAreNoMovements() {
		sums("0.00", "0.00", "0.00", "0.00");

		BalanceResponse response = balanceService.balance(USER_ID, "2026-12");

		assertThat(response.incomeTotal()).isEqualTo(new BigDecimal("0.00"));
		assertThat(response.expenseTotal()).isEqualTo(new BigDecimal("0.00"));
		assertThat(response.monthBalance()).isEqualTo(new BigDecimal("0.00"));
		assertThat(response.accumulatedBalance()).isEqualTo(new BigDecimal("0.00"));
	}

	@Test
	void balance_usesTheMonthOfTheApplication_whenNoMonthIsGiven() {
		when(currentMonth.resolve(null)).thenReturn(YearMonth.of(2026, 12));
		sums("10.00", "4.00", "0.00", "0.00");

		BalanceResponse response = balanceService.balance(USER_ID, null);

		assertThat(response.month()).isEqualTo("2026-12");
		assertThat(response.monthBalance()).isEqualTo(new BigDecimal("6.00"));
	}

}
