package com.mibolsillo.backend.expense.service;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.Optional;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.service.CategoryService;
import com.mibolsillo.backend.category.service.Classification;
import com.mibolsillo.backend.common.exception.BusinessRuleException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.expense.dto.BudgetStatus;
import com.mibolsillo.backend.expense.dto.ExpenseRequest;
import com.mibolsillo.backend.expense.dto.ExpenseResponse;
import com.mibolsillo.backend.expense.model.Expense;
import com.mibolsillo.backend.expense.persistence.ExpenseRepository;
import com.mibolsillo.backend.shared.service.CurrentDateTime;
import com.mibolsillo.backend.shared.service.CurrentMonth;
import com.mibolsillo.backend.shared.service.MergePatcher;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.service.UserService;

import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

@ExtendWith(MockitoExtension.class)
class ExpenseServiceTest {

	private static final long USER_ID = 1L;
	private static final LocalDateTime DATE = LocalDateTime.of(2026, 11, 30, 23, 59, 59);
	private static final LocalDateTime REGISTERED_AT = LocalDateTime.of(2026, 12, 11, 9, 15, 42);

	private static final JsonMapper MAPPER = JsonMapper.builder()
			.enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS)
			.build();

	private static ValidatorFactory validatorFactory;

	@Mock
	private ExpenseRepository expenseRepository;

	@Mock
	private CategoryService categoryService;

	@Mock
	private UserService userService;

	@Mock
	private CurrentMonth currentMonth;

	@Mock
	private BudgetService budgetService;

	@Mock
	private CurrentDateTime currentDateTime;

	private ExpenseService expenseService;

	private final User user = new User("Ana", "ana@correo.com", "$2a$hash");
	private final Category comida = category(3L, "Comida");

	@BeforeAll
	static void createValidator() {
		validatorFactory = Validation.buildDefaultValidatorFactory();
	}

	@AfterAll
	static void closeValidator() {
		validatorFactory.close();
	}

	@BeforeEach
	void setUp() {
		// Casi todas las pruebas crean gastos: la fecha de registro es siempre la misma.
		lenient().when(currentDateTime.now()).thenReturn(REGISTERED_AT);
		expenseService = new ExpenseService(expenseRepository, categoryService, userService,
				new MergePatcher(MAPPER, validatorFactory.getValidator()), currentMonth, budgetService,
				currentDateTime);
	}

	private Category category(long id, String name) {
		Category category = new Category(user, name, CategoryType.EXPENSE, "icono", null);
		ReflectionTestUtils.setField(category, "id", id);
		return category;
	}

	private static ExpenseRequest request(long categoryId, String amount, LocalDateTime date) {
		return new ExpenseRequest(categoryId, null, "Almuerzo", new BigDecimal(amount), "Efectivo", date);
	}

	private void classifies(Category category) {
		when(categoryService.resolveForExpense(USER_ID, category.getId(), null))
				.thenReturn(new Classification(category, null));
	}

	private Expense existing() {
		Expense expense = new Expense(user, comida, null, "Almuerzo", new BigDecimal("20"), "Efectivo", DATE);
		ReflectionTestUtils.setField(expense, "id", 7L);
		when(expenseRepository.findByIdAndUserId(7L, USER_ID)).thenReturn(Optional.of(expense));
		return expense;
	}

	@Test
	void create_savesTheExpenseForTheUser_truncatingTheDateWithoutRounding() {
		classifies(comida);
		when(userService.getAuthenticatedUser(USER_ID)).thenReturn(user);
		when(expenseRepository.saveAndFlush(any(Expense.class))).thenAnswer(inv -> inv.getArgument(0));

		ExpenseResponse response = expenseService.create(USER_ID,
				request(3L, "12.5", DATE.withNano(999_999_999)));

		ArgumentCaptor<Expense> saved = ArgumentCaptor.forClass(Expense.class);
		verify(expenseRepository).saveAndFlush(saved.capture());
		assertThat(saved.getValue().getUser()).isSameAs(user);
		assertThat(saved.getValue().getTransactionDate()).isEqualTo(DATE);
		assertThat(response.amount()).isEqualTo(new BigDecimal("12.50"));
		assertThat(response.category().name()).isEqualTo("Comida");
		assertThat(response.subcategory()).isNull();
		assertThat(response.budget()).isNull();
	}

	@Test
	void getReplaceAndPatch_throwNotFound_forAForeignExpense() {
		when(expenseRepository.findByIdAndUserId(9L, USER_ID)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> expenseService.get(USER_ID, 9L))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessage("El gasto no existe.");
		assertThatThrownBy(() -> expenseService.replace(USER_ID, 9L, request(3L, "1", DATE)))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> expenseService.patch(USER_ID, 9L, (ObjectNode) MAPPER.readTree("{}")))
				.isInstanceOf(ResourceNotFoundException.class);
	}

	@Test
	void replace_doesNotTouchTheExpense_whenTheCategoryIsRejected() {
		Expense expense = existing();
		when(categoryService.resolveForExpense(USER_ID, 4L, null))
				.thenThrow(new BusinessRuleException("categoryId", "La categoría no existe."));

		assertThatThrownBy(() -> expenseService.replace(USER_ID, 7L, request(4L, "99", DATE.plusDays(1))))
				.isInstanceOf(BusinessRuleException.class);

		assertThat(expense.getAmount()).isEqualByComparingTo("20");
		assertThat(expense.getTransactionDate()).isEqualTo(DATE);
		assertThat(expense.getCategory()).isSameAs(comida);
		verify(expenseRepository, never()).saveAndFlush(any());
	}

	@Test
	void create_reportsTheBudgetOfTheExpenseMonth_whenTheCategoryHasALimit() {
		comida.update("Comida", "icono", new BigDecimal("100"));
		classifies(comida);
		when(userService.getAuthenticatedUser(USER_ID)).thenReturn(user);
		when(expenseRepository.saveAndFlush(any(Expense.class))).thenAnswer(inv -> inv.getArgument(0));
		BudgetStatus status = new BudgetStatus(3L, "2026-11", new BigDecimal("12.50"), new BigDecimal("100.00"),
				new BigDecimal("12.50"), false, null);
		when(budgetService.statusFor(USER_ID, comida, YearMonth.of(2026, 11))).thenReturn(status);

		assertThat(expenseService.create(USER_ID, request(3L, "12.5", DATE)).budget()).isEqualTo(status);
	}

	@Test
	void patch_changesOnlyTheFieldsSent() {
		Expense expense = existing();
		classifies(comida);
		when(expenseRepository.saveAndFlush(expense)).thenReturn(expense);

		ExpenseResponse response = expenseService.patch(USER_ID, 7L,
				(ObjectNode) MAPPER.readTree("{\"amount\": 35.75}"));

		assertThat(response.amount()).isEqualTo(new BigDecimal("35.75"));
		assertThat(response.description()).isEqualTo("Almuerzo");
		assertThat(response.paymentMethod()).isEqualTo("Efectivo");
		assertThat(response.transactionDate()).isEqualTo(DATE);
	}

	@Test
	void create_savesTheRegistrationDateTime_fromTheClock() {
		classifies(comida);
		when(userService.getAuthenticatedUser(USER_ID)).thenReturn(user);
		when(expenseRepository.saveAndFlush(any(Expense.class))).thenAnswer(inv -> inv.getArgument(0));

		ExpenseResponse response = expenseService.create(USER_ID, request(3L, "12.5", DATE));

		ArgumentCaptor<Expense> saved = ArgumentCaptor.forClass(Expense.class);
		verify(expenseRepository).saveAndFlush(saved.capture());
		assertThat(saved.getValue().getCreatedAt()).isEqualTo(REGISTERED_AT);
		assertThat(response.createdAt()).isEqualTo(REGISTERED_AT);
	}

	@Test
	void replaceAndPatch_doNotChangeTheRegistrationDateTime() {
		Expense expense = new Expense(user, comida, null, "Almuerzo", new BigDecimal("1000"), "Efectivo", DATE,
				REGISTERED_AT);
		ReflectionTestUtils.setField(expense, "id", 7L);
		when(expenseRepository.findByIdAndUserId(7L, USER_ID)).thenReturn(Optional.of(expense));
		classifies(comida);
		when(expenseRepository.saveAndFlush(expense)).thenReturn(expense);

		expenseService.replace(USER_ID, 7L, request(3L, "2000", DATE.plusDays(1)));
		ExpenseResponse patched = expenseService.patch(USER_ID, 7L, (ObjectNode) MAPPER.readTree("{\"amount\": 3}"));

		assertThat(expense.getCreatedAt()).isEqualTo(REGISTERED_AT);
		assertThat(patched.createdAt()).isEqualTo(REGISTERED_AT);
	}

	@Test
	void get_returnsNullRegistrationDateTime_forAnOldExpense() {
		existing();

		assertThat(expenseService.get(USER_ID, 7L).createdAt()).isNull();
	}

	@Test
	void sums_delegateToTheRepositoryWithTheUserId_andKeepTwoDecimals() {
		LocalDateTime from = LocalDateTime.of(2026, 12, 1, 0, 0);
		LocalDateTime to = LocalDateTime.of(2027, 1, 1, 0, 0);
		when(expenseRepository.sumAmountInRange(USER_ID, from, to)).thenReturn(new BigDecimal("1500"));
		when(expenseRepository.sumAmountBefore(USER_ID, from)).thenReturn(BigDecimal.ZERO);

		assertThat(expenseService.sumInRange(USER_ID, from, to)).isEqualTo(new BigDecimal("1500.00"));
		assertThat(expenseService.sumBefore(USER_ID, from)).isEqualTo(new BigDecimal("0.00"));
	}

	@Test
	void delete_removesTheUsersExpense_withoutTouchingTheBudgetOrTheCategory() {
		when(expenseRepository.deleteOwned(7L, USER_ID)).thenReturn(1);

		expenseService.delete(USER_ID, 7L);

		verify(expenseRepository).deleteOwned(7L, USER_ID);
		// El consumo del presupuesto se calcula al consultarlo: no hay nada que recalcular.
		verifyNoInteractions(budgetService, categoryService);
	}

	@Test
	void delete_throwsNotFound_whenNothingWasDeleted() {
		when(expenseRepository.deleteOwned(9L, USER_ID)).thenReturn(0);

		assertThatThrownBy(() -> expenseService.delete(USER_ID, 9L))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessage("El gasto no existe.");
	}

}
