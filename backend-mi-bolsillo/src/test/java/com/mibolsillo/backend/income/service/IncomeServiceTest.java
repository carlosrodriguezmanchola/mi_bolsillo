package com.mibolsillo.backend.income.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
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
import com.mibolsillo.backend.income.dto.IncomeRequest;
import com.mibolsillo.backend.income.dto.IncomeResponse;
import com.mibolsillo.backend.income.model.Income;
import com.mibolsillo.backend.income.persistence.IncomeRepository;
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
class IncomeServiceTest {

	private static final long USER_ID = 1L;
	private static final LocalDateTime DATE = LocalDateTime.of(2026, 11, 30, 23, 59, 59);

	private static final JsonMapper MAPPER = JsonMapper.builder()
			.enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS)
			.build();

	private static ValidatorFactory validatorFactory;

	@Mock
	private IncomeRepository incomeRepository;

	@Mock
	private CategoryService categoryService;

	@Mock
	private UserService userService;

	@Mock
	private CurrentMonth currentMonth;

	private IncomeService incomeService;

	private final User user = new User("Ana", "ana@correo.com", "$2a$hash");
	private final Category salario = category(3L, "Salario");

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
		incomeService = new IncomeService(incomeRepository, categoryService, userService,
				new MergePatcher(MAPPER, validatorFactory.getValidator()), currentMonth);
	}

	private Category category(long id, String name) {
		Category category = new Category(user, name, CategoryType.INCOME, "icono", null);
		ReflectionTestUtils.setField(category, "id", id);
		return category;
	}

	private static IncomeRequest request(long categoryId, String amount, LocalDateTime date) {
		return new IncomeRequest(categoryId, null, "Nómina", new BigDecimal(amount), "Transferencia", date);
	}

	private void classifies(Category category) {
		when(categoryService.resolveForTransaction(USER_ID, category.getId(), null, CategoryType.INCOME))
				.thenReturn(new Classification(category, null));
	}

	private Income existing() {
		Income income = new Income(user, salario, null, "Nómina", new BigDecimal("1000"), "Transferencia", DATE);
		ReflectionTestUtils.setField(income, "id", 7L);
		when(incomeRepository.findByIdAndUserId(7L, USER_ID)).thenReturn(Optional.of(income));
		return income;
	}

	@Test
	void create_savesTheIncomeForTheUser_truncatingTheDateWithoutRounding() {
		classifies(salario);
		when(userService.getAuthenticatedUser(USER_ID)).thenReturn(user);
		when(incomeRepository.saveAndFlush(any(Income.class))).thenAnswer(inv -> inv.getArgument(0));

		IncomeResponse response = incomeService.create(USER_ID,
				request(3L, "1500.5", DATE.withNano(999_999_999)));

		ArgumentCaptor<Income> saved = ArgumentCaptor.forClass(Income.class);
		verify(incomeRepository).saveAndFlush(saved.capture());
		assertThat(saved.getValue().getUser()).isSameAs(user);
		assertThat(saved.getValue().getTransactionDate()).isEqualTo(DATE);
		assertThat(response.amount()).isEqualTo(new BigDecimal("1500.50"));
		assertThat(response.category().name()).isEqualTo("Salario");
		assertThat(response.subcategory()).isNull();
	}

	@Test
	void getReplaceAndPatch_throwNotFound_forAForeignIncome() {
		when(incomeRepository.findByIdAndUserId(9L, USER_ID)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> incomeService.get(USER_ID, 9L))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessage("El ingreso no existe.");
		assertThatThrownBy(() -> incomeService.replace(USER_ID, 9L, request(3L, "1", DATE)))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> incomeService.patch(USER_ID, 9L, (ObjectNode) MAPPER.readTree("{}")))
				.isInstanceOf(ResourceNotFoundException.class);
	}

	@Test
	void replace_doesNotTouchTheIncome_whenTheCategoryIsRejected() {
		Income income = existing();
		when(categoryService.resolveForTransaction(USER_ID, 4L, null, CategoryType.INCOME))
				.thenThrow(new BusinessRuleException("categoryId", "La categoría no existe."));

		assertThatThrownBy(() -> incomeService.replace(USER_ID, 7L, request(4L, "99", DATE.plusDays(1))))
				.isInstanceOf(BusinessRuleException.class);

		assertThat(income.getAmount()).isEqualByComparingTo("1000");
		assertThat(income.getTransactionDate()).isEqualTo(DATE);
		assertThat(income.getCategory()).isSameAs(salario);
		verify(incomeRepository, never()).saveAndFlush(any());
	}

	@Test
	void patch_changesOnlyTheFieldsSent() {
		Income income = existing();
		classifies(salario);
		when(incomeRepository.saveAndFlush(income)).thenReturn(income);

		IncomeResponse response = incomeService.patch(USER_ID, 7L,
				(ObjectNode) MAPPER.readTree("{\"receiptMethod\": \"Efectivo\"}"));

		assertThat(response.receiptMethod()).isEqualTo("Efectivo");
		assertThat(response.amount()).isEqualTo(new BigDecimal("1000.00"));
		assertThat(response.transactionDate()).isEqualTo(DATE);
	}

}
