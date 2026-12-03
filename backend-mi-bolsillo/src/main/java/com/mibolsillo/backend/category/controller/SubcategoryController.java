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
import org.springframework.web.bind.annotation.RestController;

import com.mibolsillo.backend.category.dto.SubcategoryRequest;
import com.mibolsillo.backend.category.dto.SubcategoryResponse;
import com.mibolsillo.backend.category.service.SubcategoryService;
import com.mibolsillo.backend.shared.controller.CurrentUser;

import jakarta.validation.Valid;
import tools.jackson.databind.node.ObjectNode;

/** Subcategorías de una categoría del usuario autenticado. */
@RestController
@RequestMapping("/api/v1/categories/{categoryId}/subcategories")
public class SubcategoryController {

	private final SubcategoryService subcategoryService;

	public SubcategoryController(SubcategoryService subcategoryService) {
		this.subcategoryService = subcategoryService;
	}

	@GetMapping
	public List<SubcategoryResponse> list(@AuthenticationPrincipal Jwt jwt, @PathVariable Long categoryId) {
		return subcategoryService.list(CurrentUser.id(jwt), categoryId);
	}

	@PostMapping
	public ResponseEntity<SubcategoryResponse> create(@AuthenticationPrincipal Jwt jwt,
			@PathVariable Long categoryId, @Valid @RequestBody SubcategoryRequest request) {
		SubcategoryResponse created = subcategoryService.create(CurrentUser.id(jwt), categoryId, request);
		URI location = URI.create("/api/v1/categories/" + categoryId + "/subcategories/" + created.id());
		return ResponseEntity.created(location).body(created);
	}

	@GetMapping("/{subcategoryId}")
	public SubcategoryResponse get(@AuthenticationPrincipal Jwt jwt, @PathVariable Long categoryId,
			@PathVariable Long subcategoryId) {
		return subcategoryService.get(CurrentUser.id(jwt), categoryId, subcategoryId);
	}

	@PutMapping("/{subcategoryId}")
	public SubcategoryResponse replace(@AuthenticationPrincipal Jwt jwt, @PathVariable Long categoryId,
			@PathVariable Long subcategoryId, @Valid @RequestBody SubcategoryRequest request) {
		return subcategoryService.replace(CurrentUser.id(jwt), categoryId, subcategoryId, request);
	}

	@PatchMapping(path = "/{subcategoryId}",
			consumes = { "application/merge-patch+json", MediaType.APPLICATION_JSON_VALUE })
	public SubcategoryResponse patch(@AuthenticationPrincipal Jwt jwt, @PathVariable Long categoryId,
			@PathVariable Long subcategoryId, @RequestBody ObjectNode patch) {
		return subcategoryService.patch(CurrentUser.id(jwt), categoryId, subcategoryId, patch);
	}

}
