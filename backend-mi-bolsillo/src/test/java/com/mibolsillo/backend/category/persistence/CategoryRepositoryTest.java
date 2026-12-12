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
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

// Usa el PostgreSQL local (perfil test); cada prueba revierte su transacción.
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class CategoryRepositoryTest {

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private UserRepository userRepository;

	private User ana;
	private User luis;

	@BeforeEach
	void setUp() {
		ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
	}

	private Category save(User owner, String name, CategoryType type) {
		return categoryRepository.saveAndFlush(new Category(owner, name, type, "icono", null));
	}

	@Test
	void findByIdAndUserId_returnsNothing_forAnotherUser() {
		Category category = save(ana, "Comida", CategoryType.EXPENSE);

		assertThat(categoryRepository.findByIdAndUserId(category.getId(), ana.getId())).contains(category);
		assertThat(categoryRepository.findByIdAndUserId(category.getId(), luis.getId())).isEmpty();
	}

	@Test
	void save_rejectsDuplicatedName_forSameUserAndType() {
		save(ana, "Comida", CategoryType.EXPENSE);

		assertThatThrownBy(() -> save(ana, "COMIDA", CategoryType.EXPENSE))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void save_allowsSameName_forAnotherTypeOrAnotherUser() {
		save(ana, "Otros", CategoryType.EXPENSE);
		save(ana, "Otros", CategoryType.INCOME);
		save(luis, "Otros", CategoryType.EXPENSE);

		assertThat(categoryRepository.count()).isEqualTo(3);
	}

	@Test
	void save_keepsAccentsAsDifferentNames() {
		save(ana, "Educación", CategoryType.EXPENSE);
		save(ana, "Educacion", CategoryType.EXPENSE);

		assertThat(categoryRepository.count()).isEqualTo(2);
	}

	@Test
	void save_keepsIconOf255Characters() {
		Category category = categoryRepository
				.saveAndFlush(new Category(ana, "Comida", CategoryType.EXPENSE, "i".repeat(255), null));

		assertThat(categoryRepository.findByIdAndUserId(category.getId(), ana.getId()))
				.hasValueSatisfying(found -> assertThat(found.getIcon()).hasSize(255));
	}

	@Test
	void findByUserId_ordersByName_andReturnsOnlyOwnCategories() {
		save(ana, "viajes", CategoryType.EXPENSE);
		save(ana, "Comida", CategoryType.EXPENSE);
		save(ana, "Salario", CategoryType.INCOME);
		save(luis, "Ahorro", CategoryType.EXPENSE);

		assertThat(categoryRepository.findByUserIdOrderByNameKeyAscIdAsc(ana.getId()))
				.extracting(Category::getName)
				.containsExactly("Comida", "Salario", "viajes");
		assertThat(categoryRepository.findByUserIdAndTypeOrderByNameKeyAscIdAsc(ana.getId(), CategoryType.EXPENSE))
				.extracting(Category::getName)
				.containsExactly("Comida", "viajes");
	}

	@Test
	void exists_ignoresOtherUsersAndTheRowBeingModified() {
		Category comida = save(ana, "Comida", CategoryType.EXPENSE);

		assertThat(categoryRepository.existsByUserIdAndTypeAndNameKey(ana.getId(), CategoryType.EXPENSE, "comida"))
				.isTrue();
		assertThat(categoryRepository.existsByUserIdAndTypeAndNameKey(luis.getId(), CategoryType.EXPENSE, "comida"))
				.isFalse();
		assertThat(categoryRepository.existsByUserIdAndTypeAndNameKeyAndIdNot(ana.getId(), CategoryType.EXPENSE,
				"comida", comida.getId())).isFalse();
	}

}
