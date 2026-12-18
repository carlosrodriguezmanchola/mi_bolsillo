package com.mibolsillo.backend.expense;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;

import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.config.TimeProperties;
import com.mibolsillo.backend.expense.model.Expense;
import com.mibolsillo.backend.expense.persistence.ExpenseRepository;
import com.mibolsillo.backend.support.persistence.CategoryRowLock;
import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.support.web.ApiClient;
import com.mibolsillo.backend.support.web.ApiClient.Reply;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

/** Escenarios de la US6 de punta a punta. Sin transacción de prueba: cada petición confirma. */
@SpringBootTest
@ActiveProfiles("test")
class BudgetIntegrationTest {

	private static final String PATH = "/api/v1/expenses";
	private static final String CATEGORIES = "/api/v1/categories";
	private static final String ALERT = "Superaste el presupuesto de esta categoría en este mes.";

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private PlatformTransactionManager transactionManager;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private ExpenseRepository expenseRepository;

	@Autowired
	private TimeProperties timeProperties;

	private ApiClient api;
	private long ana;
	private long luis;
	private long comida;

	@BeforeEach
	void setUp() {
		DatabaseCleaner.clean(jdbcTemplate);
		api = new ApiClient(context);
		ana = userRepository.save(new User("Ana", "ana@correo.com", "$2a$hash")).getId();
		luis = userRepository.save(new User("Luis", "luis@correo.com", "$2a$hash")).getId();
		comida = category(ana, "Comida", "EXPENSE", "100");
	}

	@AfterEach
	void tearDown() {
		DatabaseCleaner.clean(jdbcTemplate);
	}

	private long category(long userId, String name, String type, String limit) {
		return api.post(userId, CATEGORIES, "{\"name\":\"" + name + "\",\"type\":\"" + type
				+ "\",\"icon\":\"icono\",\"budgetLimit\":" + limit + "}").expect(201).id("$.id");
	}

	private static String body(long categoryId, String amount, String date) {
		return "{\"categoryId\":" + categoryId + ",\"description\":\"Compra\",\"amount\":" + amount
				+ ",\"paymentMethod\":\"Efectivo\",\"transactionDate\":\"" + date + "\"}";
	}

	private Reply register(long categoryId, String amount, String date) {
		return api.post(ana, PATH, body(categoryId, amount, date)).expect(201);
	}

	private Reply budget(long categoryId, String month) {
		return api.get(ana, CATEGORIES + "/" + categoryId + "/budget" + (month == null ? "" : "?month=" + month))
				.expect(200);
	}

	private static BigDecimal number(Reply reply, String path) {
		return new BigDecimal(reply.<Object>read(path).toString());
	}

	private static void assertBudget(Reply reply, String prefix, String spent, String percentage, String alert) {
		assertThat(number(reply, prefix + ".spent")).isEqualByComparingTo(spent);
		assertThat(number(reply, prefix + ".usedPercentage")).isEqualByComparingTo(percentage);
		assertThat(reply.<Boolean>read(prefix + ".exceeded")).isEqualTo(alert != null);
		assertThat(reply.<String>read(prefix + ".alert")).isEqualTo(alert);
	}

	@Test
	void registeringExpenses_reportsTheConsumption_andAlertsWhenExceeded() {
		Reply first = register(comida, "40", "2026-12-02T10:00:00");
		assertBudget(first, "$.budget", "40", "40", null);
		assertThat(first.id("$.budget.categoryId")).isEqualTo(comida);
		assertThat(first.<String>read("$.budget.month")).isEqualTo("2026-12");

		Reply second = register(comida, "70", "2026-12-03T10:00:00");
		assertBudget(second, "$.budget", "110", "110", ALERT);

		assertThat(expenseRepository.count()).isEqualTo(2);
		// Consultar no repite el presupuesto en el gasto.
		assertThat(api.get(ana, PATH + "/" + second.id("$.id")).expect(200).<Object>read("$.budget")).isNull();
		assertThat(api.get(ana, PATH + "?month=2026-12").expect(200).<List<Object>>read("$.content[*].budget"))
				.containsExactly(null, null);
	}

