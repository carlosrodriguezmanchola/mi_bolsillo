package com.mibolsillo.backend.income.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.service.CategoryService;
import com.mibolsillo.backend.category.service.Classification;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.income.dto.IncomeRequest;
import com.mibolsillo.backend.income.dto.IncomeResponse;
import com.mibolsillo.backend.income.model.Income;
import com.mibolsillo.backend.income.persistence.IncomeRepository;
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
public class IncomeService {

	private final IncomeRepository incomeRepository;
	private final CategoryService categoryService;
	private final UserService userService;
	private final MergePatcher mergePatcher;
	private final CurrentMonth currentMonth;
	private final CurrentDateTime currentDateTime;

	public IncomeService(IncomeRepository incomeRepository, CategoryService categoryService,
			UserService userService, MergePatcher mergePatcher, CurrentMonth currentMonth,
			CurrentDateTime currentDateTime) {
		this.incomeRepository = incomeRepository;
		this.categoryService = categoryService;
		this.userService = userService;
		this.mergePatcher = mergePatcher;
		this.currentMonth = currentMonth;
		this.currentDateTime = currentDateTime;
	}

	/**
	 * Historial de ingresos del usuario en un mes, del más reciente al más antiguo.
	 *
	 * @param month {@code AAAA-MM}, o {@code null} para el mes actual
	 */
	@Transactional(readOnly = true)
	public PageResponse<IncomeResponse> history(Long userId, String month, int page, int size) {
		MonthRange range = MonthRange.of(currentMonth.resolve(month));
		return PageResponse.from(incomeRepository.findByUserIdAndTransactionDateGreaterThanEqualAndTransactionDateLessThan(
				userId, range.from(), range.to(), PageRequests.newestFirst(page, size)), IncomeResponse::from);
	}

	/**
	 * Registra un ingreso a nombre del usuario en una de sus categorías de ingreso (y, si la indica,
	 * en una subcategoría de ella). La fecha y hora se guardan sin fracciones de segundo, y se deja
	 * constancia del momento del registro (que no cambia al modificarlo).
	 */
	@Transactional
	public IncomeResponse create(Long userId, IncomeRequest request) {
		Classification classification = classify(userId, request);
		User user = userService.getAuthenticatedUser(userId);
		return save(new Income(user, classification.category(), classification.subcategory(), request.description(),
				request.amount(), request.receiptMethod(), request.transactionDate(), currentDateTime.now()));
	}

	/** Un ingreso propio del usuario. */
	@Transactional(readOnly = true)
	public IncomeResponse get(Long userId, Long incomeId) {
		return IncomeResponse.from(getOwned(userId, incomeId));
	}

	/** Reemplaza todos los datos de un ingreso propio, con las mismas reglas que al registrarlo. */
	@Transactional
	public IncomeResponse replace(Long userId, Long incomeId, IncomeRequest request) {
		return apply(userId, getOwned(userId, incomeId), request);
	}

	/**
	 * Modifica solo los campos enviados de un ingreso propio. El resultado completo debe cumplir las
	 * mismas reglas que al registrarlo; si no, el ingreso no cambia.
	 */
	@Transactional
	public IncomeResponse patch(Long userId, Long incomeId, ObjectNode patch) {
		Income income = getOwned(userId, incomeId);
		IncomeRequest request = mergePatcher.apply(IncomeRequest.from(income), patch, IncomeRequest.class);
		return apply(userId, income, request);
	}

	/**
	 * Suma de los ingresos del usuario con fecha en {@code [from, to)}, con dos decimales; 0,00 si
	 * no hay ninguno.
	 */
	@Transactional(readOnly = true)
	public BigDecimal sumInRange(Long userId, LocalDateTime from, LocalDateTime to) {
		return incomeRepository.sumAmountInRange(userId, from, to).setScale(2, RoundingMode.UNNECESSARY);
	}

	/**
	 * Suma de todos los ingresos del usuario con fecha anterior a {@code to}, con dos decimales; 0,00
	 * si no hay ninguno. No tiene límite de años.
	 */
	@Transactional(readOnly = true)
	public BigDecimal sumBefore(Long userId, LocalDateTime to) {
		return incomeRepository.sumAmountBefore(userId, to).setScale(2, RoundingMode.UNNECESSARY);
	}

	/**
	 * Elimina de forma permanente un ingreso propio. Un registro de otro usuario, inexistente o ya
	 * eliminado se trata igual: {@link ResourceNotFoundException}, sin revelar si existe. No hay nada
	 * más que recalcular: totales, saldos se calculan al consultarlos. La
	 * categoría y la subcategoría no se tocan.
	 */
	@Transactional
	public void delete(Long userId, Long incomeId) {
		if (incomeRepository.deleteOwned(incomeId, userId) == 0) {
			throw new ResourceNotFoundException("El ingreso no existe.");
		}
	}

	private Income getOwned(Long userId, Long incomeId) {
		return incomeRepository.findByIdAndUserId(incomeId, userId)
				.orElseThrow(() -> new ResourceNotFoundException("El ingreso no existe."));
	}

	private Classification classify(Long userId, IncomeRequest request) {
		return categoryService.resolveForTransaction(userId, request.categoryId(), request.subcategoryId(),
				CategoryType.INCOME);
	}

	private IncomeResponse apply(Long userId, Income income, IncomeRequest request) {
		// Todas las reglas se comprueban antes de tocar la entidad.
		Classification classification = classify(userId, request);
		income.update(classification.category(), classification.subcategory(), request.description(),
				request.amount(), request.receiptMethod(), request.transactionDate());
		return save(income);
	}

	private IncomeResponse save(Income income) {
		return IncomeResponse.from(incomeRepository.saveAndFlush(income));
	}

}
