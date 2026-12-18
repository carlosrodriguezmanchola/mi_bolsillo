package com.mibolsillo.backend.balance;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.YearMonth;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.context.WebApplicationContext;

import com.mibolsillo.backend.config.TimeProperties;
import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.support.web.ApiClient;
import com.mibolsillo.backend.support.web.ApiClient.Reply;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

/** Totales y saldos de un mes de punta a punta, contra PostgreSQL. */
@SpringBootTest
@ActiveProfiles("test")
class BalanceIntegrationTest {

	private static final String PATH = "/api/v1/balance";

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private TimeProperties timeProperties;

	private ApiClient api;
	private long ana;
	private long luis;
	private long marta;
	private long anaSalary;
	private long anaFood;
	private long luisSalary;

	@BeforeEach
	void setUp() {
		DatabaseCleaner.clean(jdbcTemplate);
		api = new ApiClient(context);
		ana = userRepository.save(new User("Ana", "ana@correo.com", "$2a$hash")).getId();
		luis = userRepository.save(new User("Luis", "luis@correo.com", "$2a$hash")).getId();
		marta = userRepository.save(new User("Marta", "marta@correo.com", "$2a$hash")).getId();
		anaSalary = category(ana, "Salario", "INCOME");
		anaFood = category(ana, "Comida", "EXPENSE");
		luisSalary = category(luis, "Ventas", "INCOME");
	}

	@AfterEach
	void tearDown() {
		DatabaseCleaner.clean(jdbcTemplate);
	}

	private long category(long userId, String name, String type) {
		return api.post(userId, "/api/v1/categories",
				"{\"name\":\"" + name + "\",\"type\":\"" + type + "\",\"icon\":\"icono\"}").expect(201).id("$.id");
	}

	private void income(long userId, long categoryId, String amount, String date) {
		api.post(userId, "/api/v1/incomes", "{\"categoryId\":" + categoryId + ",\"description\":\"Ingreso\","
				+ "\"amount\":" + amount + ",\"receiptMethod\":\"Efectivo\",\"transactionDate\":\"" + date + "\"}")
				.expect(201);
	}

	private void expense(long userId, long categoryId, String amount, String date) {
		api.post(userId, "/api/v1/expenses", "{\"categoryId\":" + categoryId + ",\"description\":\"Gasto\","
				+ "\"amount\":" + amount + ",\"paymentMethod\":\"Efectivo\",\"transactionDate\":\"" + date + "\"}")
				.expect(201);
	}

	/** Movimientos de Ana: el mes 2026-12, el anterior, uno de hace años y uno de un mes posterior. */
	private void anaMovements() {
		income(ana, anaSalary, "3000000.00", "2026-12-02T09:00:00");
		income(ana, anaSalary, "100.00", "2026-12-31T23:59:59");
		income(ana, anaSalary, "7777.00", "2027-01-01T00:00:00");
		income(ana, anaSalary, "500000.00", "2026-11-15T10:00:00");
		income(ana, anaSalary, "40.10", "2018-01-01T08:00:00");
		expense(ana, anaFood, "1250500.00", "2026-12-10T13:30:00");
		expense(ana, anaFood, "200000.00", "2026-11-20T19:00:00");
		expense(ana, anaFood, "0.20", "2018-03-05T12:00:00");
	}

	@Test
	void balance_addsTheMonth_andTheWholeHistoryUntilTheEndOfTheMonth() {
		anaMovements();

		Reply december = api.get(ana, PATH + "?month=2026-12").expect(200);

		assertThat(december.<String>read("$.month")).isEqualTo("2026-12");
		// El 31 a las 23:59:59 entra en diciembre; el 1 de enero a las 00:00:00 ya no.
		assertThat(december.body()).contains("\"incomeTotal\":3000100.00", "\"expenseTotal\":1250500.00",
				"\"monthBalance\":1749600.00",
				// 500000,00 + 40,10 - 200000,00 - 0,20 de lo anterior, más 1749600,00 del mes; el ingreso
				// de 2018 se cuenta (el acumulado no tiene límite de años) y el de enero de 2027 no.
				"\"accumulatedBalance\":2049639.90");
	}

	@Test
	void balance_ofAPastMonth_endsAtTheEndOfThatMonth() {
		anaMovements();

		Reply november = api.get(ana, PATH + "?month=2026-11").expect(200);

		assertThat(november.body()).contains("\"incomeTotal\":500000.00", "\"expenseTotal\":200000.00",
				"\"monthBalance\":300000.00", "\"accumulatedBalance\":300039.90");
	}

	@Test
	void balance_ofAMonthBeforeTheFirstMovement_isZero() {
		anaMovements();

		Reply old = api.get(ana, PATH + "?month=2010-05").expect(200);

		assertThat(old.body()).contains("\"incomeTotal\":0.00", "\"expenseTotal\":0.00", "\"monthBalance\":0.00",
				"\"accumulatedBalance\":0.00");
	}