	@Test
	void changingTheCategoryOrTheMonth_recalculatesBothSides() {
		long viajes = category(ana, "Viajes", "EXPENSE", "200");
		long id = register(comida, "50", "2026-12-02T10:00:00").id("$.id");

		Reply moved = api.patch(ana, PATH + "/" + id, "{\"categoryId\":" + viajes + "}").expect(200);
		assertBudget(moved, "$.budget", "50", "25", null);
		assertBudget(budget(comida, "2026-12"), "$", "0", "0", null);

		Reply nextMonth = api.put(ana, PATH + "/" + id, body(viajes, "50", "2027-01-02T10:00:00")).expect(200);
		assertThat(nextMonth.<String>read("$.budget.month")).isEqualTo("2027-01");
		assertBudget(budget(viajes, "2026-12"), "$", "0", "0", null);
		assertBudget(budget(viajes, "2027-01"), "$", "50", "25", null);
	}

	@Test
	void consultation_usesTheCurrentMonthByDefault_andIncludesSubcategories() {
		YearMonth now = YearMonth.now(timeProperties.timeZone());
		long almuerzos = api.post(ana, CATEGORIES + "/" + comida + "/subcategories", "{\"name\":\"Almuerzos\"}")
				.expect(201).id("$.id");
		register(comida, "10", now.atDay(1) + "T10:00:00");
		api.post(ana, PATH, body(comida, "20", now.atDay(2) + "T10:00:00").replace("{",
				"{\"subcategoryId\":" + almuerzos + ",")).expect(201);
		register(comida, "5", now.minusMonths(1).atDay(15) + "T10:00:00");

		Reply current = budget(comida, null);
		assertThat(current.<String>read("$.month")).isEqualTo(now.toString());
		assertBudget(current, "$", "30", "30", null);
		assertBudget(budget(comida, now.minusMonths(1).toString()), "$", "5", "5", null);
	}

	@Test
	void incomeCategories_haveNoBudget() {
		long salario = api.post(ana, CATEGORIES, "{\"name\":\"Salario\",\"type\":\"INCOME\",\"icon\":\"i\"}")
				.expect(201).id("$.id");

		api.patch(ana, CATEGORIES + "/" + salario, "{\"budgetLimit\":10}").expect(422);
		Reply reply = api.get(ana, CATEGORIES + "/" + salario + "/budget").expect(422);
		assertThat(reply.<String>read("$.detail")).isEqualTo("Solo las categorías de gasto tienen presupuesto.");
	}

	@Test
	void changingOrRemovingTheLimit_appliesTheCurrentOne() {
		register(comida, "60", "2026-12-02T10:00:00");

		api.patch(ana, CATEGORIES + "/" + comida, "{\"budgetLimit\":50}").expect(200);
		assertBudget(budget(comida, "2026-12"), "$", "60", "120", ALERT);

		api.patch(ana, CATEGORIES + "/" + comida, "{\"budgetLimit\":null}").expect(200);
		Reply without = budget(comida, "2026-12");
		assertThat(number(without, "$.spent")).isEqualByComparingTo("60");
		assertThat(without.<Object>read("$.limit")).isNull();
		assertThat(without.<Object>read("$.usedPercentage")).isNull();
		assertThat(without.<Object>read("$.alert")).isNull();
		assertThat(register(comida, "1", "2026-12-03T10:00:00").<Object>read("$.budget")).isNull();
	}

	@Test
	void anotherUser_cannotConsultTheBudget() {
		api.get(luis, CATEGORIES + "/" + comida + "/budget").expect(404);
	}

