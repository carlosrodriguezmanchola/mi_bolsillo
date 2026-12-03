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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

import com.mibolsillo.backend.category.dto.SubcategoryRequest;
import com.mibolsillo.backend.category.dto.SubcategoryResponse;
import com.mibolsillo.backend.category.service.SubcategoryService;
import com.mibolsillo.backend.common.GlobalExceptionHandler;
import com.mibolsillo.backend.common.exception.DuplicateNameException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.ProblemDetailAuthenticationEntryPoint;
import com.mibolsillo.backend.config.SecurityConfig;

import tools.jackson.databind.node.ObjectNode;

@WebMvcTest(SubcategoryController.class)
@Import({ SecurityConfig.class, JwtConfig.class, ProblemDetailAuthenticationEntryPoint.class,
		GlobalExceptionHandler.class })
@ActiveProfiles("test")
class SubcategoryControllerTest {

	private static final String PATH = "/api/v1/categories/3/subcategories";

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private SubcategoryService subcategoryService;

	private static MockHttpServletRequestBuilder asUser(MockHttpServletRequestBuilder request) {
		return request.with(jwt().jwt(j -> j.subject("1")));
	}

	private static MockHttpServletRequestBuilder create(String body) {
		return asUser(post(PATH)).contentType(MediaType.APPLICATION_JSON).content(body);
	}

	private static SubcategoryResponse pan() {
		return new SubcategoryResponse(7L, 3L, "Pan", null);
	}

	@Test
	void create_returnsCreatedWithLocation_andTreatsABlankIconAsNone() throws Exception {
		when(subcategoryService.create(eq(1L), eq(3L), any(SubcategoryRequest.class))).thenReturn(pan());

		mockMvc.perform(create("{\"name\":\" Pan \",\"icon\":\"  \"}"))
				.andExpect(status().isCreated())
				.andExpect(header().string("Location", PATH + "/7"))
				.andExpect(jsonPath("$.categoryId").value(3))
				.andExpect(jsonPath("$.icon").hasJsonPath());

		verify(subcategoryService).create(1L, 3L, new SubcategoryRequest("Pan", null));
	}

	static List<Arguments> invalidBodies() {
		return List.of(
				Arguments.of("{}", "name", "El nombre es obligatorio"),
				Arguments.of("{\"name\":\"   \"}", "name", "El nombre es obligatorio"),
				Arguments.of("{\"name\":\"\\u2003\"}", "name", "El nombre es obligatorio"),
				Arguments.of("{\"name\":\"" + "a".repeat(81) + "\"}", "name",
						"El nombre no puede superar los 80 caracteres"),
				Arguments.of("{\"name\":\"Pan\",\"icon\":\"" + "i".repeat(256) + "\"}", "icon",
						"El logo no puede superar los 255 caracteres"));
	}

	@ParameterizedTest
	@MethodSource("invalidBodies")
	void create_returnsBadRequestInSpanish_whenAFieldIsInvalid(String body, String field, String message)
			throws Exception {
		mockMvc.perform(create(body))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[?(@.field == '" + field + "')].message").value(message));
		verifyNoInteractions(subcategoryService);
	}

	@Test
	void patch_passesAnExplicitNullToTheService() throws Exception {
		when(subcategoryService.patch(eq(1L), eq(3L), eq(7L), any(ObjectNode.class))).thenReturn(pan());

		mockMvc.perform(asUser(patch(PATH + "/7")).contentType("application/merge-patch+json")
				.content("{\"icon\": null}"))
				.andExpect(status().isOk());

		ArgumentCaptor<ObjectNode> body = ArgumentCaptor.forClass(ObjectNode.class);
		verify(subcategoryService).patch(eq(1L), eq(3L), eq(7L), body.capture());
		assertThat(body.getValue().has("icon")).isTrue();
		assertThat(body.getValue().get("icon").isNull()).isTrue();
	}

	@Test
	void subcategories_requireAToken() throws Exception {
		mockMvc.perform(get(PATH)).andExpect(status().isUnauthorized());
		mockMvc.perform(post(PATH).contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(subcategoryService);
	}

	@Test
	void serviceErrors_becomeNotFoundAndConflict() throws Exception {
		when(subcategoryService.get(1L, 3L, 9L))
				.thenThrow(new ResourceNotFoundException("La subcategoría no existe."));
		when(subcategoryService.create(eq(1L), eq(3L), any(SubcategoryRequest.class)))
				.thenThrow(new DuplicateNameException("Ya existe una subcategoría con ese nombre en la categoría."));

		mockMvc.perform(asUser(get(PATH + "/9"))).andExpect(status().isNotFound());
		mockMvc.perform(create("{\"name\":\"Pan\"}")).andExpect(status().isConflict());
	}

}
