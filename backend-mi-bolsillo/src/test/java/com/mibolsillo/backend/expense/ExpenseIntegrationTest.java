package com.mibolsillo.backend.expense;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.context.WebApplicationContext;

import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.config.TimeProperties;
import com.mibolsillo.backend.expense.model.Expense;
import com.mibolsillo.backend.expense.persistence.ExpenseRepository;
import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.support.web.ApiClient;
import com.mibolsillo.backend.support.web.ApiClient.Reply;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

/** Escenarios de la US2 de punta a punta. */
@SpringBootTest
@ActiveProfiles("test")
class ExpenseIntegrationTest {

	private static final String PATH = "/api/v1/expenses";
	private static final String CATEGORIES = "/api/v1/categories";

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private CategoryRepository categoryRepository;

	@Autowired
	private SubcategoryRepository subcategoryRepository;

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
		comida = category(ana, "Comida", "EXPENSE");
	}

	@AfterEach
	void tearDown() {
		DatabaseCleaner.clean(jdbcTemplate);
	}

	private long category(long userId, String name, String type) {
		return api.post(userId, CATEGORIES,
				"{\"name\":\"" + name + "\",\"type\":\"" + type + "\",\"icon\":\"icono\"}").expect(201).id("$.id");
	}

	private static String body(long categoryId, String amount, String date) {
		return "{\"categoryId\":" + categoryId + ",\"description\":\"Almuerzo\",\"amount\":" + amount
				+ ",\"paymentMethod\":\"Efectivo\",\"transactionDate\":\"" + date + "\"}";
	}

	private long expense() {
		return api.post(ana, PATH, body(comida, "20.00", "2026-12-02T12:00:00")).expect(201).id("$.id");
	}

	private String stored(long id) {
		return api.get(ana, PATH + "/" + id).expect(200).body();
	}

	@Test
	void validExpense_isStoredAndCanBeRead() {
		Reply created = api.post(ana, PATH, body(comida, "20.00", "2026-12-02T12:00:00")).expect(201);

		Reply found = api.get(ana, PATH + "/" + created.id("$.id")).expect(200);
		assertThat(found.<String>read("$.description")).isEqualTo("Almuerzo");
		assertThat(found.<String>read("$.category.name")).isEqualTo("Comida");
		assertThat(found.<String>read("$.transactionDate")).isEqualTo("2026-12-02T12:00:00");
		assertThat(found.body()).contains("\"amount\":20.00");
	}

	@Test
	void missingOrInvalidData_isRejected_andNothingIsSaved() {
		Reply missing = api.post(ana, PATH, "{}").expect(400);
		assertThat(missing.<List<String>>read("$.errors[*].field")).containsExactlyInAnyOrder("categoryId",
				"description", "amount", "paymentMethod", "transactionDate");
		api.post(ana, PATH, body(comida, "0", "2026-12-02T12:00:00")).expect(400);

		assertThat(expenseRepository.count()).isZero();
	}

	@Test
	void incomeCategoryForeignCategoryAndForeignSubcategory_areRejected() {
		long salario = category(ana, "Salario", "INCOME");
		long ajena = category(luis, "Viajes", "EXPENSE");
		Subcategory deLuis = subcategoryRepository
				.save(new Subcategory(categoryRepository.findByIdAndUserId(ajena, luis).orElseThrow(), "Vuelos", null));

		Reply wrongType = api.post(ana, PATH, body(salario, "5", "2026-12-02T12:00:00")).expect(422);
		Reply foreign = api.post(ana, PATH, body(ajena, "5", "2026-12-02T12:00:00")).expect(422);
		Reply missing = api.post(ana, PATH, body(999_999, "5", "2026-12-02T12:00:00")).expect(422);
		api.post(ana, PATH, body(comida, "5", "2026-12-02T12:00:00").replace("{",
				"{\"subcategoryId\":" + deLuis.getId() + ",")).expect(422);

		assertThat(wrongType.<String>read("$.detail")).isEqualTo("La categoría no es de tipo gasto.");
		assertThat(foreign.<String>read("$.detail")).isEqualTo(missing.<String>read("$.detail"))
				.isEqualTo("La categoría no existe.");
		assertThat(expenseRepository.count()).isZero();
	}

	@Test
	void expense_canBeModified_keepingExactAmounts() {
		long id = expense();
		long mercado = category(ana, "Mercado", "EXPENSE");

		api.put(ana, PATH + "/" + id, body(mercado, "31.40", "2026-12-03T08:15:00")).expect(200);
		Reply patched = api.patch(ana, PATH + "/" + id, "{\"amount\":9999999999.99}").expect(200);

		assertThat(patched.body()).contains("\"amount\":9999999999.99");
		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.body()).contains("\"amount\":9999999999.99");
		assertThat(found.<String>read("$.category.name")).isEqualTo("Mercado");
		assertThat(found.<String>read("$.transactionDate")).isEqualTo("2026-12-03T08:15:00");
	}

	@Test
	void rejectedModification_keepsThePreviousData() {
		long id = expense();
		long salario = category(ana, "Salario", "INCOME");
		String before = stored(id);

		api.put(ana, PATH + "/" + id, body(salario, "50", "2026-12-02T12:00:00")).expect(422);
		api.patch(ana, PATH + "/" + id, "{\"amount\":-1}").expect(400);
		api.patch(ana, PATH + "/" + id, "{\"description\":null}").expect(400);
		api.patch(ana, PATH + "/" + id, "{\"categoryId\":" + salario + ",\"amount\":50}").expect(422);

		assertThat(stored(id)).isEqualTo(before);
	}

	@Test
	void fractionsOfASecond_areDroppedWithoutRounding() {
		Reply created = api.post(ana, PATH, body(comida, "5", "2026-11-30T23:59:59.999")).expect(201);

		assertThat(created.<String>read("$.transactionDate")).isEqualTo("2026-11-30T23:59:59");
		assertThat(jdbcTemplate.queryForObject("select transaction_date::text from expenses", String.class))
				.isEqualTo("2026-11-30 23:59:59");
	}

	@Test
	void anotherUser_cannotReadOrChangeTheExpense() {
		long id = expense();
		long viajes = category(luis, "Viajes", "EXPENSE");
		String before = stored(id);

		api.get(luis, PATH + "/" + id).expect(404);
		api.put(luis, PATH + "/" + id, body(viajes, "1", "2026-12-02T12:00:00")).expect(404);
		api.patch(luis, PATH + "/" + id, "{\"amount\":1}").expect(404);

		assertThat(stored(id)).isEqualTo(before);
	}

	@Test
	void renamingTheCategory_keepsTheExpenseAttachedToIt() {
		long id = expense();

		api.patch(ana, CATEGORIES + "/" + comida, "{\"name\":\"Alimentos\",\"icon\":\"pan\"}").expect(200);

		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.id("$.category.id")).isEqualTo(comida);
		assertThat(found.<String>read("$.category.name")).isEqualTo("Alimentos");
	}

	@Test
	void create_returnsTheRegistrationDateTime_inTheApplicationZone() {
		LocalDateTime before = LocalDateTime.now(timeProperties.timeZone()).minusSeconds(2);

		Reply created = api.post(ana, PATH, body(comida, "20.00", "2026-12-02T12:00:00")).expect(201);

		LocalDateTime after = LocalDateTime.now(timeProperties.timeZone()).plusSeconds(2);
		String createdAt = created.<String>read("$.createdAt");
		assertThat(createdAt).matches("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}");
		assertThat(LocalDateTime.parse(createdAt)).isBetween(before, after);
	}

	@Test
	void modifying_neverChangesTheRegistrationDateTime() {
		long id = expense();
		String registered = api.get(ana, PATH + "/" + id).expect(200).<String>read("$.createdAt");

		api.put(ana, PATH + "/" + id, body(comida, "30.50", "2026-12-02T12:00:00")).expect(200);
		api.patch(ana, PATH + "/" + id, "{\"amount\":7}").expect(200);

		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.<String>read("$.createdAt")).isEqualTo(registered);
	}

	@Test
	void patch_rejectsTheRegistrationDateTime_asANonModifiableField() {
		long id = expense();

		Reply rejected = api.patch(ana, PATH + "/" + id, "{\"createdAt\":\"2020-01-01T00:00:00\"}").expect(400);

		assertThat(rejected.<List<String>>read("$.errors[*].field")).contains("createdAt");
	}

	@Test
	void history_includesTheRegistrationDateTime_andOldRowsComeWithNull() {
		long recent = expense();
		// Un gasto anterior al cambio: se guarda con el constructor sin fecha de registro.
		expenseRepository.saveAndFlush(new Expense(userRepository.findById(ana).orElseThrow(),
				categoryRepository.findById(comida).orElseThrow(), null, "Antiguo", new BigDecimal("5.00"),
				"Efectivo", LocalDateTime.of(2026, 12, 3, 8, 0)));

		Reply page = api.get(ana, PATH + "?month=2026-12").expect(200);

		assertThat(page.<List<String>>read("$.content[?(@.id == " + recent + ")].createdAt")).hasSize(1)
				.doesNotContainNull();
		assertThat(page.body()).contains("\"createdAt\":null");
	}

	@Test
	void delete_removesTheExpenseFromTheHistory_keepingTheCategoryTheSubcategoryAndTheRest() {
		Subcategory almuerzos = subcategoryRepository.save(
				new Subcategory(categoryRepository.findByIdAndUserId(comida, ana).orElseThrow(), "Almuerzos", null));
		long target = api.post(ana, PATH, body(comida, "20.00", "2026-12-02T12:00:00")
				.replace("{", "{\"subcategoryId\":" + almuerzos.getId() + ",")).expect(201).id("$.id");
		long other = expense();
		String otherBefore = stored(other);
		assertThat(api.get(ana, PATH + "?month=2026-12").expect(200).<Number>read("$.totalElements").longValue())
				.isEqualTo(2);

		Reply deleted = api.delete(ana, PATH + "/" + target).expect(204);

		assertThat(deleted.body()).isEmpty();
		Reply history = api.get(ana, PATH + "?month=2026-12").expect(200);
		assertThat(history.<Number>read("$.totalElements").longValue()).isEqualTo(1);
		assertThat(history.<List<Number>>read("$.content[*].id")).extracting(Number::longValue).containsExactly(other);
		api.get(ana, PATH + "/" + target).expect(404);
		assertThat(stored(other)).isEqualTo(otherBefore);
		assertThat(categoryRepository.findByIdAndUserId(comida, ana)).isPresent();
		assertThat(subcategoryRepository.findById(almuerzos.getId())).isPresent();
		assertThat(expenseRepository.count()).isEqualTo(1);
	}

}
