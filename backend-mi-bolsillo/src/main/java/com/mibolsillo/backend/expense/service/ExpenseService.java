package com.mibolsillo.backend.expense.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.YearMonth;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mibolsillo.backend.category.service.CategoryService;
import com.mibolsillo.backend.category.service.Classification;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.expense.dto.ExpenseRequest;
import com.mibolsillo.backend.expense.dto.ExpenseResponse;
import com.mibolsillo.backend.expense.model.Expense;
import com.mibolsillo.backend.expense.persistence.ExpenseRepository;
import com.mibolsillo.backend.shared.dto.PageResponse;
import com.mibolsillo.backend.shared.service.CurrentDateTime;
import com.mibolsillo.backend.shared.service.CurrentMonth;
import com.mibolsillo.backend.shared.service.MergePatcher;
import com.mibolsillo.backend.shared.service.MonthRange;
import com.mibolsillo.backend.shared.service.PageRequests;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.service.UserService;

import tools.jackson.databind.node.ObjectNode;

@Service
public class ExpenseService {

	private final ExpenseRepository expenseRepository;
	private final CategoryService categoryService;
	private final UserService userService;
	private final MergePatcher mergePatcher;
	private final CurrentMonth currentMonth;
	private final BudgetService budgetService;
	private final CurrentDateTime currentDateTime;

	public ExpenseService(ExpenseRepository expenseRepository, CategoryService categoryService,
			UserService userService, MergePatcher mergePatcher, CurrentMonth currentMonth,
			BudgetService budgetService, CurrentDateTime currentDateTime) {
		this.expenseRepository = expenseRepository;
		this.categoryService = categoryService;
		this.userService = userService;
		this.mergePatcher = mergePatcher;
		this.currentMonth = currentMonth;
		this.budgetService = budgetService;
		this.currentDateTime = currentDateTime;
	}

	/**
	 * Historial de gastos del usuario en un mes, del más reciente al más antiguo.
	 *
	 * @param month {@code AAAA-MM}, o {@code null} para el mes actual
	 */
	@Transactional(readOnly = true)
	public PageResponse<ExpenseResponse> history(Long userId, String month, int page, int size) {
		MonthRange range = MonthRange.of(currentMonth.resolve(month));
		return PageResponse.from(expenseRepository.findByUserIdAndTransactionDateGreaterThanEqualAndTransactionDateLessThan(
				userId, range.from(), range.to(), PageRequests.newestFirst(page, size)), ExpenseResponse::from);
	}

	/**
	 * Registra un gasto a nombre del usuario en una de sus categorías de gasto (y, si la indica, en
	 * una subcategoría de ella). La fecha y hora se guardan sin fracciones de segundo. El gasto se
	 * guarda aunque supere el presupuesto; si la categoría tiene límite, la respuesta informa el
	 * consumo del mes del gasto.
	 */
	@Transactional
	public ExpenseResponse create(Long userId, ExpenseRequest request) {
		Classification classification = classify(userId, request);
		User user = userService.getAuthenticatedUser(userId);
		return save(userId, new Expense(user, classification.category(), classification.subcategory(),
				request.description(), request.amount(), request.paymentMethod(), request.transactionDate(),
				currentDateTime.now()));
	}

	/** Un gasto propio del usuario. */
	@Transactional(readOnly = true)
	public ExpenseResponse get(Long userId, Long expenseId) {
		return ExpenseResponse.from(getOwned(userId, expenseId));
	}

	/** Reemplaza todos los datos de un gasto propio, con las mismas reglas que al registrarlo. */
	@Transactional
	public ExpenseResponse replace(Long userId, Long expenseId, ExpenseRequest request) {
		return apply(userId, getOwned(userId, expenseId), request);
	}

	/**
	 * Modifica solo los campos enviados de un gasto propio. El resultado completo debe cumplir las
	 * mismas reglas que al registrarlo; si no, el gasto no cambia.
	 */
	@Transactional
	public ExpenseResponse patch(Long userId, Long expenseId, ObjectNode patch) {
		Expense expense = getOwned(userId, expenseId);
		ExpenseRequest request = mergePatcher.apply(ExpenseRequest.from(expense), patch, ExpenseRequest.class);
		return apply(userId, expense, request);
	}

	/**
	 * Suma de los gastos del usuario con fecha en {@code [from, to)}, con dos decimales; 0,00 si no
	 * hay ninguno.
	 */
	@Transactional(readOnly = true)
	public BigDecimal sumInRange(Long userId, LocalDateTime from, LocalDateTime to) {
		return expenseRepository.sumAmountInRange(userId, from, to).setScale(2, RoundingMode.UNNECESSARY);
	}

	/**
	 * Suma de todos los gastos del usuario con fecha anterior a {@code to}, con dos decimales; 0,00
	 * si no hay ninguno. No tiene límite de años.
	 */
	@Transactional(readOnly = true)
	public BigDecimal sumBefore(Long userId, LocalDateTime to) {
		return expenseRepository.sumAmountBefore(userId, to).setScale(2, RoundingMode.UNNECESSARY);
	}

	/**
	 * Elimina de forma permanente un gasto propio. Un registro de otro usuario, inexistente o ya
	 * eliminado se trata igual: {@link ResourceNotFoundException}, sin revelar si existe. No hay nada
	 * más que recalcular: totales, saldos, consumo del presupuesto se calculan al consultarlos. La
	 * categoría y la subcategoría no se tocan.
	 */
	@Transactional
	public void delete(Long userId, Long expenseId) {
		if (expenseRepository.deleteOwned(expenseId, userId) == 0) {
			throw new ResourceNotFoundException("El gasto no existe.");
		}
	}

	private Expense getOwned(Long userId, Long expenseId) {
		return expenseRepository.findByIdAndUserId(expenseId, userId)
				.orElseThrow(() -> new ResourceNotFoundException("El gasto no existe."));
	}

	private Classification classify(Long userId, ExpenseRequest request) {
		return categoryService.resolveForExpense(userId, request.categoryId(), request.subcategoryId());
	}

	private ExpenseResponse apply(Long userId, Expense expense, ExpenseRequest request) {
		// Todas las reglas se comprueban antes de tocar la entidad.
		Classification classification = classify(userId, request);
		expense.update(classification.category(), classification.subcategory(), request.description(),
				request.amount(), request.paymentMethod(), request.transactionDate());
		return save(userId, expense);
	}

	private ExpenseResponse save(Long userId, Expense expense) {
		// Se escribe antes de sumar para que el consumo incluya este gasto.
		Expense saved = expenseRepository.saveAndFlush(expense);
		ExpenseResponse response = ExpenseResponse.from(saved);
		if (saved.getCategory().getBudgetLimit() == null) {
			return response;
		}
		return response.withBudget(
				budgetService.statusFor(userId, saved.getCategory(), YearMonth.from(saved.getTransactionDate())));
	}

}
