package com.mibolsillo.backend.expense.controller;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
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
import com.mibolsillo.backend.expense.dto.BudgetStatus;
import com.mibolsillo.backend.expense.service.BudgetService;

@WebMvcTest(CategoryBudgetController.class)
@Import({ SecurityConfig.class, JwtConfig.class, ProblemDetailAuthenticationEntryPoint.class,
		GlobalExceptionHandler.class })
@ActiveProfiles("test")
class CategoryBudgetControllerTest {

	private static final String PATH = "/api/v1/categories/3/budget";

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private BudgetService budgetService;

	private static MockHttpServletRequestBuilder asUser(MockHttpServletRequestBuilder request) {
		return request.with(jwt().jwt(j -> j.subject("1")));
	}

	private static BudgetStatus withoutLimit(String month) {
		return new BudgetStatus(3L, month, new BigDecimal("40.00"), null, null, false, null);
	}

	@Test
	void budget_isReturnedWithOrWithoutMonth() throws Exception {
		when(budgetService.getForCategory(1L, 3L, null)).thenReturn(withoutLimit("2026-12"));
		when(budgetService.getForCategory(1L, 3L, "2026-11")).thenReturn(withoutLimit("2026-11"));

		mockMvc.perform(asUser(get(PATH)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.month").value("2026-12"))
				.andExpect(jsonPath("$.limit").hasJsonPath())
				.andExpect(jsonPath("$.usedPercentage").hasJsonPath())
				.andExpect(jsonPath("$.alert").hasJsonPath())
				.andExpect(jsonPath("$.exceeded").value(false));
		mockMvc.perform(asUser(get(PATH + "?month=2026-11")))
				.andExpect(jsonPath("$.month").value("2026-11"));
	}

	@Test
	void budget_rejectsAnInvalidMonth() throws Exception {
		mockMvc.perform(asUser(get(PATH + "?month=2026-13")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("month"))
				.andExpect(jsonPath("$.errors[0].message").value("El mes debe tener el formato AAAA-MM"));
		verifyNoInteractions(budgetService);
	}

	@Test
	void budget_requiresAToken() throws Exception {
		mockMvc.perform(get(PATH)).andExpect(status().isUnauthorized());
		verifyNoInteractions(budgetService);
	}

	@Test
	void budget_returnsNotFoundAndUnprocessable() throws Exception {
		when(budgetService.getForCategory(1L, 3L, null))
				.thenThrow(new ResourceNotFoundException("La categoría no existe."));
		when(budgetService.getForCategory(1L, 4L, null))
				.thenThrow(new BusinessRuleException("categoryId", "Solo las categorías de gasto tienen presupuesto."));

		mockMvc.perform(asUser(get(PATH))).andExpect(status().isNotFound());
		mockMvc.perform(asUser(get("/api/v1/categories/4/budget"))).andExpect(status().is(422));
	}

}
