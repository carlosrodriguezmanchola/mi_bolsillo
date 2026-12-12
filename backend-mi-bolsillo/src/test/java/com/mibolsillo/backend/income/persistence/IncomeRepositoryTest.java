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

import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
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
	private SubcategoryRepository subcategoryRepository;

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

	private Income save(User user, Category category, String amount, LocalDateTime date) {
		return incomeRepository.saveAndFlush(new Income(user, category, null, "Movimiento", new BigDecimal(amount),
				"Efectivo", date));
	}

	@Test
	void sumAmountInRange_addsOnlyTheUsersMovementsInsideTheHalfOpenRange() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		User luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
		Category anaCategory = categoryRepository
				.saveAndFlush(new Category(ana, "Salario", CategoryType.INCOME, "icono", null));
		Category luisCategory = categoryRepository
				.saveAndFlush(new Category(luis, "Salario", CategoryType.INCOME, "icono", null));
		LocalDateTime from = LocalDateTime.of(2026, 12, 1, 0, 0);
		LocalDateTime to = LocalDateTime.of(2027, 1, 1, 0, 0);
		save(ana, anaCategory, "100.10", from);
		save(ana, anaCategory, "200.20", LocalDateTime.of(2026, 12, 31, 23, 59, 59));
		save(ana, anaCategory, "300.30", LocalDateTime.of(2026, 11, 30, 23, 59, 59));
		save(ana, anaCategory, "400.40", to);
		save(luis, luisCategory, "999.99", LocalDateTime.of(2026, 12, 15, 12, 0));

		assertThat(incomeRepository.sumAmountInRange(ana.getId(), from, to)).isEqualByComparingTo("300.30");
	}

	@Test
	void sumAmountInRange_returnsZero_whenThereAreNoMovements() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));

		assertThat(incomeRepository.sumAmountInRange(ana.getId(), LocalDateTime.of(2026, 12, 1, 0, 0),
				LocalDateTime.of(2027, 1, 1, 0, 0))).isEqualByComparingTo("0");
	}

	@Test
	void sumAmountBefore_addsTheWholeHistoryBeforeTheLimit_forTheUserOnly() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		User luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
		Category anaCategory = categoryRepository
				.saveAndFlush(new Category(ana, "Salario", CategoryType.INCOME, "icono", null));
		Category luisCategory = categoryRepository
				.saveAndFlush(new Category(luis, "Salario", CategoryType.INCOME, "icono", null));
		LocalDateTime limit = LocalDateTime.of(2026, 12, 1, 0, 0);
		save(ana, anaCategory, "0.10", LocalDateTime.of(2010, 1, 1, 8, 0));
		save(ana, anaCategory, "0.20", LocalDateTime.of(2026, 11, 30, 23, 59, 59));
		save(ana, anaCategory, "0.30", limit);
		save(ana, anaCategory, "5.00", LocalDateTime.of(2027, 3, 1, 8, 0));
		save(luis, luisCategory, "999.99", LocalDateTime.of(2026, 1, 1, 8, 0));

		// 0,10 + 0,20 debe dar exactamente 0,30, sin errores de coma flotante.
		assertThat(incomeRepository.sumAmountBefore(ana.getId(), limit)).isEqualByComparingTo("0.30");
	}

	@Test
	void sumAmountBefore_returnsZero_whenThereAreNoMovements() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));

		assertThat(incomeRepository.sumAmountBefore(ana.getId(), LocalDateTime.of(2026, 12, 1, 0, 0)))
				.isEqualByComparingTo("0");
	}

	@Test
	void deleteOwned_deletesTheUsersIncome_andReturnsOne_leavingTheRestUntouched() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		Category salario = categoryRepository
				.saveAndFlush(new Category(ana, "Salario", CategoryType.INCOME, "icono", null));
		Subcategory extras = subcategoryRepository.saveAndFlush(new Subcategory(salario, "Extras", null));
		Income target = incomeRepository.saveAndFlush(new Income(ana, salario, extras, "Nómina",
				new BigDecimal("12.50"), "Transferencia", LocalDateTime.of(2026, 12, 2, 10, 30)));
		Income other = save(ana, salario, "7.00", LocalDateTime.of(2026, 12, 3, 9, 0));

		assertThat(incomeRepository.deleteOwned(target.getId(), ana.getId())).isEqualTo(1);

		assertThat(rowCount("incomes", target.getId())).isZero();
		assertThat(rowCount("incomes", other.getId())).isOne();
		// La categoría y la subcategoría del gasto no se tocan.
		assertThat(rowCount("categories", salario.getId())).isOne();
		assertThat(rowCount("subcategories", extras.getId())).isOne();
	}

	@Test
	void deleteOwned_returnsZeroAndDeletesNothing_forAnotherUsersIncome() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		User luis = userRepository.saveAndFlush(new User("Luis", "luis@correo.com", "$2a$hash"));
		Category salario = categoryRepository
				.saveAndFlush(new Category(ana, "Salario", CategoryType.INCOME, "icono", null));
		Income expense = save(ana, salario, "12.50", LocalDateTime.of(2026, 12, 2, 10, 30));

		assertThat(incomeRepository.deleteOwned(expense.getId(), luis.getId())).isZero();

		assertThat(rowCount("incomes", expense.getId())).isOne();
	}

	@Test
	void deleteOwned_returnsZero_forAMissingIncome_andWhenRepeated() {
		User ana = userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));
		Category salario = categoryRepository
				.saveAndFlush(new Category(ana, "Salario", CategoryType.INCOME, "icono", null));
		Income expense = save(ana, salario, "12.50", LocalDateTime.of(2026, 12, 2, 10, 30));

		assertThat(incomeRepository.deleteOwned(999_999L, ana.getId())).isZero();
		assertThat(incomeRepository.deleteOwned(expense.getId(), ana.getId())).isOne();
		assertThat(incomeRepository.deleteOwned(expense.getId(), ana.getId())).isZero();
	}

	private int rowCount(String table, Long id) {
		// "table" es una constante de la prueba, no un dato externo.
		return jdbcTemplate.queryForObject("select count(*) from " + table + " where id = ?", Integer.class, id);
	}

}
