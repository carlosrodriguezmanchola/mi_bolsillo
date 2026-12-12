package com.mibolsillo.backend.balance.controller;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.mibolsillo.backend.balance.dto.BalanceResponse;
import com.mibolsillo.backend.balance.service.BalanceService;
import com.mibolsillo.backend.common.GlobalExceptionHandler;
import com.mibolsillo.backend.config.JwtConfig;
import com.mibolsillo.backend.config.ProblemDetailAuthenticationEntryPoint;
import com.mibolsillo.backend.config.SecurityConfig;

@WebMvcTest(BalanceController.class)
@Import({ SecurityConfig.class, JwtConfig.class, ProblemDetailAuthenticationEntryPoint.class,
		GlobalExceptionHandler.class })
@ActiveProfiles("test")
class BalanceControllerTest {

	private static final String PATH = "/api/v1/balance";

	@Autowired
	private MockMvc mockMvc;

	@MockitoBean
	private BalanceService balanceService;

	private static BalanceResponse response() {
		return new BalanceResponse("2026-12", new BigDecimal("3000000.00"), new BigDecimal("1250500.00"),
				new BigDecimal("1749500.00"), new BigDecimal("8200000.50"));
	}

	@Test
	void balance_returnsUnauthorized_withoutToken() throws Exception {
		mockMvc.perform(get(PATH)).andExpect(status().isUnauthorized());

		verifyNoInteractions(balanceService);
	}

	@ParameterizedTest
	@ValueSource(strings = { "2026-13", "abc", "0000-01", "2026-1", "2026-12-01" })
	void balance_returnsBadRequestInSpanish_whenTheMonthIsInvalid(String month) throws Exception {
		mockMvc.perform(get(PATH).param("month", month).with(jwt().jwt(j -> j.subject("1"))))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[?(@.field == 'month')].message").value("El mes debe tener el formato AAAA-MM"));

		verifyNoInteractions(balanceService);
	}

	@Test
	void balance_usesTheUserOfTheToken_andTheCurrentMonthByDefault() throws Exception {
		when(balanceService.balance(eq(1L), eq(null))).thenReturn(response());

		mockMvc.perform(get(PATH).param("userId", "99").with(jwt().jwt(j -> j.subject("1"))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.month").value("2026-12"))
				.andExpect(jsonPath("$.incomeTotal").value(3000000.00))
				.andExpect(jsonPath("$.expenseTotal").value(1250500.00))
				.andExpect(jsonPath("$.monthBalance").value(1749500.00))
				.andExpect(jsonPath("$.accumulatedBalance").value(8200000.50));

		verify(balanceService).balance(1L, null);
	}

	@Test
	void balance_passesTheRequestedMonth() throws Exception {
		when(balanceService.balance(1L, "2026-12")).thenReturn(response());

		mockMvc.perform(get(PATH).param("month", "2026-12").with(jwt().jwt(j -> j.subject("1"))))
				.andExpect(status().isOk());

		verify(balanceService).balance(1L, "2026-12");
	}

}
