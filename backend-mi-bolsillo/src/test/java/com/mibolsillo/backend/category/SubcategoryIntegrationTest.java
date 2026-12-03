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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.context.WebApplicationContext;

import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
import com.mibolsillo.backend.support.persistence.DatabaseCleaner;
import com.mibolsillo.backend.support.web.ApiClient;
import com.mibolsillo.backend.support.web.ApiClient.Reply;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

/** Escenarios de la US5 de punta a punta. Sin transacción de prueba: cada petición confirma. */
@SpringBootTest
@ActiveProfiles("test")
class SubcategoryIntegrationTest {

	private static final String CATEGORIES = "/api/v1/categories";
	private static final String NOT_IN_CATEGORY = "La subcategoría no existe en la categoría elegida.";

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
	private SubcategoryRepository subcategoryRepository;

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

	private long category(long userId, String name, Kind kind) {
		return api.post(userId, CATEGORIES,
				"{\"name\":\"" + name + "\",\"type\":\"" + kind + "\",\"icon\":\"icono\"}").expect(201).id("$.id");
	}

	private static String subcategories(long categoryId) {
		return CATEGORIES + "/" + categoryId + "/subcategories";
	}

	private long subcategory(long categoryId, String name) {
		return api.post(ana, subcategories(categoryId), "{\"name\":\"" + name + "\"}").expect(201).id("$.id");
	}

	private static String movement(Kind kind, long categoryId, Long subcategoryId) {
		String subcategory = subcategoryId == null ? "" : "\"subcategoryId\":" + subcategoryId + ",";
		return "{\"categoryId\":" + categoryId + "," + subcategory + "\"description\":\"Movimiento\",\"amount\":10,\""
				+ kind.methodField + "\":\"Efectivo\",\"transactionDate\":\"2026-12-02T09:00:00\"}";
	}

	@Test
	void createdSubcategories_areListedInTheirCategory_withOrWithoutIcon() {
		long comida = category(ana, "Comida", Kind.EXPENSE);
		long viajes = category(ana, "Viajes", Kind.EXPENSE);

		subcategory(comida, "mercado");
		api.post(ana, subcategories(comida), "{\"name\":\"Almuerzos\",\"icon\":\"plato\"}").expect(201);

		Reply listed = api.get(ana, subcategories(comida)).expect(200);
		assertThat(listed.<List<String>>read("$[*].name")).containsExactly("Almuerzos", "mercado");
		assertThat(listed.<List<String>>read("$[*].icon")).containsExactly("plato", null);
		assertThat(api.get(ana, subcategories(viajes)).expect(200).<List<Object>>read("$")).isEmpty();
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void movement_acceptsOnlyASubcategoryOfItsCategory_andCanDropIt(Kind kind) {
		long comida = category(ana, "Comida", kind);
		long transporte = category(ana, "Transporte", kind);
		long almuerzos = subcategory(comida, "Almuerzos");

		long id = api.post(ana, kind.path, movement(kind, comida, almuerzos)).expect(201).id("$.id");
		Reply wrong = api.post(ana, kind.path, movement(kind, transporte, almuerzos)).expect(422);
		assertThat(wrong.<String>read("$.detail")).isEqualTo(NOT_IN_CATEGORY);

		// Cambiar de categoría sin tocar la subcategoría anterior se rechaza.
		api.put(ana, kind.path + "/" + id, movement(kind, transporte, almuerzos)).expect(422);
		api.patch(ana, kind.path + "/" + id, "{\"categoryId\":" + transporte + "}").expect(422);
		Reply unchanged = api.get(ana, kind.path + "/" + id).expect(200);
		assertThat(unchanged.id("$.category.id")).isEqualTo(comida);
		assertThat(unchanged.id("$.subcategory.id")).isEqualTo(almuerzos);

		Reply dropped = api.patch(ana, kind.path + "/" + id, "{\"subcategoryId\":null}").expect(200);
		assertThat(dropped.<Object>read("$.subcategory")).isNull();
		api.patch(ana, kind.path + "/" + id, "{\"subcategoryId\":" + almuerzos + "}").expect(200);
		Reply replaced = api.put(ana, kind.path + "/" + id, movement(kind, comida, null)).expect(200);
		assertThat(replaced.<Object>read("$.subcategory")).isNull();
		assertThat(replaced.id("$.category.id")).isEqualTo(comida);
	}

	@Test
	void subcategory_canBeModified_butNotMovedOrRenamedAsASibling() {
		long comida = category(ana, "Comida", Kind.EXPENSE);
		subcategory(comida, "Mercado");
		long almuerzos = subcategory(comida, "Almuerzos");
		String path = subcategories(comida) + "/" + almuerzos;

		api.patch(ana, path, "{\"icon\":\"plato\"}").expect(200);
		api.put(ana, path, "{\"name\":\"MERCADO\"}").expect(409);
		api.patch(ana, path, "{\"name\":\"mercado\"}").expect(409);
		Reply moved = api.patch(ana, path, "{\"categoryId\":999}").expect(400);
		assertThat(moved.<List<String>>read("$.errors[*].field")).containsExactly("categoryId");

		Reply found = api.get(ana, path).expect(200);
		assertThat(found.<String>read("$.name")).isEqualTo("Almuerzos");
		assertThat(found.<String>read("$.icon")).isEqualTo("plato");
		assertThat(found.id("$.categoryId")).isEqualTo(comida);

		Reply replaced = api.put(ana, path, "{\"name\":\"Cenas\"}").expect(200);
		assertThat(replaced.<Object>read("$.icon")).isNull();
	}

	@ParameterizedTest
	@EnumSource(Kind.class)
	void anotherUser_cannotSeeChangeOrUseTheSubcategory(Kind kind) {
		long comida = category(ana, "Comida", kind);
		long almuerzos = subcategory(comida, "Almuerzos");
		long propia = category(luis, "Propia", kind);
		String path = subcategories(comida) + "/" + almuerzos;

		api.get(luis, subcategories(comida)).expect(404);
		api.post(luis, subcategories(comida), "{\"name\":\"Intrusa\"}").expect(404);
		api.get(luis, path).expect(404);
		api.put(luis, path, "{\"name\":\"Mia\"}").expect(404);
		api.patch(luis, path, "{\"name\":\"Mia\"}").expect(404);
		// Tampoco colgada de una categoría propia.
		api.get(luis, subcategories(propia) + "/" + almuerzos).expect(404);
		Reply used = api.post(luis, kind.path, movement(kind, propia, almuerzos)).expect(422);
		assertThat(used.<String>read("$.detail")).isEqualTo(NOT_IN_CATEGORY);
		api.post(luis, kind.path, movement(kind, comida, almuerzos)).expect(422);

		assertThat(api.get(ana, subcategories(comida)).expect(200).<List<String>>read("$[*].name"))
				.containsExactly("Almuerzos");
	}

	@Test
	void concurrentCreationOfTheSameName_savesOnlyOne() throws Exception {
		long comida = category(ana, "Comida", Kind.EXPENSE);
		CyclicBarrier barrier = new CyclicBarrier(2);
		List<Future<Integer>> results = new ArrayList<>();
		try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
			for (int i = 0; i < 2; i++) {
				results.add(executor.submit(() -> {
					barrier.await(10, TimeUnit.SECONDS);
					return api.post(ana, subcategories(comida), "{\"name\":\"Pan\"}").status();
				}));
			}
		}

		assertThat(List.of(results.get(0).get(), results.get(1).get())).containsExactlyInAnyOrder(201, 409);
		assertThat(subcategoryRepository.count()).isEqualTo(1);
	}

}
