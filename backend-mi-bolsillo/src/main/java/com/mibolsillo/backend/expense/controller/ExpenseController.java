package com.mibolsillo.backend.expense.controller;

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

import com.mibolsillo.backend.expense.dto.ExpenseRequest;
import com.mibolsillo.backend.expense.dto.ExpenseResponse;
import com.mibolsillo.backend.expense.service.ExpenseService;
import com.mibolsillo.backend.shared.controller.CurrentUser;
import com.mibolsillo.backend.shared.dto.PageResponse;
import com.mibolsillo.backend.shared.service.MonthRange;
import com.mibolsillo.backend.shared.service.PageRequests;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import tools.jackson.databind.node.ObjectNode;

/** Gastos del usuario autenticado (CU-02). */
@RestController
@RequestMapping("/api/v1/expenses")
public class ExpenseController {

	private static final String INVALID_PAGE = "La página debe estar entre 0 y 21474836";
	private static final String INVALID_SIZE = "El tamaño de página debe estar entre 1 y 100";

	private final ExpenseService expenseService;

	public ExpenseController(ExpenseService expenseService) {
		this.expenseService = expenseService;
	}

	@GetMapping
	public PageResponse<ExpenseResponse> history(@AuthenticationPrincipal Jwt jwt,
			@RequestParam(required = false)
			@Pattern(regexp = MonthRange.PATTERN, message = "El mes debe tener el formato AAAA-MM") String month,
			@RequestParam(defaultValue = "0")
			@Min(value = 0, message = INVALID_PAGE)
			@Max(value = PageRequests.MAX_PAGE, message = INVALID_PAGE) int page,
			@RequestParam(defaultValue = "" + PageRequests.DEFAULT_SIZE)
			@Min(value = 1, message = INVALID_SIZE)
			@Max(value = PageRequests.MAX_SIZE, message = INVALID_SIZE) int size) {
		return expenseService.history(CurrentUser.id(jwt), month, page, size);
	}

	@PostMapping
	public ResponseEntity<ExpenseResponse> create(@AuthenticationPrincipal Jwt jwt,
			@Valid @RequestBody ExpenseRequest request) {
		ExpenseResponse created = expenseService.create(CurrentUser.id(jwt), request);
		return ResponseEntity.created(URI.create("/api/v1/expenses/" + created.id())).body(created);
	}

	@GetMapping("/{expenseId}")
	public ExpenseResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long expenseId) {
		return expenseService.get(CurrentUser.id(jwt), expenseId);
	}

	@PutMapping("/{expenseId}")
	public ExpenseResponse replace(@AuthenticationPrincipal Jwt jwt, @PathVariable Long expenseId,
			@Valid @RequestBody ExpenseRequest request) {
		return expenseService.replace(CurrentUser.id(jwt), expenseId, request);
	}

	@PatchMapping(path = "/{expenseId}",
			consumes = { "application/merge-patch+json", MediaType.APPLICATION_JSON_VALUE })
	public ExpenseResponse patch(@AuthenticationPrincipal Jwt jwt, @PathVariable Long expenseId,
			@RequestBody ObjectNode patch) {
		return expenseService.patch(CurrentUser.id(jwt), expenseId, patch);
	}

	@DeleteMapping("/{expenseId}")
	public ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @PathVariable Long expenseId) {
		expenseService.delete(CurrentUser.id(jwt), expenseId);
		return ResponseEntity.noContent().build();
	}

}
