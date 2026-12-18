package com.mibolsillo.backend.balance.service;

import java.math.BigDecimal;
import java.time.YearMonth;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mibolsillo.backend.balance.dto.BalanceResponse;
import com.mibolsillo.backend.expense.service.ExpenseService;
import com.mibolsillo.backend.income.service.IncomeService;
import com.mibolsillo.backend.shared.service.CurrentMonth;
import com.mibolsillo.backend.shared.service.MonthRange;

/** Totales y saldos de un mes. Los módulos de ingresos y gastos aportan las sumas. */
@Service
public class BalanceService {

	private final IncomeService incomeService;
	private final ExpenseService expenseService;
	private final CurrentMonth currentMonth;

	public BalanceService(IncomeService incomeService, ExpenseService expenseService, CurrentMonth currentMonth) {
		this.incomeService = incomeService;
		this.expenseService = expenseService;
		this.currentMonth = currentMonth;
	}

	/**
	 * Calcula los totales del mes y los dos saldos del usuario. El saldo del mes es ingresos menos
	 * gastos del mes. El saldo acumulado es ingresos menos gastos de todo el historial hasta el final
	 * del mes: lo anterior al mes más el saldo del mes, de modo que nunca contradice a este aunque
	 * se registre un movimiento mientras se calcula. Los movimientos de meses posteriores no cuentan.
	 *
	 * @param month {@code AAAA-MM}, o {@code null} para el mes actual
	 */
	@Transactional(readOnly = true)
	public BalanceResponse balance(Long userId, String month) {
		YearMonth resolved = currentMonth.resolve(month);
		MonthRange range = MonthRange.of(resolved);

		BigDecimal incomeTotal = incomeService.sumInRange(userId, range.from(), range.to());
		BigDecimal expenseTotal = expenseService.sumInRange(userId, range.from(), range.to());
		BigDecimal monthBalance = incomeTotal.subtract(expenseTotal);

		BigDecimal previousBalance = incomeService.sumBefore(userId, range.from())
				.subtract(expenseService.sumBefore(userId, range.from()));
		return new BalanceResponse(resolved.toString(), incomeTotal, expenseTotal, monthBalance,
				previousBalance.add(monthBalance));
	}

}
