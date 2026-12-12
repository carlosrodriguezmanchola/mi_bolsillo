package com.mibolsillo.backend.common;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mibolsillo.backend.common.exception.BusinessRuleException;
import com.mibolsillo.backend.common.exception.DuplicateNameException;
import com.mibolsillo.backend.common.exception.InvalidFieldsException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.ProblemDetailAuthenticationEntryPoint;
import com.mibolsillo.backend.config.SecurityConfig;

import jakarta.validation.constraints.Min;
import tools.jackson.databind.node.ObjectNode;

@WebMvcTest(GlobalExceptionHandlerTest.ProbeController.class)
@Import({ GlobalExceptionHandlerTest.ProbeController.class, SecurityConfig.class, JwtConfig.class,
		ProblemDetailAuthenticationEntryPoint.class, GlobalExceptionHandler.class })
@ActiveProfiles("test")
class GlobalExceptionHandlerTest {

	/** Controlador que solo existe para provocar cada error. */
	@RestController
	@RequestMapping("/probe")
	static class ProbeController {

		record Body(Long count, BigDecimal amount) {
		}

		@GetMapping("/not-found")
		void notFound() {
			throw new ResourceNotFoundException("La categoría no existe.");
		}

		@GetMapping("/duplicate")
		void duplicate() {
			throw new DuplicateNameException("Ya existe una categoría con ese nombre y tipo.");
		}

		@GetMapping("/rule")
		void rule() {
			throw new BusinessRuleException("categoryId", "La categoría no existe.");
		}

		@GetMapping("/invalid")
		void invalid() {
			throw new InvalidFieldsException(
					List.of(new InvalidFieldsException.FieldMessage("name", "El nombre es obligatorio")));
		}

		@GetMapping("/items/{id}")
		Long item(@PathVariable Long id) {
			return id;
		}

		@GetMapping("/range")
		int range(@RequestParam @Min(value = 1, message = "El tamaño debe ser al menos 1") int size) {
			return size;
		}

		@PostMapping("/body")
		Body body(@RequestBody Body body) {
			return body;
		}

		@PostMapping("/tree")
		String tree(@RequestBody ObjectNode node) {
			return node.get("amount").isBigDecimal() + " " + node.get("amount").decimalValue().toPlainString();
		}

	}

	@Autowired
	private MockMvc mockMvc;

	@Test
	void resourceNotFound_returns404() throws Exception {
		mockMvc.perform(get("/probe/not-found").with(jwt()))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("La categoría no existe."));
	}

	@Test
	void duplicateName_returns409() throws Exception {
		mockMvc.perform(get("/probe/duplicate").with(jwt()))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail").value("Ya existe una categoría con ese nombre y tipo."));
	}

	@Test
	void businessRule_returns422WithFieldError() throws Exception {
		mockMvc.perform(get("/probe/rule").with(jwt()))
				.andExpect(status().is(422))
				.andExpect(jsonPath("$.errors[0].field").value("categoryId"))
				.andExpect(jsonPath("$.errors[0].message").value("La categoría no existe."));
	}

	@Test
	void invalidFields_returns400WithErrors() throws Exception {
		mockMvc.perform(get("/probe/invalid").with(jwt()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("name"))
				.andExpect(jsonPath("$.errors[0].message").value("El nombre es obligatorio"));
	}

	@Test
	void nonNumericPathId_returns400InSpanish() throws Exception {
		mockMvc.perform(get("/probe/items/abc").with(jwt()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("id"))
				.andExpect(jsonPath("$.errors[0].message").value("Valor no válido"));
	}

	@Test
	void invalidParameter_returns400WithParameterName() throws Exception {
		mockMvc.perform(get("/probe/range?size=0").with(jwt()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail").value("Hay campos con errores. Corrígelos e inténtalo de nuevo."))
				.andExpect(jsonPath("$.errors[0].field").value("size"))
				.andExpect(jsonPath("$.errors[0].message").value("El tamaño debe ser al menos 1"));
	}

	@Test
	void unreadableField_returns400NamingTheField() throws Exception {
		mockMvc.perform(post("/probe/body").with(jwt()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"amount\": \"abc\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("amount"))
				.andExpect(jsonPath("$.errors[0].message").value("Valor no válido"));
	}

	@Test
	void decimalInIntegerField_isRejectedInsteadOfTruncated() throws Exception {
		mockMvc.perform(post("/probe/body").with(jwt()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"count\": 1.5}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("count"));
	}

	@Test
	void decimalInTree_keepsExactBigDecimal() throws Exception {
		mockMvc.perform(post("/probe/tree").with(jwt()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"amount\": 9999999999.99}"))
				.andExpect(status().isOk())
				.andExpect(content().string("true 9999999999.99"));
	}

	@Test
	void malformedJson_returns400WithoutErrors() throws Exception {
		mockMvc.perform(post("/probe/body").with(jwt()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"amount\": "))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.detail").value("El cuerpo de la solicitud no es válido."))
				.andExpect(jsonPath("$.errors").doesNotExist());
	}

	@Test
	void unknownRoute_returns404InSpanish() throws Exception {
		mockMvc.perform(get("/probe/nada").with(jwt()))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.detail").value("La ruta solicitada no existe."));
	}

	@Test
	void unsupportedMethod_returns405InSpanish() throws Exception {
		mockMvc.perform(post("/probe/not-found").with(jwt()))
				.andExpect(status().isMethodNotAllowed())
				.andExpect(jsonPath("$.detail").value("Método no permitido."));
	}

	@Test
	void unsupportedContentType_returns415InSpanish() throws Exception {
		mockMvc.perform(post("/probe/body").with(jwt()).contentType(MediaType.TEXT_PLAIN).content("hola"))
				.andExpect(status().isUnsupportedMediaType())
				.andExpect(jsonPath("$.detail").value("Tipo de contenido no soportado."));
	}

}
