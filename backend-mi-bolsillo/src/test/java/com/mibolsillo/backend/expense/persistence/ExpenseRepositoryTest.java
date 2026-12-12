package com.mibolsillo.backend.expense.persistence;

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
import com.mibolsillo.backend.expense.model.Expense;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

// Usa el PostgreSQL local (perfil test); cada prueba revierte su transacción.
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class ExpenseRepositoryTest {

	@Autowired
	private ExpenseRepository expenseRepository;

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
		Category comida = categoryRepository
				.saveAndFlush(new Category(ana, "Comida", CategoryType.EXPENSE, "icono", null));
		Expense expense = expenseRepository.saveAndFlush(new Expense(ana, comida, null, "Almuerzo",
				new BigDecimal("12.50"), "Efectivo", LocalDateTime.of(2026, 12, 2, 10, 30)));

		assertThat(expenseRepository.findByIdAndUserId(expense.getId(), ana.getId())).contains(expense);
		assertThat(expenseRepository.findByIdAndUserId(expense.getId(), luis.getId())).isEmpty();
	}

	@Test
	void schema_storesTheDateWithoutFractions_andMoneyWithTwoDecimals() {
		assertThat(columnValue("transaction_date", "datetime_precision")).isZero();
		assertThat(columnValue("amount", "numeric_precision")).isEqualTo(12);
		assertThat(columnValue("amount", "numeric_scale")).isEqualTo(2);
	}

	@Test
	void schema_hasTheHistoryAndBudgetIndexes() {
		List<String> indexes = jdbcTemplate.queryForList(
				"select indexname from pg_indexes where schemaname = current_schema() and tablename = 'expenses'",
				String.class);

		assertThat(indexes).contains("idx_expenses_user_date", "idx_expenses_category_date");
	}

	// "info" es una constante de la prueba, no un dato externo.
	private int columnValue(String column, String info) {
		return jdbcTemplate.queryForObject("select " + info + " from information_schema.columns "
				+ "where table_schema = current_schema() and table_name = 'expenses' and column_name = ?",
				Integer.class, column);
	}

}
