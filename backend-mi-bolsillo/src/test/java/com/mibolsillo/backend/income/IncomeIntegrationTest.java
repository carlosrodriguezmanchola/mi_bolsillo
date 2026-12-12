package com.mibolsillo.backend.income;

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

import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
import com.mibolsillo.backend.config.TimeProperties;
import com.mibolsillo.backend.income.model.Income;
import com.mibolsillo.backend.income.persistence.IncomeRepository;
import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.support.web.ApiClient;
import com.mibolsillo.backend.support.web.ApiClient.Reply;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

/** Escenarios de la US3 de punta a punta. */
@SpringBootTest
@ActiveProfiles("test")
class IncomeIntegrationTest {

	private static final String PATH = "/api/v1/incomes";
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
	private IncomeRepository incomeRepository;

	@Autowired
	private TimeProperties timeProperties;

	private ApiClient api;
	private long ana;
	private long luis;
	private long salario;

	@BeforeEach
	void setUp() {
		DatabaseCleaner.clean(jdbcTemplate);
		api = new ApiClient(context);
		ana = userRepository.save(new User("Ana", "ana@correo.com", "$2a$hash")).getId();
		luis = userRepository.save(new User("Luis", "luis@correo.com", "$2a$hash")).getId();
		salario = category(ana, "Salario", "INCOME");
	}

	@AfterEach
	void tearDown() {
		DatabaseCleaner.clean(jdbcTemplate);
	}

	private long category(long userId, String name, String type) {
		return api.post(userId, CATEGORIES,
				"{\"name\":\"" + name + "\",\"type\":\"" + type + "\",\"icon\":\"icono\"}").expect(201).id("$.id");
	}

	private static String body(long categoryId, String amount) {
		return "{\"categoryId\":" + categoryId + ",\"description\":\"Nómina\",\"amount\":" + amount
				+ ",\"receiptMethod\":\"Transferencia\",\"transactionDate\":\"2026-12-02T12:00:00\"}";
	}

	private long income() {
		return api.post(ana, PATH, body(salario, "1500.00")).expect(201).id("$.id");
	}

	private String stored(long id) {
		return api.get(ana, PATH + "/" + id).expect(200).body();
	}