	@Test
	void registering_waitsForTheCategoryRow_andCountsTheExpenseCommittedMeanwhile() throws Exception {
		// Una petición previa evita que la espera medida abajo sea solo el calentamiento inicial.
		register(category(ana, "Otra", "EXPENSE", "10"), "1", "2026-12-01T10:00:00");
		CountDownLatch locked = new CountDownLatch(1);
		CountDownLatch release = new CountDownLatch(1);
		TransactionTemplate transaction = new TransactionTemplate(transactionManager);

		try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
			try {
				Future<?> holder = executor.submit(() -> transaction.executeWithoutResult(status -> {
					CategoryRowLock.share(jdbcTemplate, comida);
					expenseRepository.saveAndFlush(new Expense(userRepository.findById(ana).orElseThrow(),
							categoryRepository.findByIdAndUserId(comida, ana).orElseThrow(), null, "Primero",
							new BigDecimal("60"), "Efectivo", LocalDateTime.of(2026, 12, 2, 9, 0)));
					locked.countDown();
					await(release);
				}));
				assertThat(locked.await(10, TimeUnit.SECONDS)).isTrue();

				Future<Reply> second = executor.submit(
						() -> api.post(ana, PATH, body(comida, "60", "2026-12-02T10:00:00")));
				assertThatThrownBy(() -> second.get(500, TimeUnit.MILLISECONDS))
						.isInstanceOf(TimeoutException.class);

				release.countDown();
				holder.get(10, TimeUnit.SECONDS);
				Reply reply = second.get(10, TimeUnit.SECONDS).expect(201);
				assertBudget(reply, "$.budget", "120", "120", ALERT);
			} finally {
				release.countDown();
			}
		}
	}

	@Test
	void simultaneousExpenses_areBothSaved_andExactlyOneIsAlerted() throws Exception {
		CyclicBarrier barrier = new CyclicBarrier(2);
		List<Future<Reply>> results = new ArrayList<>();
		try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
			for (int i = 0; i < 2; i++) {
				results.add(executor.submit(() -> {
					barrier.await(10, TimeUnit.SECONDS);
					return api.post(ana, PATH, body(comida, "60", "2026-12-02T10:00:00"));
				}));
			}
		}

		List<Boolean> exceeded = new ArrayList<>();
		for (Future<Reply> result : results) {
			exceeded.add(result.get().expect(201).read("$.budget.exceeded"));
		}
		assertThat(exceeded).containsExactlyInAnyOrder(false, true);
		assertThat(expenseRepository.count()).isEqualTo(2);
	}

	private static void await(CountDownLatch latch) {
		try {
			if (!latch.await(30, TimeUnit.SECONDS)) {
				throw new IllegalStateException("La prueba no liberó el bloqueo a tiempo");
			}
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new IllegalStateException(e);
		}
	}

	@Test
	void deletingAnExpense_recalculatesTheConsumption_andRemovesTheAlertWhenBackWithinTheLimit() {
		long duplicated = register(comida, "50", "2026-12-02T10:00:00").id("$.id");
		register(comida, "60", "2026-12-03T10:00:00");
		// Un gasto de otro mes de la misma categoría no cuenta en diciembre.
		register(comida, "30", "2026-11-10T10:00:00");
		assertBudget(budget(comida, "2026-12"), "$", "110", "110", ALERT);

		api.delete(ana, PATH + "/" + duplicated).expect(204);

		assertBudget(budget(comida, "2026-12"), "$", "60", "60", null);
		assertBudget(budget(comida, "2026-11"), "$", "30", "30", null);
		assertThat(expenseRepository.count()).isEqualTo(2);
	}

	@Test
	void deletingAnExpense_ofACategoryWithoutLimit_onlyRemovesTheExpense() {
		long libre = api.post(ana, CATEGORIES, "{\"name\":\"Libre\",\"type\":\"EXPENSE\",\"icon\":\"icono\"}")
				.expect(201).id("$.id");
		long id = register(libre, "25", "2026-12-02T10:00:00").id("$.id");

		api.delete(ana, PATH + "/" + id).expect(204);

		api.get(ana, PATH + "/" + id).expect(404);
		assertThat(categoryRepository.findByIdAndUserId(libre, ana)).isPresent();
	}

}
