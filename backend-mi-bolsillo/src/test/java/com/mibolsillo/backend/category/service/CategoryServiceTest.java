package com.mibolsillo.backend.category.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import com.mibolsillo.backend.category.dto.CategoryCreateRequest;
import com.mibolsillo.backend.category.dto.CategoryResponse;
import com.mibolsillo.backend.category.dto.CategoryUpdateRequest;
import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
import com.mibolsillo.backend.common.exception.BusinessRuleException;
import com.mibolsillo.backend.common.exception.DuplicateNameException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.shared.service.MergePatcher;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.service.UserService;

import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {

	private static final long USER_ID = 1L;
	private static final String DUPLICATED = "Ya existe una categoría con ese nombre y tipo.";

	private static final JsonMapper MAPPER = JsonMapper.builder()
			.enable(DeserializationFeature.USE_BIG_DECIMAL_FOR_FLOATS)
			.build();

	private static ValidatorFactory validatorFactory;

	@Mock
	private CategoryRepository categoryRepository;

	@Mock
	private SubcategoryRepository subcategoryRepository;

	@Mock
	private UserService userService;

	private CategoryService categoryService;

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
		categoryService = new CategoryService(categoryRepository, subcategoryRepository, userService,
				new MergePatcher(MAPPER, validatorFactory.getValidator()));
	}

	private static User user() {
		User user = new User("Ana", "ana@correo.com", "$2a$hash");
		ReflectionTestUtils.setField(user, "id", USER_ID);
		return user;
	}

	private static Category category(long id, String name, CategoryType type) {
		Category category = new Category(user(), name, type, "icono", null);
		ReflectionTestUtils.setField(category, "id", id);
		return category;
	}

	private static ObjectNode patch(String json) {
		return (ObjectNode) MAPPER.readTree(json);
	}

	private void exists(Category category) {
		when(categoryRepository.findByIdAndUserId(category.getId(), USER_ID)).thenReturn(Optional.of(category));
	}

	private static BusinessRuleException businessRule(ThrowingCallable call) {
		return catchThrowableOfType(BusinessRuleException.class, call);
	}

	private static void assertBudgetRejected(ThrowingCallable call) {
		BusinessRuleException exception = businessRule(call);
		assertThat(exception.getField()).isEqualTo("budgetLimit");
		assertThat(exception).hasMessage("Solo las categorías de gasto admiten presupuesto.");
	}

	private BusinessRuleException rejected(long categoryId, Long subcategoryId, CategoryType expected) {
		return businessRule(
				() -> categoryService.resolveForTransaction(USER_ID, categoryId, subcategoryId, expected));
	}

	// ---------- comprobaciones de dueño que usan los demás módulos ----------

	@Test
	void getOwned_throwsNotFound_whenCategoryIsMissingOrBelongsToAnotherUser() {
		when(categoryRepository.findByIdAndUserId(9L, USER_ID)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> categoryService.getOwned(USER_ID, 9L))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessage("La categoría no existe.");
	}

	@Test
	void resolveForTransaction_rejectsMissingOrForeignCategory() {
		when(categoryRepository.findByIdAndUserId(9L, USER_ID)).thenReturn(Optional.empty());

		BusinessRuleException exception = rejected(9L, null, CategoryType.EXPENSE);

		assertThat(exception.getField()).isEqualTo("categoryId");
		assertThat(exception).hasMessage("La categoría no existe.");
	}

	@Test
	void resolveForTransaction_rejectsCategoryOfTheWrongType() {
		exists(category(2L, "Salario", CategoryType.INCOME));
		exists(category(3L, "Comida", CategoryType.EXPENSE));

		assertThat(rejected(2L, null, CategoryType.EXPENSE)).hasMessage("La categoría no es de tipo gasto.");
		assertThat(rejected(3L, null, CategoryType.INCOME)).hasMessage("La categoría no es de tipo ingreso.");
	}

	@Test
	void resolveForTransaction_rejectsSubcategoryOutsideTheCategory() {
		exists(category(3L, "Comida", CategoryType.EXPENSE));
		when(subcategoryRepository.findByIdAndCategoryIdAndCategoryUserId(7L, 3L, USER_ID))
				.thenReturn(Optional.empty());

		BusinessRuleException exception = rejected(3L, 7L, CategoryType.EXPENSE);

		assertThat(exception.getField()).isEqualTo("subcategoryId");
		assertThat(exception).hasMessage("La subcategoría no existe en la categoría elegida.");
	}

	@Test
	void resolveForTransaction_acceptsCategoryWithoutSubcategory() {
		Category comida = category(3L, "Comida", CategoryType.EXPENSE);
		exists(comida);

		Classification classification = categoryService.resolveForTransaction(USER_ID, 3L, null, CategoryType.EXPENSE);

		assertThat(classification.category()).isSameAs(comida);
		assertThat(classification.subcategory()).isNull();
	}

	@Test
	void resolveForTransaction_returnsSubcategoryOfTheCategory() {
		Category comida = category(3L, "Comida", CategoryType.EXPENSE);
		Subcategory almuerzos = new Subcategory(comida, "Almuerzos", null);
		exists(comida);
		when(subcategoryRepository.findByIdAndCategoryIdAndCategoryUserId(7L, 3L, USER_ID))
				.thenReturn(Optional.of(almuerzos));

		assertThat(categoryService.resolveForTransaction(USER_ID, 3L, 7L, CategoryType.EXPENSE).subcategory())
				.isSameAs(almuerzos);
	}

	// ---------- gestión de categorías (US1) ----------

	@Test
	void create_savesTheCategoryForTheUser_withStrippedName() {
		when(userService.getAuthenticatedUser(USER_ID)).thenReturn(user());
		when(categoryRepository.saveAndFlush(any(Category.class))).thenAnswer(inv -> inv.getArgument(0));

		CategoryResponse response = categoryService.create(USER_ID,
				new CategoryCreateRequest("  Comida  ", "EXPENSE", " restaurant ", new BigDecimal("100")));

		assertThat(response.name()).isEqualTo("Comida");
		assertThat(response.icon()).isEqualTo("restaurant");
		assertThat(response.type()).isEqualTo(CategoryType.EXPENSE);
		assertThat(response.budgetLimit()).isEqualTo(new BigDecimal("100.00"));
	}

	@Test
	void create_throwsDuplicateName_whenNameExistsIgnoringCase() {
		when(categoryRepository.existsByUserIdAndTypeAndNameKey(USER_ID, CategoryType.EXPENSE, "comida"))
				.thenReturn(true);

		assertThatThrownBy(() -> categoryService.create(USER_ID,
				new CategoryCreateRequest("COMIDA", "EXPENSE", "icono", null)))
				.isInstanceOf(DuplicateNameException.class)
				.hasMessage(DUPLICATED);
		verify(categoryRepository, never()).saveAndFlush(any());
	}

	@Test
	void create_throwsDuplicateName_whenUniqueConstraintFailsOnConcurrentCreation() {
		when(userService.getAuthenticatedUser(USER_ID)).thenReturn(user());
		when(categoryRepository.saveAndFlush(any(Category.class)))
				.thenThrow(new DataIntegrityViolationException("uk_categories_user_type_name"));

		assertThatThrownBy(() -> categoryService.create(USER_ID,
				new CategoryCreateRequest("Comida", "EXPENSE", "icono", null)))
				.isInstanceOf(DuplicateNameException.class)
				.hasMessage(DUPLICATED);
	}

	@Test
	void replace_allowsChangingOnlyTheCaseOfItsOwnName() {
		Category comida = category(3L, "comida", CategoryType.EXPENSE);
		exists(comida);
		when(categoryRepository.saveAndFlush(comida)).thenReturn(comida);

		CategoryResponse response = categoryService.replace(USER_ID, 3L,
				new CategoryUpdateRequest("Comida", "icono", null));

		assertThat(response.name()).isEqualTo("Comida");
		verify(categoryRepository).existsByUserIdAndTypeAndNameKeyAndIdNot(USER_ID, CategoryType.EXPENSE,
				"comida", 3L);
	}

	@Test
	void replaceAndPatch_rejectTheNameOfAnotherCategory_andKeepTheCurrentOne() {
		Category viajes = category(3L, "Viajes", CategoryType.EXPENSE);
		exists(viajes);
		when(categoryRepository.existsByUserIdAndTypeAndNameKeyAndIdNot(USER_ID, CategoryType.EXPENSE,
				"comida", 3L)).thenReturn(true);

		assertThatThrownBy(() -> categoryService.replace(USER_ID, 3L,
				new CategoryUpdateRequest("Comida", "icono", null)))
				.isInstanceOf(DuplicateNameException.class);
		assertThatThrownBy(() -> categoryService.patch(USER_ID, 3L, patch("{\"name\": \"Comida\"}")))
				.isInstanceOf(DuplicateNameException.class);

		assertThat(viajes.getName()).isEqualTo("Viajes");
		verify(categoryRepository, never()).saveAndFlush(any());
	}

	@Test
	void budgetLimit_isRejectedOnIncomeCategories_whenCreatingReplacingOrPatching() {
		exists(category(2L, "Salario", CategoryType.INCOME));

		assertBudgetRejected(() -> categoryService.create(USER_ID,
				new CategoryCreateRequest("Extras", "INCOME", "icono", BigDecimal.TEN)));
		assertBudgetRejected(() -> categoryService.replace(USER_ID, 2L,
				new CategoryUpdateRequest("Salario", "icono", BigDecimal.TEN)));
		assertBudgetRejected(() -> categoryService.patch(USER_ID, 2L, patch("{\"budgetLimit\": 10}")));
		verify(categoryRepository, never()).saveAndFlush(any());
	}

	@Test
	void patch_changesOnlyTheFieldsSent() {
		Category comida = category(3L, "Comida", CategoryType.EXPENSE);
		comida.update("Comida", "icono", new BigDecimal("50"));
		exists(comida);
		when(categoryRepository.saveAndFlush(comida)).thenReturn(comida);

		CategoryResponse response = categoryService.patch(USER_ID, 3L, patch("{\"icon\": \"pan\"}"));

		assertThat(response.name()).isEqualTo("Comida");
		assertThat(response.icon()).isEqualTo("pan");
		assertThat(response.budgetLimit()).isEqualByComparingTo("50.00");
	}

	@Test
	void list_filtersByTypeOnlyWhenItIsGiven() {
		when(categoryRepository.findByUserIdOrderByNameKeyAscIdAsc(USER_ID))
				.thenReturn(List.of(category(2L, "Salario", CategoryType.INCOME),
						category(3L, "Comida", CategoryType.EXPENSE)));
		when(categoryRepository.findByUserIdAndTypeOrderByNameKeyAscIdAsc(USER_ID, CategoryType.EXPENSE))
				.thenReturn(List.of(category(3L, "Comida", CategoryType.EXPENSE)));

		assertThat(categoryService.list(USER_ID, null)).hasSize(2);
		assertThat(categoryService.list(USER_ID, CategoryType.EXPENSE))
				.extracting(CategoryResponse::name).containsExactly("Comida");
	}

	@Test
	void getReplaceAndPatch_throwNotFound_forAForeignCategory() {
		when(categoryRepository.findByIdAndUserId(9L, USER_ID)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> categoryService.get(USER_ID, 9L)).isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> categoryService.replace(USER_ID, 9L,
				new CategoryUpdateRequest("Comida", "icono", null)))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> categoryService.patch(USER_ID, 9L, patch("{}")))
				.isInstanceOf(ResourceNotFoundException.class);
	}

}