	@Test
	void validIncome_isStoredAndCanBeRead() {
		long id = income();

		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.<String>read("$.description")).isEqualTo("Nómina");
		assertThat(found.<String>read("$.category.name")).isEqualTo("Salario");
		assertThat(found.<String>read("$.receiptMethod")).isEqualTo("Transferencia");
		assertThat(found.body()).contains("\"amount\":1500.00");
	}

	@Test
	void missingOrInvalidData_isRejected_andNothingIsSaved() {
		Reply missing = api.post(ana, PATH, "{}").expect(400);
		assertThat(missing.<List<String>>read("$.errors[*].field")).containsExactlyInAnyOrder("categoryId",
				"description", "amount", "receiptMethod", "transactionDate");
		api.post(ana, PATH, body(salario, "0")).expect(400);

		assertThat(incomeRepository.count()).isZero();
	}

	@Test
	void expenseCategoryAndForeignCategory_areRejected() {
		long comida = category(ana, "Comida", "EXPENSE");
		long ajena = category(luis, "Ventas", "INCOME");

		Reply wrongType = api.post(ana, PATH, body(comida, "5")).expect(422);
		Reply foreign = api.post(ana, PATH, body(ajena, "5")).expect(422);
		Reply missing = api.post(ana, PATH, body(999_999, "5")).expect(422);

		assertThat(wrongType.<String>read("$.detail")).isEqualTo("La categoría no es de tipo ingreso.");
		assertThat(foreign.<String>read("$.detail")).isEqualTo(missing.<String>read("$.detail"))
				.isEqualTo("La categoría no existe.");
		assertThat(incomeRepository.count()).isZero();
	}

	@Test
	void anotherUser_cannotReadOrChangeTheIncome() {
		long id = income();
		long ventas = category(luis, "Ventas", "INCOME");
		String before = stored(id);

		api.get(luis, PATH + "/" + id).expect(404);
		api.put(luis, PATH + "/" + id, body(ventas, "1")).expect(404);
		api.patch(luis, PATH + "/" + id, "{\"amount\":1}").expect(404);

		assertThat(stored(id)).isEqualTo(before);
	}

	@Test
	void income_canBeModified() {
		long id = income();

		api.put(ana, PATH + "/" + id, body(salario, "1600.25")).expect(200);
		api.patch(ana, PATH + "/" + id, "{\"receiptMethod\":\"Efectivo\"}").expect(200);

		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.body()).contains("\"amount\":1600.25");
		assertThat(found.<String>read("$.receiptMethod")).isEqualTo("Efectivo");
	}

	@Test
	void renamingTheCategory_keepsTheIncomeAttachedToIt() {
		long id = income();

		api.patch(ana, CATEGORIES + "/" + salario, "{\"name\":\"Sueldo\",\"icon\":\"billete\"}").expect(200);

		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.id("$.category.id")).isEqualTo(salario);
		assertThat(found.<String>read("$.category.name")).isEqualTo("Sueldo");
	}

	@Test
	void create_returnsTheRegistrationDateTime_inTheApplicationZone() {
		LocalDateTime before = LocalDateTime.now(timeProperties.timeZone()).minusSeconds(2);

		Reply created = api.post(ana, PATH, body(salario, "1500.00")).expect(201);

		LocalDateTime after = LocalDateTime.now(timeProperties.timeZone()).plusSeconds(2);
		String createdAt = created.<String>read("$.createdAt");
		assertThat(createdAt).matches("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}");
		assertThat(LocalDateTime.parse(createdAt)).isBetween(before, after);
	}

	@Test
	void modifying_neverChangesTheRegistrationDateTime() {
		long id = income();
		String registered = api.get(ana, PATH + "/" + id).expect(200).<String>read("$.createdAt");

		api.put(ana, PATH + "/" + id, body(salario, "1600.25")).expect(200);
		api.patch(ana, PATH + "/" + id, "{\"amount\":7}").expect(200);

		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.<String>read("$.createdAt")).isEqualTo(registered);
	}

	@Test
	void patch_rejectsTheRegistrationDateTime_asANonModifiableField() {
		long id = income();

		Reply rejected = api.patch(ana, PATH + "/" + id, "{\"createdAt\":\"2020-01-01T00:00:00\"}").expect(400);

		assertThat(rejected.<List<String>>read("$.errors[*].field")).contains("createdAt");
	}

	@Test
	void history_includesTheRegistrationDateTime_andOldRowsComeWithNull() {
		long recent = income();
		// Un ingreso anterior al cambio: se guarda con el constructor sin fecha de registro.
		incomeRepository.saveAndFlush(new Income(userRepository.findById(ana).orElseThrow(),
				categoryRepository.findById(salario).orElseThrow(), null, "Antiguo", new BigDecimal("5.00"),
				"Efectivo", LocalDateTime.of(2026, 12, 3, 8, 0)));

		Reply page = api.get(ana, PATH + "?month=2026-12").expect(200);

		assertThat(page.<List<String>>read("$.content[?(@.id == " + recent + ")].createdAt")).hasSize(1)
				.doesNotContainNull();
		assertThat(page.body()).contains("\"createdAt\":null");
	}

	@Test
	void delete_removesTheIncomeFromTheHistoryAndTheBalance_keepingTheCategoryAndTheSubcategory() {
		Subcategory extras = subcategoryRepository.save(
				new Subcategory(categoryRepository.findByIdAndUserId(salario, ana).orElseThrow(), "Extras", null));
		long target = api.post(ana, PATH, body(salario, "1500.00")
				.replace("{", "{\"subcategoryId\":" + extras.getId() + ",")).expect(201).id("$.id");
		long other = income();
		String otherBefore = stored(other);
		assertThat(api.get(ana, "/api/v1/balance?month=2026-12").expect(200).body()).contains("\"incomeTotal\":3000.00");

		Reply deleted = api.delete(ana, PATH + "/" + target).expect(204);

		assertThat(deleted.body()).isEmpty();
		Reply history = api.get(ana, PATH + "?month=2026-12").expect(200);
		assertThat(history.<Number>read("$.totalElements").longValue()).isEqualTo(1);
		assertThat(history.<List<Number>>read("$.content[*].id")).extracting(Number::longValue).containsExactly(other);
		api.get(ana, PATH + "/" + target).expect(404);
		assertThat(stored(other)).isEqualTo(otherBefore);
		assertThat(api.get(ana, "/api/v1/balance?month=2026-12").expect(200).body())
				.contains("\"incomeTotal\":1500.00", "\"accumulatedBalance\":1500.00");
		assertThat(categoryRepository.findByIdAndUserId(salario, ana)).isPresent();
		assertThat(subcategoryRepository.findById(extras.getId())).isPresent();
	}

	@Test
	void delete_ofTheOnlyIncomeOfTheMonth_leavesTheTotalAtZero() {
		long only = income();

		api.delete(ana, PATH + "/" + only).expect(204);

		assertThat(api.get(ana, "/api/v1/balance?month=2026-12").expect(200).body()).contains("\"incomeTotal\":0.00");
		assertThat(api.get(ana, PATH + "?month=2026-12").expect(200).<Number>read("$.totalElements").longValue())
				.isZero();
	}

}