	@Test
	void balance_onlyCountsTheMovementsOfTheAuthenticatedUser() {
		anaMovements();
		income(luis, luisSalary, "999.99", "2026-12-15T08:00:00");

		Reply luisBalance = api.get(luis, PATH + "?month=2026-12").expect(200);
		Reply anaBalance = api.get(ana, PATH + "?month=2026-12").expect(200);

		assertThat(luisBalance.body()).contains("\"incomeTotal\":999.99", "\"expenseTotal\":0.00",
				"\"monthBalance\":999.99", "\"accumulatedBalance\":999.99");
		assertThat(anaBalance.body()).contains("\"accumulatedBalance\":2049639.90");
	}

	@Test
	void balance_isZeroForAUserWithoutMovements() {
		Reply empty = api.get(marta, PATH + "?month=2026-12").expect(200);

		assertThat(empty.body()).contains("\"incomeTotal\":0.00", "\"expenseTotal\":0.00", "\"monthBalance\":0.00",
				"\"accumulatedBalance\":0.00");
	}

	@Test
	void balance_canBeNegative() {
		long food = category(marta, "Comida", "EXPENSE");
		long pay = category(marta, "Pago", "INCOME");
		income(marta, pay, "10.00", "2026-12-01T00:00:00");
		expense(marta, food, "25.50", "2026-12-02T00:00:00");
		expense(marta, food, "100.00", "2026-10-02T00:00:00");

		Reply negative = api.get(marta, PATH + "?month=2026-12").expect(200);

		assertThat(negative.body()).contains("\"monthBalance\":-15.50", "\"accumulatedBalance\":-115.50");
	}

	@Test
	void balance_addsDecimalsWithoutRoundingErrors() {
		long pay = category(marta, "Pago", "INCOME");
		income(marta, pay, "0.10", "2026-06-01T08:00:00");
		income(marta, pay, "0.20", "2026-06-02T08:00:00");
		income(marta, pay, "0.30", "2026-06-03T08:00:00");

		Reply june = api.get(marta, PATH + "?month=2026-06").expect(200);

		assertThat(june.body()).contains("\"incomeTotal\":0.60", "\"accumulatedBalance\":0.60");
	}

	@Test
	void balance_usesTheCurrentMonthOfTheApplication_whenNoMonthIsGiven() {
		Reply current = api.get(ana, PATH).expect(200);

		assertThat(current.<String>read("$.month"))
				.isEqualTo(YearMonth.now(timeProperties.timeZone()).toString());
	}

	@Test
	void balance_rejectsAnInvalidMonthInSpanish() {
		Reply invalid = api.get(ana, PATH + "?month=2026-13").expect(400);

		assertThat(invalid.<List<String>>read("$.errors[?(@.field == 'month')].message"))
				.containsExactly("El mes debe tener el formato AAAA-MM");
	}

	@Test
	void deleting_aMovement_removesItFromTheTotalsAndTheBalances() {
		income(ana, anaSalary, "3000000.00", "2026-12-02T09:00:00");
		long duplicated = expenseId(ana, anaFood, "100000.00", "2026-12-05T10:00:00");
		expense(ana, anaFood, "350000.00", "2026-12-06T10:00:00");
		Reply before = api.get(ana, PATH + "?month=2026-12").expect(200);
		assertThat(before.body()).contains("\"expenseTotal\":450000.00", "\"monthBalance\":2550000.00",
				"\"accumulatedBalance\":2550000.00");

		api.delete(ana, "/api/v1/expenses/" + duplicated).expect(204);

		Reply after = api.get(ana, PATH + "?month=2026-12").expect(200);
		assertThat(after.body()).contains("\"incomeTotal\":3000000.00", "\"expenseTotal\":350000.00",
				"\"monthBalance\":2650000.00", "\"accumulatedBalance\":2650000.00");
	}

	@Test
	void deleting_theOnlyExpenseOfTheMonth_leavesTheTotalAtZero() {
		long only = expenseId(ana, anaFood, "40.50", "2026-12-05T10:00:00");

		api.delete(ana, "/api/v1/expenses/" + only).expect(204);

		assertThat(api.get(ana, PATH + "?month=2026-12").expect(200).body()).contains("\"expenseTotal\":0.00",
				"\"monthBalance\":0.00");
	}

	private long expenseId(long userId, long categoryId, String amount, String date) {
		return api.post(userId, "/api/v1/expenses", "{\"categoryId\":" + categoryId + ",\"description\":\"Gasto\","
				+ "\"amount\":" + amount + ",\"paymentMethod\":\"Efectivo\",\"transactionDate\":\"" + date + "\"}")
				.expect(201).id("$.id");
	}

}
