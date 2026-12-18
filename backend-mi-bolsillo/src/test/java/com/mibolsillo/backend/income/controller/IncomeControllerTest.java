package com.mibolsillo.backend.income.controller;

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
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.ProblemDetailAuthenticationEntryPoint;
import com.mibolsillo.backend.config.SecurityConfig;
import com.mibolsillo.backend.income.dto.IncomeRequest;
import com.mibolsillo.backend.income.dto.IncomeResponse;
import com.mibolsillo.backend.income.service.IncomeService;
import com.mibolsillo.backend.shared.dto.NamedReference;
import com.mibolsillo.backend.shared.dto.PageResponse;

@WebMvcTest(IncomeController.class)
@Import({ SecurityConfig.class, JwtConfig.class, ProblemDetailAuthenticationEntryPoint.class,
		GlobalExceptionHandler.class })
@ActiveProfiles("test")
class IncomeControllerTest {

	private static final String PATH = "/api/v1/incomes";

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private IncomeService incomeService;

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
		values.put("description", "\"Nómina\"");
		values.put("amount", "1500.00");
		values.put("receiptMethod", "\"Transferencia\"");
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

	@Test
	void create_returnsCreatedWithLocation_whenRequestIsValid() throws Exception {
		when(incomeService.create(eq(1L), any(IncomeRequest.class))).thenReturn(
				new IncomeResponse(8L, new NamedReference(3L, "Salario"), null, "Nómina", new BigDecimal("1500.00"),
						"Transferencia", LocalDateTime.of(2026, 12, 2, 10, 30), null));

		mockMvc.perform(create(body("amount", "1500.00")))
				.andExpect(status().isCreated())
				.andExpect(header().string("Location", PATH + "/8"))
				.andExpect(jsonPath("$.transactionDate").value("2026-12-02T10:30:00"))
				.andExpect(jsonPath("$.receiptMethod").value("Transferencia"))
				.andExpect(jsonPath("$.subcategory").hasJsonPath());
	}

	static List<Arguments> invalidFields() {
		return List.of(
				Arguments.of("categoryId", null, "La categoría es obligatoria"),
				Arguments.of("categoryId", "1.5", "Valor no válido"),
				Arguments.of("description", null, "La descripción es obligatoria"),
				Arguments.of("description", "\"" + "d".repeat(151) + "\"",
						"La descripción no puede superar los 150 caracteres"),
				Arguments.of("amount", null, "El valor es obligatorio"),
				Arguments.of("amount", "0", "El valor debe ser mayor que cero"),
				Arguments.of("amount", "12.345", "El valor admite hasta 10 dígitos enteros y 2 decimales"),
				Arguments.of("receiptMethod", null, "El método de recepción es obligatorio"),
				Arguments.of("receiptMethod", "\"  \"", "El método de recepción es obligatorio"),
				Arguments.of("receiptMethod", "\"" + "m".repeat(51) + "\"",
						"El método de recepción no puede superar los 50 caracteres"),
				Arguments.of("transactionDate", null, "La fecha y hora es obligatoria"),
				Arguments.of("transactionDate", "\"2026-12-02T10:30:00Z\"",
						"La fecha y hora debe tener el formato AAAA-MM-DDTHH:MM:SS, sin zona horaria."));
	}

	@ParameterizedTest
	@MethodSource("invalidFields")
	void create_returnsBadRequestInSpanish_whenAFieldIsInvalid(String field, String rawValue, String message)
			throws Exception {
		mockMvc.perform(create(body(field, rawValue)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[?(@.field == '" + field + "')].message").value(message));
		verifyNoInteractions(incomeService);
	}

	@Test
	void history_usesTheDefaults_andIgnoresASortParameter() throws Exception {
		when(incomeService.history(1L, null, 0, 20)).thenReturn(new PageResponse<>(List.of(), 0, 20, 0, 0));

		mockMvc.perform(asUser(get(PATH)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.size").value(20));
		mockMvc.perform(asUser(get(PATH + "?sort=amount,asc")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.size").value(20));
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
		verifyNoInteractions(incomeService);
	}

	@Test
	void incomes_requireAToken() throws Exception {
		mockMvc.perform(get(PATH + "/8")).andExpect(status().isUnauthorized());
		mockMvc.perform(post(PATH).contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(incomeService);
	}

	@Test
	void delete_returnsNoContent_andPassesTheUserAndTheId() throws Exception {
		mockMvc.perform(asUser(delete(PATH + "/8")))
				.andExpect(status().isNoContent())
				.andExpect(content().string(""));

		verify(incomeService).delete(1L, 8L);
	}

	@Test
	void delete_returnsNotFoundInSpanish_whenTheServiceCannotFindTheIncome() throws Exception {
		doThrow(new ResourceNotFoundException("El ingreso no existe.")).when(incomeService).delete(1L, 9L);

		mockMvc.perform(asUser(delete(PATH + "/9")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("El ingreso no existe."));
	}

	@Test
	void delete_returnsBadRequest_whenTheIdIsNotANumber() throws Exception {
		mockMvc.perform(asUser(delete(PATH + "/abc"))).andExpect(status().isBadRequest());

		verifyNoInteractions(incomeService);
	}

	@Test
	void delete_requiresAToken() throws Exception {
		mockMvc.perform(delete(PATH + "/8")).andExpect(status().isUnauthorized());

		verifyNoInteractions(incomeService);
	}

}
