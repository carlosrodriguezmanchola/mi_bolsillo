package com.mibolsillo.backend.income.controller;

import java.net.URI;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mibolsillo.backend.income.dto.IncomeRequest;
import com.mibolsillo.backend.income.dto.IncomeResponse;
import com.mibolsillo.backend.income.service.IncomeService;
import com.mibolsillo.backend.shared.controller.CurrentUser;
import com.mibolsillo.backend.shared.dto.PageResponse;
import com.mibolsillo.backend.shared.service.MonthRange;
import com.mibolsillo.backend.shared.service.PageRequests;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import tools.jackson.databind.node.ObjectNode;

/** Ingresos del usuario autenticado (CU-01). */
@RestController
@RequestMapping("/api/v1/incomes")
public class IncomeController {

	private static final String INVALID_PAGE = "La página debe estar entre 0 y 21474836";
	private static final String INVALID_SIZE = "El tamaño de página debe estar entre 1 y 100";

	private final IncomeService incomeService;

	public IncomeController(IncomeService incomeService) {
		this.incomeService = incomeService;
	}

	@GetMapping
	public PageResponse<IncomeResponse> history(@AuthenticationPrincipal Jwt jwt,
			@RequestParam(required = false)
			@Pattern(regexp = MonthRange.PATTERN, message = "El mes debe tener el formato AAAA-MM") String month,
			@RequestParam(defaultValue = "0")
			@Min(value = 0, message = INVALID_PAGE)
			@Max(value = PageRequests.MAX_PAGE, message = INVALID_PAGE) int page,
			@RequestParam(defaultValue = "" + PageRequests.DEFAULT_SIZE)
			@Min(value = 1, message = INVALID_SIZE)
			@Max(value = PageRequests.MAX_SIZE, message = INVALID_SIZE) int size) {
		return incomeService.history(CurrentUser.id(jwt), month, page, size);
	}

	@PostMapping
	public ResponseEntity<IncomeResponse> create(@AuthenticationPrincipal Jwt jwt,
			@Valid @RequestBody IncomeRequest request) {
		IncomeResponse created = incomeService.create(CurrentUser.id(jwt), request);
		return ResponseEntity.created(URI.create("/api/v1/incomes/" + created.id())).body(created);
	}

	@GetMapping("/{incomeId}")
	public IncomeResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long incomeId) {
		return incomeService.get(CurrentUser.id(jwt), incomeId);
	}

	@PutMapping("/{incomeId}")
	public IncomeResponse replace(@AuthenticationPrincipal Jwt jwt, @PathVariable Long incomeId,
			@Valid @RequestBody IncomeRequest request) {
		return incomeService.replace(CurrentUser.id(jwt), incomeId, request);
	}

	@PatchMapping(path = "/{incomeId}",
			consumes = { "application/merge-patch+json", MediaType.APPLICATION_JSON_VALUE })
	public IncomeResponse patch(@AuthenticationPrincipal Jwt jwt, @PathVariable Long incomeId,
			@RequestBody ObjectNode patch) {
		return incomeService.patch(CurrentUser.id(jwt), incomeId, patch);
	}

	@DeleteMapping("/{incomeId}")
	public ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @PathVariable Long incomeId) {
		incomeService.delete(CurrentUser.id(jwt), incomeId);
		return ResponseEntity.noContent().build();
	}

}
