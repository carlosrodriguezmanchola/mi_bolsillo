package com.mibolsillo.backend.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.context.WebApplicationContext;

import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.support.web.ApiClient;
import com.mibolsillo.backend.support.web.ApiClient.Reply;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

/**
 * Eliminar un ingreso o un gasto: aislamiento entre usuarios, respuesta idéntica para un registro ajeno,
 * inexistente o ya eliminado, doble eliminación y peticiones simultáneas. Es una prueba de verificación
 * de los dos módulos a la vez (como {@link HistoryIntegrationTest}).
 */
@SpringBootTest
@ActiveProfiles("test")
class DeleteTransactionIntegrationTest {

	/** Cada tipo de movimiento con su ruta, su categoría y el nombre de su campo de método. */
	enum Kind {

		INCOMES("/api/v1/incomes", "INCOME", "receiptMethod", "El ingreso no existe."),
		EXPENSES("/api/v1/expenses", "EXPENSE", "paymentMethod", "El gasto no existe.");

		final String path;
		final String categoryType;
		final String methodField;
		final String notFound;

		Kind(String path, String categoryType, String methodField, String notFound) {
			this.path = path;
			this.categoryType = categoryType;
			this.methodField = methodField;
			this.notFound = notFound;
		}

	}

	private static final String CATEGORIES = "/api/v1/categories";

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private UserRepository userRepository;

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

	private long category(long userId, Kind kind, String name) {
		return api.post(userId, CATEGORIES, "{\"name\":\"" + name + "\",\"type\":\"" + kind.categoryType
				+ "\",\"icon\":\"icono\",\"budgetLimit\":" + (kind == Kind.EXPENSES ? "500" : "null") + "}")
				.expect(201).id("$.id");
	}

	private long create(long userId, Kind kind, long categoryId) {
		return api.post(userId, kind.path, "{\"categoryId\":" + categoryId + ",\"description\":\"Registro\","
				+ "\"amount\":10.00,\"" + kind.methodField + "\":\"Efectivo\","
				+ "\"transactionDate\":\"2026-12-02T12:00:00\"}").expect(201).id("$.id");
	}

	/** Lo que el contrato fija de un "no encontrado": estado, tipo y mensaje (no la ruta de la petición). */
	private static List<Object> shape(Reply reply) {
		return List.of(reply.status(), reply.<String>read("$.title"), reply.<String>read("$.detail"));
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void delete_ofAForeignMissingOrAlreadyDeletedRecord_givesTheSameNotFound_andForeignDataSurvives(Kind kind) {
		long salaryOrFood = category(ana, kind, "Categoría");
		long id = create(ana, kind, salaryOrFood);

		Reply foreign = api.delete(luis, kind.path + "/" + id).expect(404);
		api.get(ana, kind.path + "/" + id).expect(200);
		Reply missing = api.delete(ana, kind.path + "/999999").expect(404);
		api.delete(ana, kind.path + "/" + id).expect(204);
		Reply again = api.delete(ana, kind.path + "/" + id).expect(404);

		assertThat(shape(foreign)).isEqualTo(shape(missing)).isEqualTo(shape(again));
		assertThat(foreign.<String>read("$.detail")).isEqualTo(kind.notFound);
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void delete_withANonNumericIdOrWithoutToken_isRejected_andTheRecordSurvives(Kind kind) {
		long id = create(ana, kind, category(ana, kind, "Categoría"));

		api.delete(ana, kind.path + "/abc").expect(400);
		api.deleteWithoutToken(kind.path + "/" + id).expect(401);

		api.get(ana, kind.path + "/" + id).expect(200);
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void delete_twiceInARow_answersNoContentThenNotFound_fiftyTimes_neverServerError(Kind kind) {
		long categoryId = category(ana, kind, "Categoría");

		for (int i = 0; i < 50; i++) {
			long id = create(ana, kind, categoryId);
			api.delete(ana, kind.path + "/" + id).expect(204);
			api.delete(ana, kind.path + "/" + id).expect(404);
		}

		assertThat(count(kind)).isZero();
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void delete_simultaneously_oneSucceedsAndTheOtherIsNotFound_neverServerError(Kind kind) throws Exception {
		long categoryId = category(ana, kind, "Categoría");

		try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
			for (int round = 0; round < 20; round++) {
				long id = create(ana, kind, categoryId);
				CyclicBarrier barrier = new CyclicBarrier(2);
				List<Future<Reply>> results = new ArrayList<>();
				for (int i = 0; i < 2; i++) {
					results.add(executor.submit(() -> {
						barrier.await(10, TimeUnit.SECONDS);
						return api.delete(ana, kind.path + "/" + id);
					}));
				}

				List<Integer> statuses = new ArrayList<>();
				for (Future<Reply> result : results) {
					statuses.add(result.get(30, TimeUnit.SECONDS).status());
				}
				assertThat(statuses).as("ronda %s", round).containsExactlyInAnyOrder(204, 404);
			}
		}
		assertThat(count(kind)).isZero();
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void delete_changesNothingElse_otherRecordsCategoriesAndTheBudgetLimit(Kind kind) {
		long categoryId = category(ana, kind, "Categoría");
		long target = create(ana, kind, categoryId);
		long sibling = create(ana, kind, categoryId);
		long luisCategory = category(luis, kind, "Categoría");
		long luisRecord = create(luis, kind, luisCategory);
		String siblingBefore = api.get(ana, kind.path + "/" + sibling).expect(200).body();
		String luisBefore = api.get(luis, kind.path + "/" + luisRecord).expect(200).body();
		String categoryBefore = api.get(ana, CATEGORIES + "/" + categoryId).expect(200).body();

		api.delete(ana, kind.path + "/" + target).expect(204);

		assertThat(api.get(ana, kind.path + "/" + sibling).expect(200).body()).isEqualTo(siblingBefore);
		assertThat(api.get(luis, kind.path + "/" + luisRecord).expect(200).body()).isEqualTo(luisBefore);
		assertThat(api.get(ana, CATEGORIES + "/" + categoryId).expect(200).body()).isEqualTo(categoryBefore);
	}

	private int count(Kind kind) {
		// El nombre de la tabla sale de una constante de la prueba, no de un dato externo.
		String table = kind == Kind.INCOMES ? "incomes" : "expenses";
		return jdbcTemplate.queryForObject("select count(*) from " + table, Integer.class);
	}

}
