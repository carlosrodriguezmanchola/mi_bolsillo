package com.mibolsillo.backend.category;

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
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.context.WebApplicationContext;

import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.support.web.ApiClient;
import com.mibolsillo.backend.support.web.ApiClient.Reply;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

/** Escenarios de la US1 de punta a punta. Sin transacción de prueba: cada petición confirma. */
@SpringBootTest
@ActiveProfiles("test")
class CategoryIntegrationTest {

	private static final String PATH = "/api/v1/categories";

	@Autowired
	private WebApplicationContext context;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private CategoryRepository categoryRepository;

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

	private static String body(String name, String type) {
		return "{\"name\":\"" + name + "\",\"type\":\"" + type + "\",\"icon\":\"icono\"}";
	}

	private long create(long userId, String name, String type) {
		return api.post(userId, PATH, body(name, type)).expect(201).id("$.id");
	}

	private List<String> names(long userId, String query) {
		return api.get(userId, PATH + query).expect(200).read("$[*].name");
	}

	@Test
	void createdCategory_isStoredAndListed() {
		long id = create(ana, "Comida", "EXPENSE");

		assertThat(names(ana, "")).containsExactly("Comida");
		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.<String>read("$.type")).isEqualTo("EXPENSE");
		assertThat(found.<Object>read("$.budgetLimit")).isNull();
	}

	@Test
	void sameName_isRejectedForTheSameType_andAcceptedForTheOther() {
		create(ana, "Comida", "EXPENSE");
		create(ana, "Otros", "EXPENSE");

		Reply duplicated = api.post(ana, PATH, body("comida", "EXPENSE")).expect(409);
		assertThat(duplicated.<String>read("$.detail")).isEqualTo("Ya existe una categoría con ese nombre y tipo.");
		create(ana, "Otros", "INCOME");

		assertThat(categoryRepository.count()).isEqualTo(3);
	}

	@Test
	void list_canBeFilteredByType_andShowsOnlyOwnCategories() {
		create(ana, "Comida", "EXPENSE");
		create(ana, "Salario", "INCOME");
		create(luis, "Viajes", "EXPENSE");

		assertThat(names(ana, "?type=EXPENSE")).containsExactly("Comida");
		assertThat(names(ana, "")).containsExactly("Comida", "Salario");
		assertThat(names(luis, "")).containsExactly("Viajes");
	}

	@Test
	void nameAndIcon_canBeChanged() {
		long id = create(ana, "Comida", "EXPENSE");

		api.put(ana, PATH + "/" + id, "{\"name\":\"Alimentos\",\"icon\":\"pan\"}").expect(200);
		api.patch(ana, PATH + "/" + id, "{\"icon\":\"fruta\"}").expect(200);

		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.<String>read("$.name")).isEqualTo("Alimentos");
		assertThat(found.<String>read("$.icon")).isEqualTo("fruta");
	}

	@Test
	void incompleteCategory_isRejectedInSpanish_andNothingIsSaved() {
		Reply rejected = api.post(ana, PATH, "{\"name\":\"\"}").expect(400);

		assertThat(rejected.<List<String>>read("$.errors[*].field")).containsExactlyInAnyOrder("name", "type", "icon");
		assertThat(categoryRepository.count()).isZero();
	}

	@Test
	void renamingToAnotherOwnName_isRejectedWithoutChanges() {
		create(ana, "Comida", "EXPENSE");
		long id = create(ana, "Viajes", "EXPENSE");

		api.put(ana, PATH + "/" + id, "{\"name\":\"COMIDA\",\"icon\":\"otro\"}").expect(409);
		api.patch(ana, PATH + "/" + id, "{\"name\":\"comida\"}").expect(409);

		Reply found = api.get(ana, PATH + "/" + id).expect(200);
		assertThat(found.<String>read("$.name")).isEqualTo("Viajes");
		assertThat(found.<String>read("$.icon")).isEqualTo("icono");
	}

	@Test
	void budgetLimit_isKeptExact_andCanBeRemoved() {
		long id = create(ana, "Comida", "EXPENSE");

		Reply patched = api.patch(ana, PATH + "/" + id, "{\"budgetLimit\":9999999999.99}").expect(200);
		assertThat(patched.body()).contains("\"budgetLimit\":9999999999.99");
		assertThat(api.get(ana, PATH + "/" + id).body()).contains("\"budgetLimit\":9999999999.99");

		Reply removed = api.patch(ana, PATH + "/" + id, "{\"budgetLimit\":null}").expect(200);
		assertThat(removed.<Object>read("$.budgetLimit")).isNull();

		api.patch(ana, PATH + "/" + id, "{\"budgetLimit\":10}").expect(200);
		Reply replaced = api.put(ana, PATH + "/" + id, "{\"name\":\"Comida\",\"icon\":\"icono\"}").expect(200);
		assertThat(replaced.<Object>read("$.budgetLimit")).isNull();
	}

	@Test
	void typeCannotChange_andIncomeCategoriesRejectABudget() {
		long id = create(ana, "Salario", "INCOME");

		Reply type = api.patch(ana, PATH + "/" + id, "{\"type\":\"EXPENSE\"}").expect(400);
		assertThat(type.<List<String>>read("$.errors[*].message")).containsExactly("Este campo no se puede modificar.");
		api.patch(ana, PATH + "/" + id, "{\"budgetLimit\":10}").expect(422);
		api.post(ana, PATH, "{\"name\":\"Extras\",\"type\":\"INCOME\",\"icon\":\"i\",\"budgetLimit\":10}").expect(422);

		assertThat(api.get(ana, PATH + "/" + id).expect(200).<String>read("$.type")).isEqualTo("INCOME");
		assertThat(categoryRepository.count()).isEqualTo(1);
	}

	@Test
	void anotherUser_cannotSeeOrChangeTheCategory() {
		long id = create(ana, "Comida", "EXPENSE");

		api.get(luis, PATH + "/" + id).expect(404);
		api.put(luis, PATH + "/" + id, "{\"name\":\"Mia\",\"icon\":\"i\"}").expect(404);
		api.patch(luis, PATH + "/" + id, "{\"name\":\"Mia\"}").expect(404);

		assertThat(names(luis, "")).isEmpty();
		assertThat(names(ana, "")).containsExactly("Comida");
	}

	@Test
	void concurrentCreationOfTheSameName_savesOnlyOne() throws Exception {
		CyclicBarrier barrier = new CyclicBarrier(2);
		List<Future<Integer>> results = new ArrayList<>();
		try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
			for (int i = 0; i < 2; i++) {
				results.add(executor.submit(() -> {
					barrier.await(10, TimeUnit.SECONDS);
					return api.post(ana, PATH, body("Comida", "EXPENSE")).status();
				}));
			}
		}

		assertThat(List.of(results.get(0).get(), results.get(1).get())).containsExactlyInAnyOrder(201, 409);
		assertThat(categoryRepository.count()).isEqualTo(1);
	}

}
