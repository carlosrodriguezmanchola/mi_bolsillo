package com.mibolsillo.backend.category.controller;

import java.net.URI;
import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mibolsillo.backend.category.dto.CategoryCreateRequest;
import com.mibolsillo.backend.category.dto.CategoryResponse;
import com.mibolsillo.backend.category.dto.CategoryUpdateRequest;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.service.CategoryService;
import com.mibolsillo.backend.shared.controller.CurrentUser;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import tools.jackson.databind.node.ObjectNode;

/** Categorías del usuario autenticado (CU-03). */
@RestController
@RequestMapping("/api/v1/categories")
public class CategoryController {

	private final CategoryService categoryService;

	public CategoryController(CategoryService categoryService) {
		this.categoryService = categoryService;
	}

	@GetMapping
	public List<CategoryResponse> list(@AuthenticationPrincipal Jwt jwt,
			@RequestParam(required = false)
			@Pattern(regexp = "INCOME|EXPENSE", message = "El tipo debe ser INCOME o EXPENSE") String type) {
		return categoryService.list(CurrentUser.id(jwt), type == null ? null : CategoryType.valueOf(type));
	}

	@PostMapping
	public ResponseEntity<CategoryResponse> create(@AuthenticationPrincipal Jwt jwt,
			@Valid @RequestBody CategoryCreateRequest request) {
		CategoryResponse created = categoryService.create(CurrentUser.id(jwt), request);
		return ResponseEntity.created(URI.create("/api/v1/categories/" + created.id())).body(created);
	}

	@GetMapping("/{categoryId}")
	public CategoryResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long categoryId) {
		return categoryService.get(CurrentUser.id(jwt), categoryId);
	}

	@PutMapping("/{categoryId}")
	public CategoryResponse replace(@AuthenticationPrincipal Jwt jwt, @PathVariable Long categoryId,
			@Valid @RequestBody CategoryUpdateRequest request) {
		return categoryService.replace(CurrentUser.id(jwt), categoryId, request);
	}

	@PatchMapping(path = "/{categoryId}",
			consumes = { "application/merge-patch+json", MediaType.APPLICATION_JSON_VALUE })
	public CategoryResponse patch(@AuthenticationPrincipal Jwt jwt, @PathVariable Long categoryId,
			@RequestBody ObjectNode patch) {
		return categoryService.patch(CurrentUser.id(jwt), categoryId, patch);
	}

}
