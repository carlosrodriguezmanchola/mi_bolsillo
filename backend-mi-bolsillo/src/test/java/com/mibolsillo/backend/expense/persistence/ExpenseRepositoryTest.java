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

import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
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
	private SubcategoryRepository subcategoryRepository;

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

	private Expense save(User user, Category category, String amount, LocalDateTime date) {
		return expenseRepository.saveAndFlush(new Expense(user, category, null, "Movimiento", new BigDecimal(amount),
				"Efectivo", date));
	}

	@Test
	void sumAmountInRange_addsOnlyTheUsersMovementsInsideTheHalfOpenRange() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		User luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
		Category anaCategory = categoryRepository
				.saveAndFlush(new Category(ana, "Comida", CategoryType.EXPENSE, "icono", null));
		Category luisCategory = categoryRepository
				.saveAndFlush(new Category(luis, "Comida", CategoryType.EXPENSE, "icono", null));
		LocalDateTime from = LocalDateTime.of(2026, 12, 1, 0, 0);
		LocalDateTime to = LocalDateTime.of(2027, 1, 1, 0, 0);
		save(ana, anaCategory, "100.10", from);
		save(ana, anaCategory, "200.20", LocalDateTime.of(2026, 12, 31, 23, 59, 59));
		save(ana, anaCategory, "300.30", LocalDateTime.of(2026, 11, 30, 23, 59, 59));
		save(ana, anaCategory, "400.40", to);
		save(luis, luisCategory, "999.99", LocalDateTime.of(2026, 12, 15, 12, 0));

		assertThat(expenseRepository.sumAmountInRange(ana.getId(), from, to)).isEqualByComparingTo("300.30");
	}

	@Test
	void sumAmountInRange_returnsZero_whenThereAreNoMovements() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));

		assertThat(expenseRepository.sumAmountInRange(ana.getId(), LocalDateTime.of(2026, 12, 1, 0, 0),
				LocalDateTime.of(2027, 1, 1, 0, 0))).isEqualByComparingTo("0");
	}

	@Test
	void sumAmountBefore_addsTheWholeHistoryBeforeTheLimit_forTheUserOnly() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		User luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
		Category anaCategory = categoryRepository
				.saveAndFlush(new Category(ana, "Comida", CategoryType.EXPENSE, "icono", null));
		Category luisCategory = categoryRepository
				.saveAndFlush(new Category(luis, "Comida", CategoryType.EXPENSE, "icono", null));
		LocalDateTime limit = LocalDateTime.of(2026, 12, 1, 0, 0);
		save(ana, anaCategory, "0.10", LocalDateTime.of(2010, 1, 1, 8, 0));
		save(ana, anaCategory, "0.20", LocalDateTime.of(2026, 11, 30, 23, 59, 59));
		save(ana, anaCategory, "0.30", limit);
		save(ana, anaCategory, "5.00", LocalDateTime.of(2027, 3, 1, 8, 0));
		save(luis, luisCategory, "999.99", LocalDateTime.of(2026, 1, 1, 8, 0));

		// 0,10 + 0,20 debe dar exactamente 0,30, sin errores de coma flotante.
		assertThat(expenseRepository.sumAmountBefore(ana.getId(), limit)).isEqualByComparingTo("0.30");
	}

	@Test
	void sumAmountBefore_returnsZero_whenThereAreNoMovements() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));

		assertThat(expenseRepository.sumAmountBefore(ana.getId(), LocalDateTime.of(2026, 12, 1, 0, 0)))
				.isEqualByComparingTo("0");
	}

	@Test
	void deleteOwned_deletesTheUsersExpense_andReturnsOne_leavingTheRestUntouched() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		Category comida = categoryRepository
				.saveAndFlush(new Category(ana, "Comida", CategoryType.EXPENSE, "icono", null));
		Subcategory almuerzos = subcategoryRepository.saveAndFlush(new Subcategory(comida, "Almuerzos", null));
		Expense target = expenseRepository.saveAndFlush(new Expense(ana, comida, almuerzos, "Mercado",
				new BigDecimal("12.50"), "Efectivo", LocalDateTime.of(2026, 12, 2, 10, 30)));
		Expense other = save(ana, comida, "7.00", LocalDateTime.of(2026, 12, 3, 9, 0));

		assertThat(expenseRepository.deleteOwned(target.getId(), ana.getId())).isEqualTo(1);

		assertThat(rowCount("expenses", target.getId())).isZero();
		assertThat(rowCount("expenses", other.getId())).isOne();
		// La categoría y la subcategoría del gasto no se tocan.
		assertThat(rowCount("categories", comida.getId())).isOne();
		assertThat(rowCount("subcategories", almuerzos.getId())).isOne();
	}

	@Test
	void deleteOwned_returnsZeroAndDeletesNothing_forAnotherUsersExpense() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		User luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
		Category comida = categoryRepository
				.saveAndFlush(new Category(ana, "Comida", CategoryType.EXPENSE, "icono", null));
		Expense expense = save(ana, comida, "12.50", LocalDateTime.of(2026, 12, 2, 10, 30));

		assertThat(expenseRepository.deleteOwned(expense.getId(), luis.getId())).isZero();

		assertThat(rowCount("expenses", expense.getId())).isOne();
	}

	@Test
	void deleteOwned_returnsZero_forAMissingExpense_andWhenRepeated() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		Category comida = categoryRepository
				.saveAndFlush(new Category(ana, "Comida", CategoryType.EXPENSE, "icono", null));
		Expense expense = save(ana, comida, "12.50", LocalDateTime.of(2026, 12, 2, 10, 30));

		assertThat(expenseRepository.deleteOwned(999_999L, ana.getId())).isZero();
		assertThat(expenseRepository.deleteOwned(expense.getId(), ana.getId())).isOne();
		assertThat(expenseRepository.deleteOwned(expense.getId(), ana.getId())).isZero();
	}

	private int rowCount(String table, Long id) {
		// "table" es una constante de la prueba, no un dato externo.
		return jdbcTemplate.queryForObject("select count(*) from " + table + " where id = ?", Integer.class, id);
	}

}
