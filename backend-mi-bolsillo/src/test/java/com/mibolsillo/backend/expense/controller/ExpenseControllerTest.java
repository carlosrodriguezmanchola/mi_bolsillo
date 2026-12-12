package com.mibolsillo.backend.expense.controller;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.mibolsillo.backend.common.GlobalExceptionHandler;
import com.mibolsillo.backend.common.exception.BusinessRuleException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.ProblemDetailAuthenticationEntryPoint;
import com.mibolsillo.backend.config.SecurityConfig;
import com.mibolsillo.backend.expense.dto.ExpenseRequest;
import com.mibolsillo.backend.expense.dto.ExpenseResponse;
import com.mibolsillo.backend.expense.service.ExpenseService;
import com.mibolsillo.backend.shared.dto.NamedReference;
import com.mibolsillo.backend.shared.dto.PageResponse;

@WebMvcTest(ExpenseController.class)
@Import({ SecurityConfig.class, JwtConfig.class, ProblemDetailAuthenticationEntryPoint.class,
		GlobalExceptionHandler.class })
@ActiveProfiles("test")
class ExpenseControllerTest {

	private static final String PATH = "/api/v1/expenses";
	private static final String INVALID_DATE =
			"La fecha y hora debe tener el formato AAAA-MM-DDTHH:MM:SS, sin zona horaria.";
	private static final String DIGITS = "El valor admite hasta 10 dígitos enteros y 2 decimales";

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private ExpenseService expenseService;

	private static MockHttpServletRequestBuilder asUser(MockHttpServletRequestBuilder request) {
		return request.with(jwt().jwt(j -> j.subject("1")));
	}

	private static MockHttpServletRequestBuilder create(String body) {
		return asUser(post(PATH)).contentType(MediaType.APPLICATION_JSON).content(body);
	}

	/** Cuerpo válido con un campo cambiado; un valor {@code null} omite el campo. */
	private static String body(String field, String rawValue) {
		Map<String, String> values = new LinkedHashMap<>();
		values.put("categoryId", "3");
		values.put("description", "\"Almuerzo\"");
		values.put("amount", "12.50");
		values.put("paymentMethod", "\"Efectivo\"");
		values.put("transactionDate", "\"2026-12-02T10:30:00\"");
		if (rawValue == null) {
			values.remove(field);
		} else {
			values.put(field, rawValue);
		}
		return values.entrySet().stream()
				.map(entry -> "\"" + entry.getKey() + "\":" + entry.getValue())
				.collect(Collectors.joining(",", "{", "}"));
	}

	private static ExpenseResponse response() {
		return new ExpenseResponse(8L, new NamedReference(3L, "Comida"), null, "Almuerzo", new BigDecimal("12.50"),
				"Efectivo", LocalDateTime.of(2026, 12, 2, 10, 30), null, null);
	}

	@Test
	void create_returnsCreatedWithLocation_andFullDateTime() throws Exception {
		when(expenseService.create(eq(1L), any(ExpenseRequest.class))).thenReturn(response());

		mockMvc.perform(create(body("amount", "12.50")))
				.andExpect(status().isCreated())
				.andExpect(header().string("Location", PATH + "/8"))
				.andExpect(jsonPath("$.transactionDate").value("2026-12-02T10:30:00"))
				.andExpect(jsonPath("$.category.name").value("Comida"))
				.andExpect(jsonPath("$.subcategory").hasJsonPath())
				.andExpect(jsonPath("$.budget").hasJsonPath())
				.andExpect(jsonPath("$.budget").isEmpty());
	}

	static List<Arguments> invalidFields() {
		return List.of(
				Arguments.of("categoryId", null, "La categoría es obligatoria"),
				Arguments.of("categoryId", "1.5", "Valor no válido"),
				Arguments.of("description", null, "La descripción es obligatoria"),
				Arguments.of("description", "\"   \"", "La descripción es obligatoria"),
				Arguments.of("description", "\"" + "d".repeat(151) + "\"",
						"La descripción no puede superar los 150 caracteres"),
				Arguments.of("amount", null, "El valor es obligatorio"),
				Arguments.of("amount", "0", "El valor debe ser mayor que cero"),
				Arguments.of("amount", "-5", "El valor debe ser mayor que cero"),
				Arguments.of("amount", "12.345", DIGITS),
				Arguments.of("amount", "12345678901", DIGITS),
				Arguments.of("amount", "\"abc\"", "Valor no válido"),
				Arguments.of("paymentMethod", null, "El método de pago es obligatorio"),
				Arguments.of("paymentMethod", "\"  \"", "El método de pago es obligatorio"),
				Arguments.of("paymentMethod", "\"" + "m".repeat(51) + "\"",
						"El método de pago no puede superar los 50 caracteres"),
				Arguments.of("transactionDate", null, "La fecha y hora es obligatoria"),
				Arguments.of("transactionDate", "\"2026-12-02T10:30:00Z\"", INVALID_DATE),
				Arguments.of("transactionDate", "[2026,12,2,10,30]", INVALID_DATE),
				Arguments.of("transactionDate", "\"\"", INVALID_DATE),
				Arguments.of("transactionDate", "\"+12026-12-02T10:30:00\"", INVALID_DATE));
	}

