package com.mibolsillo.backend.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.context.WebApplicationContext;

import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
import com.mibolsillo.backend.config.TimeProperties;
import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.support.web.ApiClient;
import com.mibolsillo.backend.support.web.ApiClient.Reply;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

/** Escenarios de la US4 de punta a punta, iguales para gastos e ingresos. */
@SpringBootTest
@ActiveProfiles("test")
class HistoryIntegrationTest {

	enum Kind {

		EXPENSE("/api/v1/expenses", "paymentMethod"),
		INCOME("/api/v1/incomes", "receiptMethod");

		private final String path;
		private final String methodField;

		Kind(String path, String methodField) {
			this.path = path;
			this.methodField = methodField;
		}

	}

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
	private TimeProperties timeProperties;

	private ApiClient api;
	private long ana;
	private long luis;

	@BeforeEach
	void setUp() {
		DatabaseCleaner.clean(jdbcTemplate);
		api = new ApiClient(context);
		ana = userRepository.save(new User("Ana", "ana@correo.com", "$2a$hash")).getId();
		luis = userRepository.save(new User("Luis", "luis@correo.com", "$2a$hash")).getId();
	}

	@AfterEach
	void tearDown() {
		DatabaseCleaner.clean(jdbcTemplate);
	}

	private long category(long userId, Kind kind) {
		return api.post(userId, "/api/v1/categories",
				"{\"name\":\"General\",\"type\":\"" + kind + "\",\"icon\":\"icono\"}").expect(201).id("$.id");
	}

	private static String body(Kind kind, long categoryId, Long subcategoryId, String date) {
		return "{\"categoryId\":" + categoryId + ",\"subcategoryId\":" + subcategoryId
				+ ",\"description\":\"Movimiento\",\"amount\":10,\"" + kind.methodField
				+ "\":\"Efectivo\",\"transactionDate\":\"" + date + "\"}";
	}

	private long register(long userId, Kind kind, long categoryId, String date) {
		return api.post(userId, kind.path, body(kind, categoryId, null, date)).expect(201).id("$.id");
	}

	private static List<Long> ids(Reply page) {
		return page.<List<Number>>read("$.content[*].id").stream().map(Number::longValue).toList();
	}

	private List<Long> history(long userId, Kind kind, String query) {
		return ids(api.get(userId, kind.path + query).expect(200));
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void withoutMonth_showsOnlyTheCurrentOne_newestFirst(Kind kind) {
		long category = category(ana, kind);
		YearMonth now = YearMonth.now(timeProperties.timeZone());
		long first = register(ana, kind, category, now.atDay(1) + "T08:00:00");
		long second = register(ana, kind, category, now.atDay(2) + "T08:00:00");
		long previous = register(ana, kind, category, now.minusMonths(1).atDay(15) + "T08:00:00");

		assertThat(history(ana, kind, "")).containsExactly(second, first);
		assertThat(history(ana, kind, "?month=" + now.minusMonths(1))).containsExactly(previous);
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void firstAndLastSecondOfAMonth_belongOnlyToThatMonth(Kind kind) {
		long category = category(ana, kind);
		long start = register(ana, kind, category, "2026-03-01T00:00:00");
		long end = register(ana, kind, category, "2026-03-31T23:59:59.999");

		assertThat(history(ana, kind, "?month=2026-03")).containsExactly(end, start);
		assertThat(history(ana, kind, "?month=2026-02")).isEmpty();
		assertThat(history(ana, kind, "?month=2026-04")).isEmpty();
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void pages_coverEveryMovementExactlyOnce(Kind kind) {
		long category = category(ana, kind);
		List<Long> expected = new ArrayList<>();
		// Varios a la misma hora: entre ellos va primero el último registrado.
		for (int i = 0; i < 4; i++) {
			expected.addFirst(register(ana, kind, category, "2026-05-10T12:00:00"));
		}
		expected.addFirst(register(ana, kind, category, "2026-05-20T12:00:00"));
		expected.addLast(register(ana, kind, category, "2026-05-01T12:00:00"));
		expected.addLast(register(ana, kind, category, "2026-05-01T11:00:00"));

		List<Long> seen = new ArrayList<>();
		for (int page = 0; page < 3; page++) {
			Reply reply = api.get(ana, kind.path + "?month=2026-05&size=3&page=" + page).expect(200);
			assertThat(reply.id("$.totalElements")).isEqualTo(7);
			assertThat(reply.id("$.totalPages")).isEqualTo(3);
			assertThat(reply.id("$.page")).isEqualTo(page);
			assertThat(reply.id("$.size")).isEqualTo(3);
			seen.addAll(ids(reply));
		}

		assertThat(seen).containsExactlyElementsOf(expected);
		assertThat(history(ana, kind, "?month=2026-05&size=3&page=3")).isEmpty();
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void emptyMonth_returnsAnEmptyList(Kind kind) {
		Reply reply = api.get(ana, kind.path + "?month=2020-01").expect(200);

		assertThat(ids(reply)).isEmpty();
		assertThat(reply.id("$.totalElements")).isZero();
		assertThat(reply.id("$.totalPages")).isZero();
		assertThat(reply.id("$.size")).isEqualTo(20);
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void eachUser_seesOnlyTheirOwnMovements(Kind kind) {
		long deAna = register(ana, kind, category(ana, kind), "2026-06-05T09:00:00");
		long deLuis = register(luis, kind, category(luis, kind), "2026-06-05T09:00:00");

		assertThat(history(ana, kind, "?month=2026-06")).containsExactly(deAna);
		assertThat(history(luis, kind, "?month=2026-06")).containsExactly(deLuis);
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void changingTheDate_movesTheMovementToTheOtherMonth(Kind kind) {
		long category = category(ana, kind);
		long id = register(ana, kind, category, "2026-07-05T09:00:00");

		api.patch(ana, kind.path + "/" + id, "{\"transactionDate\":\"2026-08-05T09:00:00\"}").expect(200);

		assertThat(history(ana, kind, "?month=2026-07")).isEmpty();
		assertThat(history(ana, kind, "?month=2026-08")).containsExactly(id);
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void elements_carryTheCategoryAndSubcategoryNames(Kind kind) {
		long category = category(ana, kind);
		long subcategory = subcategoryRepository
				.save(new Subcategory(categoryRepository.findByIdAndUserId(category, ana).orElseThrow(), "Detalle",
						null))
				.getId();
		api.post(ana, kind.path, body(kind, category, subcategory, "2026-09-05T09:00:00")).expect(201);

		Reply reply = api.get(ana, kind.path + "?month=2026-09").expect(200);

		assertThat(reply.<String>read("$.content[0].category.name")).isEqualTo("General");
		assertThat(reply.<String>read("$.content[0].subcategory.name")).isEqualTo("Detalle");
		if (kind == Kind.EXPENSE) {
			assertThat(reply.<Object>read("$.content[0].budget")).isNull();
		}
	}

}
