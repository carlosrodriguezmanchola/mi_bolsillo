package com.mibolsillo.backend.category.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import com.mibolsillo.backend.category.dto.SubcategoryRequest;
import com.mibolsillo.backend.category.dto.SubcategoryResponse;
import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
import com.mibolsillo.backend.common.exception.DuplicateNameException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.shared.service.MergePatcher;
import com.mibolsillo.backend.user.model.User;

import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

@ExtendWith(MockitoExtension.class)
class SubcategoryServiceTest {

	private static final long USER_ID = 1L;
	private static final String DUPLICATED = "Ya existe una subcategoría con ese nombre en la categoría.";
	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	private static ValidatorFactory validatorFactory;

	@Mock
	private SubcategoryRepository subcategoryRepository;

	@Mock
	private CategoryService categoryService;

	private SubcategoryService subcategoryService;

	private final Category comida = category();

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
		subcategoryService = new SubcategoryService(subcategoryRepository, categoryService,
				new MergePatcher(MAPPER, validatorFactory.getValidator()));
	}

	private static Category category() {
		Category category = new Category(new User("Ana", "ana@correo.com", "$2a$hash"), "Comida",
				CategoryType.EXPENSE, "icono", null);
		ReflectionTestUtils.setField(category, "id", 3L);
		return category;
	}

	private Subcategory existing(String name) {
		Subcategory subcategory = new Subcategory(comida, name, "icono");
		ReflectionTestUtils.setField(subcategory, "id", 7L);
		when(subcategoryRepository.findByIdAndCategoryIdAndCategoryUserId(7L, 3L, USER_ID))
				.thenReturn(Optional.of(subcategory));
		return subcategory;
	}

	private static ObjectNode patch(String json) {
		return (ObjectNode) MAPPER.readTree(json);
	}

	@Test
	void listAndCreate_throwNotFound_forAForeignCategory() {
		when(categoryService.getOwned(USER_ID, 9L))
				.thenThrow(new ResourceNotFoundException("La categoría no existe."));

		assertThatThrownBy(() -> subcategoryService.list(USER_ID, 9L)).isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> subcategoryService.create(USER_ID, 9L, new SubcategoryRequest("Pan", null)))
				.isInstanceOf(ResourceNotFoundException.class);
		verify(subcategoryRepository, never()).saveAndFlush(any());
	}

	@Test
	void create_savesTheSubcategoryInTheCategory_withoutIconWhenBlank() {
		when(categoryService.getOwned(USER_ID, 3L)).thenReturn(comida);
		when(subcategoryRepository.saveAndFlush(any(Subcategory.class))).thenAnswer(inv -> inv.getArgument(0));

		SubcategoryResponse response = subcategoryService.create(USER_ID, 3L,
				new SubcategoryRequest("  Almuerzos ", "   "));

		assertThat(response.categoryId()).isEqualTo(3L);
		assertThat(response.name()).isEqualTo("Almuerzos");
		assertThat(response.icon()).isNull();
	}

	@Test
	void create_throwsDuplicateName_whenNameExistsInTheCategory() {
		when(categoryService.getOwned(USER_ID, 3L)).thenReturn(comida);
		when(subcategoryRepository.existsByCategoryIdAndCategoryUserIdAndNameKey(3L, USER_ID, "pan"))
				.thenReturn(true);

		assertThatThrownBy(() -> subcategoryService.create(USER_ID, 3L, new SubcategoryRequest("PAN", null)))
				.isInstanceOf(DuplicateNameException.class)
				.hasMessage(DUPLICATED);
		verify(subcategoryRepository, never()).saveAndFlush(any());
	}

	@Test
	void create_throwsDuplicateName_whenUniqueConstraintFailsOnConcurrentCreation() {
		when(categoryService.getOwned(USER_ID, 3L)).thenReturn(comida);
		when(subcategoryRepository.saveAndFlush(any(Subcategory.class)))
				.thenThrow(new DataIntegrityViolationException("uk_subcategories_category_name"));

		assertThatThrownBy(() -> subcategoryService.create(USER_ID, 3L, new SubcategoryRequest("Pan", null)))
				.isInstanceOf(DuplicateNameException.class)
				.hasMessage(DUPLICATED);
	}

	@Test
	void replace_allowsChangingOnlyTheCaseOfItsOwnName() {
		Subcategory pan = existing("pan");
		when(subcategoryRepository.saveAndFlush(pan)).thenReturn(pan);

		assertThat(subcategoryService.replace(USER_ID, 3L, 7L, new SubcategoryRequest("Pan", null)).name())
				.isEqualTo("Pan");
		verify(subcategoryRepository).existsByCategoryIdAndCategoryUserIdAndNameKeyAndIdNot(3L, USER_ID, "pan", 7L);
	}

	@Test
	void replaceAndPatch_rejectTheNameOfASibling_withoutChanges() {
		Subcategory fruta = existing("Fruta");
		when(subcategoryRepository.existsByCategoryIdAndCategoryUserIdAndNameKeyAndIdNot(3L, USER_ID, "pan", 7L))
				.thenReturn(true);

		assertThatThrownBy(() -> subcategoryService.replace(USER_ID, 3L, 7L, new SubcategoryRequest("Pan", null)))
				.isInstanceOf(DuplicateNameException.class);
		assertThatThrownBy(() -> subcategoryService.patch(USER_ID, 3L, 7L, patch("{\"name\": \"Pan\"}")))
				.isInstanceOf(DuplicateNameException.class);

		assertThat(fruta.getName()).isEqualTo("Fruta");
		assertThat(fruta.getIcon()).isEqualTo("icono");
		verify(subcategoryRepository, never()).saveAndFlush(any());
	}

	@Test
	void patch_removesTheIconWithNull() {
		Subcategory pan = existing("Pan");
		when(subcategoryRepository.saveAndFlush(pan)).thenReturn(pan);

		SubcategoryResponse response = subcategoryService.patch(USER_ID, 3L, 7L, patch("{\"icon\": null}"));

		assertThat(response.icon()).isNull();
		assertThat(response.name()).isEqualTo("Pan");
	}

	@Test
	void getReplaceAndPatch_throwNotFound_forAMissingOrForeignSubcategory() {
		when(subcategoryRepository.findByIdAndCategoryIdAndCategoryUserId(8L, 3L, USER_ID))
				.thenReturn(Optional.empty());

		assertThatThrownBy(() -> subcategoryService.get(USER_ID, 3L, 8L))
				.isInstanceOf(ResourceNotFoundException.class)
				.hasMessage("La subcategoría no existe.");
		assertThatThrownBy(() -> subcategoryService.replace(USER_ID, 3L, 8L, new SubcategoryRequest("Pan", null)))
				.isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> subcategoryService.patch(USER_ID, 3L, 8L, patch("{}")))
				.isInstanceOf(ResourceNotFoundException.class);
	}

}