	@ParameterizedTest
	@MethodSource("invalidFields")
	void create_returnsBadRequestInSpanish_whenAFieldIsInvalid(String field, String rawValue, String message)
			throws Exception {
		mockMvc.perform(create(body(field, rawValue)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[?(@.field == '" + field + "')].message").value(message));
		verifyNoInteractions(expenseService);
	}

	@Test
	void history_usesTheDefaults_andIgnoresASortParameter() throws Exception {
		when(expenseService.history(1L, null, 0, 20)).thenReturn(new PageResponse<>(List.of(response()), 0, 20, 1, 1));

		mockMvc.perform(asUser(get(PATH)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content[0].id").value(8))
				.andExpect(jsonPath("$.totalElements").value(1))
				.andExpect(jsonPath("$.totalPages").value(1));
		mockMvc.perform(asUser(get(PATH + "?sort=amount,asc")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content[0].id").value(8));
	}

	@Test
	void history_passesTheGivenMonthAndPage() throws Exception {
		when(expenseService.history(1L, "2026-11", 2, 100)).thenReturn(new PageResponse<>(List.of(), 2, 100, 0, 0));

		mockMvc.perform(asUser(get(PATH + "?month=2026-11&page=2&size=100")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.content").isEmpty());
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"size=0 | size | El tamaño de página debe estar entre 1 y 100",
			"size=101 | size | El tamaño de página debe estar entre 1 y 100",
			"page=-1 | page | La página debe estar entre 0 y 21474836",
			"page=21474837 | page | La página debe estar entre 0 y 21474836",
			"page=abc | page | Valor no válido",
			"month=2026-13 | month | El mes debe tener el formato AAAA-MM",
			"month=2026 | month | El mes debe tener el formato AAAA-MM",
			"month=12 | month | El mes debe tener el formato AAAA-MM",
			"month=0000-01 | month | El mes debe tener el formato AAAA-MM" })
	void history_returnsBadRequestInSpanish_whenAParameterIsInvalid(String query, String field, String message)
			throws Exception {
		mockMvc.perform(asUser(get(PATH + "?" + query)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[?(@.field == '" + field + "')].message").value(message));
		verifyNoInteractions(expenseService);
	}

	@Test
	void expenses_requireAToken() throws Exception {
		mockMvc.perform(get(PATH + "/8")).andExpect(status().isUnauthorized());
		mockMvc.perform(post(PATH).contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(expenseService);
	}

	@Test
	void get_returnsNotFound_whenServiceCannotFindTheExpense() throws Exception {
		when(expenseService.get(1L, 9L)).thenThrow(new ResourceNotFoundException("El gasto no existe."));

		mockMvc.perform(asUser(get(PATH + "/9")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("El gasto no existe."));
	}

	@Test
	void create_returnsUnprocessable_whenARuleFails() throws Exception {
		when(expenseService.create(eq(1L), any(ExpenseRequest.class)))
				.thenThrow(new BusinessRuleException("categoryId", "La categoría no es de tipo gasto."));

		mockMvc.perform(create(body("amount", "12.50")))
				.andExpect(status().is(422))
				.andExpect(jsonPath("$.errors[0].field").value("categoryId"));
	}

	@Test
	void delete_returnsNoContent_andPassesTheUserAndTheId() throws Exception {
		mockMvc.perform(asUser(delete(PATH + "/8")))
				.andExpect(status().isNoContent())
				.andExpect(content().string(""));

		verify(expenseService).delete(1L, 8L);
	}

	@Test
	void delete_returnsNotFoundInSpanish_whenTheServiceCannotFindTheExpense() throws Exception {
		doThrow(new ResourceNotFoundException("El gasto no existe.")).when(expenseService).delete(1L, 9L);

		mockMvc.perform(asUser(delete(PATH + "/9")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("El gasto no existe."));
	}

	@Test
	void delete_returnsBadRequest_whenTheIdIsNotANumber() throws Exception {
		mockMvc.perform(asUser(delete(PATH + "/abc"))).andExpect(status().isBadRequest());

		verifyNoInteractions(expenseService);
	}

	@Test
	void delete_requiresAToken() throws Exception {
		mockMvc.perform(delete(PATH + "/8")).andExpect(status().isUnauthorized());

		verifyNoInteractions(expenseService);
	}

}
