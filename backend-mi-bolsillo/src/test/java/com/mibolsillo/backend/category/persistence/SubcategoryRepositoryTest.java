package com.mibolsillo.backend.category.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

// Usa el PostgreSQL local (perfil test); cada prueba revierte su transacción.
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class SubcategoryRepositoryTest {

	@Autowired
	private SubcategoryRepository subcategoryRepository;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private UserRepository userRepository;

	private User ana;
	private User luis;
	private Category comida;
	private Category viajes;

	@BeforeEach
	void setUp() {
		ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
		comida = categoryRepository.saveAndFlush(new Category(ana, "Comida", CategoryType.EXPENSE, "icono", null));
		viajes = categoryRepository.saveAndFlush(new Category(ana, "Viajes", CategoryType.EXPENSE, "icono", null));
	}

	private Subcategory save(Category category, String name) {
		return subcategoryRepository.saveAndFlush(new Subcategory(category, name, null));
	}

	@Test
	void findByIdAndCategoryAndOwner_returnsNothing_forAnotherUserOrAnotherCategory() {
		Subcategory almuerzos = save(comida, "Almuerzos");

		assertThat(subcategoryRepository.findByIdAndCategoryIdAndCategoryUserId(almuerzos.getId(), comida.getId(),
				ana.getId())).contains(almuerzos);
		assertThat(subcategoryRepository.findByIdAndCategoryIdAndCategoryUserId(almuerzos.getId(), comida.getId(),
				luis.getId())).isEmpty();
		assertThat(subcategoryRepository.findByIdAndCategoryIdAndCategoryUserId(almuerzos.getId(), viajes.getId(),
				ana.getId())).isEmpty();
	}

	@Test
	void save_rejectsDuplicatedName_inTheSameCategory() {
		save(comida, "Almuerzos");

		assertThatThrownBy(() -> save(comida, "ALMUERZOS")).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void save_allowsSameName_inAnotherCategory() {
		save(comida, "Varios");
		save(viajes, "Varios");

		assertThat(subcategoryRepository.count()).isEqualTo(2);
	}

	@Test
	void findByCategory_ordersByName_andReturnsNothingForAnotherUser() {
		save(comida, "mercado");
		save(comida, "Almuerzos");

		assertThat(subcategoryRepository.findByCategoryIdAndCategoryUserIdOrderByNameKeyAscIdAsc(comida.getId(),
				ana.getId())).extracting(Subcategory::getName).containsExactly("Almuerzos", "mercado");
		assertThat(subcategoryRepository.findByCategoryIdAndCategoryUserIdOrderByNameKeyAscIdAsc(comida.getId(),
				luis.getId())).isEmpty();
	}

	@Test
	void exists_ignoresOtherUsersAndTheRowBeingModified() {
		Subcategory almuerzos = save(comida, "Almuerzos");

		assertThat(subcategoryRepository.existsByCategoryIdAndCategoryUserIdAndNameKey(comida.getId(), ana.getId(),
				"almuerzos")).isTrue();
		assertThat(subcategoryRepository.existsByCategoryIdAndCategoryUserIdAndNameKey(comida.getId(), luis.getId(),
				"almuerzos")).isFalse();
		assertThat(subcategoryRepository.existsByCategoryIdAndCategoryUserIdAndNameKeyAndIdNot(comida.getId(),
				ana.getId(), "almuerzos", almuerzos.getId())).isFalse();
	}

}
