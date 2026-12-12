package com.mibolsillo.backend.category.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.mibolsillo.backend.category.dto.CategoryCreateRequest;
import com.mibolsillo.backend.category.dto.CategoryResponse;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.service.CategoryService;
import com.mibolsillo.backend.common.GlobalExceptionHandler;
import com.mibolsillo.backend.common.exception.DuplicateNameException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.ProblemDetailAuthenticationEntryPoint;
import com.mibolsillo.backend.config.SecurityConfig;

import tools.jackson.databind.node.ObjectNode;

@WebMvcTest(CategoryController.class)
@Import({ SecurityConfig.class, JwtConfig.class, ProblemDetailAuthenticationEntryPoint.class,
		GlobalExceptionHandler.class })
@ActiveProfiles("test")
class CategoryControllerTest {

	private static final String PATH = "/api/v1/categories";

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private CategoryService categoryService;

	private static MockHttpServletRequestBuilder asUser(MockHttpServletRequestBuilder request) {
		return request.with(jwt().jwt(j -> j.subject("1")));
	}

	private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
		return asUser(request).contentType(MediaType.APPLICATION_JSON).content(body);
	}

	private static CategoryResponse comida() {
		return new CategoryResponse(5L, "Comida", CategoryType.EXPENSE, "restaurant", null);
	}

	@Test
	void create_returnsCreatedWithLocation_whenRequestIsValid() throws Exception {
		when(categoryService.create(eq(1L), any(CategoryCreateRequest.class))).thenReturn(comida());

		mockMvc.perform(json(post(PATH), "{\"name\":\"Comida\",\"type\":\"EXPENSE\",\"icon\":\"restaurant\"}"))
				.andExpect(status().isCreated())
				.andExpect(header().string("Location", PATH + "/5"))
				.andExpect(jsonPath("$.id").value(5))
				.andExpect(jsonPath("$.type").value("EXPENSE"))
				.andExpect(jsonPath("$.budgetLimit").hasJsonPath())
				.andExpect(jsonPath("$.budgetLimit").isEmpty());
	}

	@Test
	void categories_requireAToken() throws Exception {
		mockMvc.perform(get(PATH)).andExpect(status().isUnauthorized());
		mockMvc.perform(post(PATH).contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(categoryService);
	}

	static List<Arguments> invalidBodies() {
		String valid = "\"type\":\"EXPENSE\",\"icon\":\"i\"";
		String named = "\"name\":\"Comida\",\"type\":\"EXPENSE\",\"icon\":\"i\"";
		return List.of(
				Arguments.of("{\"name\":\"   \"," + valid + "}", "name", "El nombre es obligatorio"),
				Arguments.of("{\"name\":\"\\u2003\"," + valid + "}", "name", "El nombre es obligatorio"),
				Arguments.of("{\"name\":\"" + "a".repeat(81) + "\"," + valid + "}", "name",
						"El nombre no puede superar los 80 caracteres"),
				Arguments.of("{\"name\":\"Comida\",\"type\":\"EXPENSE\"}", "icon", "El logo es obligatorio"),
				Arguments.of("{\"name\":\"Comida\",\"type\":\"EXPENSE\",\"icon\":\"" + "i".repeat(256) + "\"}",
						"icon", "El logo no puede superar los 255 caracteres"),
				Arguments.of("{\"name\":\"Comida\",\"icon\":\"i\"}", "type", "El tipo es obligatorio"),
				Arguments.of("{\"name\":\"Comida\",\"type\":\"FOO\",\"icon\":\"i\"}", "type",
						"El tipo debe ser INCOME o EXPENSE"),
				Arguments.of("{\"name\":\"Comida\",\"type\":1,\"icon\":\"i\"}", "type",
						"El tipo debe ser INCOME o EXPENSE"),
				Arguments.of("{" + named + ",\"budgetLimit\":0}", "budgetLimit",
						"El presupuesto debe ser mayor que cero"),
				Arguments.of("{" + named + ",\"budgetLimit\":12.345}", "budgetLimit",
						"El presupuesto admite hasta 10 dígitos enteros y 2 decimales"),
				Arguments.of("{" + named + ",\"budgetLimit\":12345678901}", "budgetLimit",
						"El presupuesto admite hasta 10 dígitos enteros y 2 decimales"));
	}

	@ParameterizedTest
	@MethodSource("invalidBodies")
	void create_returnsBadRequestInSpanish_whenAFieldIsInvalid(String body, String field, String message)
			throws Exception {
		mockMvc.perform(json(post(PATH), body))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[?(@.field == '" + field + "')].message").value(message));
		verifyNoInteractions(categoryService);
	}

	@Test
	void replace_returnsBadRequest_whenIconIsMissing() throws Exception {
		mockMvc.perform(json(put(PATH + "/5"), "{\"name\":\"Comida\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("icon"));
	}

	@Test
	void list_passesTheTypeFilter_andRejectsUnknownTypes() throws Exception {
		when(categoryService.list(1L, CategoryType.EXPENSE)).thenReturn(List.of(comida()));

		mockMvc.perform(asUser(get(PATH + "?type=EXPENSE")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].name").value("Comida"));
		mockMvc.perform(asUser(get(PATH + "?type=FOO")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("type"))
				.andExpect(jsonPath("$.errors[0].message").value("El tipo debe ser INCOME o EXPENSE"));
	}

	@Test
	void get_returnsNotFound_whenServiceCannotFindTheCategory() throws Exception {
		when(categoryService.get(1L, 9L)).thenThrow(new ResourceNotFoundException("La categoría no existe."));

		mockMvc.perform(asUser(get(PATH + "/9")))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("La categoría no existe."));
	}

	@Test
	void create_returnsConflict_whenNameIsDuplicated() throws Exception {
		when(categoryService.create(eq(1L), any(CategoryCreateRequest.class)))
				.thenThrow(new DuplicateNameException("Ya existe una categoría con ese nombre y tipo."));

		mockMvc.perform(json(post(PATH), "{\"name\":\"Comida\",\"type\":\"EXPENSE\",\"icon\":\"i\"}"))
				.andExpect(status().isConflict());
	}

	@Test
	void patch_handsTheServiceAnExactDecimal_forMergePatchContentType() throws Exception {
		when(categoryService.patch(eq(1L), eq(5L), any(ObjectNode.class))).thenReturn(comida());

		mockMvc.perform(asUser(patch(PATH + "/5"))
				.contentType("application/merge-patch+json")
				.content("{\"budgetLimit\": 9999999999.99}"))
				.andExpect(status().isOk());

		ArgumentCaptor<ObjectNode> body = ArgumentCaptor.forClass(ObjectNode.class);
		verify(categoryService).patch(eq(1L), eq(5L), body.capture());
		assertThat(body.getValue().get("budgetLimit").isBigDecimal()).isTrue();
		assertThat(body.getValue().get("budgetLimit").decimalValue()).isEqualTo(new BigDecimal("9999999999.99"));
	}

}
