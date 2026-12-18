package com.mibolsillo.backend.balance.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mibolsillo.backend.balance.dto.BalanceResponse;
import com.mibolsillo.backend.balance.service.BalanceService;
import com.mibolsillo.backend.shared.controller.CurrentUser;
import com.mibolsillo.backend.shared.service.MonthRange;

import jakarta.validation.constraints.Pattern;

/** Totales y saldos del usuario autenticado. */
@RestController
@RequestMapping("/api/v1/balance")
public class BalanceController {

	private final BalanceService balanceService;

	public BalanceController(BalanceService balanceService) {
		this.balanceService = balanceService;
	}

	@GetMapping
	public BalanceResponse balance(@AuthenticationPrincipal Jwt jwt,
			@RequestParam(required = false)
			@Pattern(regexp = MonthRange.PATTERN, message = "El mes debe tener el formato AAAA-MM") String month) {
		return balanceService.balance(CurrentUser.id(jwt), month);
	}

}
