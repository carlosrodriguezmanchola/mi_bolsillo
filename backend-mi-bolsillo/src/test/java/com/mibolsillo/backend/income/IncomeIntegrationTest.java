package com.mibolsillo.backend.income;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.context.WebApplicationContext;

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
	private IncomeRepository incomeRepository;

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

}
