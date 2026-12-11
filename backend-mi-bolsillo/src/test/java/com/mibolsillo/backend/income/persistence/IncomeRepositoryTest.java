package com.mibolsillo.backend.income.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.income.model.Income;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

// Usa el PostgreSQL local (perfil test); cada prueba revierte su transacción.
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class IncomeRepositoryTest {

	@Autowired
	private IncomeRepository incomeRepository;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void findByIdAndUserId_returnsNothing_forAnotherUser() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		User luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
		Category salario = categoryRepository
				.saveAndFlush(new Category(ana, "Salario", CategoryType.INCOME, "icono", null));
		Income income = incomeRepository.saveAndFlush(new Income(ana, salario, null, "Nómina",
				new BigDecimal("1500.00"), "Transferencia", LocalDateTime.of(2026, 12, 2, 10, 30)));

		assertThat(incomeRepository.findByIdAndUserId(income.getId(), ana.getId())).contains(income);
		assertThat(incomeRepository.findByIdAndUserId(income.getId(), luis.getId())).isEmpty();
	}

	@Test
	void schema_storesTheDateWithoutFractions() {
		Integer precision = jdbcTemplate.queryForObject("select datetime_precision from information_schema.columns "
				+ "where table_schema = current_schema() and table_name = 'incomes' "
				+ "and column_name = 'transaction_date'", Integer.class);

		assertThat(precision).isZero();
	}

	@Test
	void schema_hasTheHistoryIndex() {
		List<String> indexes = jdbcTemplate.queryForList(
				"select indexname from pg_indexes where schemaname = current_schema() and tablename = 'incomes'",
				String.class);

		assertThat(indexes).contains("idx_incomes_user_date");
	}

}
