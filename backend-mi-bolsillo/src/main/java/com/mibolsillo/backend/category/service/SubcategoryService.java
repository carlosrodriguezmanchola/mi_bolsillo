package com.mibolsillo.backend.category.service;

import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mibolsillo.backend.category.dto.SubcategoryRequest;
import com.mibolsillo.backend.category.dto.SubcategoryResponse;
import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
import com.mibolsillo.backend.common.exception.DuplicateNameException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.shared.service.MergePatcher;

import tools.jackson.databind.node.ObjectNode;

@Service
public class SubcategoryService {

	private static final String DUPLICATED_NAME = "Ya existe una subcategoría con ese nombre en la categoría.";

	private final SubcategoryRepository subcategoryRepository;
	private final CategoryService categoryService;
	private final MergePatcher mergePatcher;

	public SubcategoryService(SubcategoryRepository subcategoryRepository, CategoryService categoryService,
			MergePatcher mergePatcher) {
		this.subcategoryRepository = subcategoryRepository;
		this.categoryService = categoryService;
		this.mergePatcher = mergePatcher;
	}

	/** Subcategorías de una categoría propia, ordenadas por nombre. */
	@Transactional(readOnly = true)
	public List<SubcategoryResponse> list(Long userId, Long categoryId) {
		categoryService.getOwned(userId, categoryId);
		return subcategoryRepository.findByCategoryIdAndCategoryUserIdOrderByNameKeyAscIdAsc(categoryId, userId)
				.stream()
				.map(SubcategoryResponse::from)
				.toList();
	}

	/** Una subcategoría de una categoría propia. */
	@Transactional(readOnly = true)
	public SubcategoryResponse get(Long userId, Long categoryId, Long subcategoryId) {
		return SubcategoryResponse.from(getOwned(userId, categoryId, subcategoryId));
	}

	/**
	 * Crea una subcategoría en una categoría propia. El nombre no se puede repetir dentro de la
	 * categoría, sin distinguir mayúsculas.
	 */
	@Transactional
	public SubcategoryResponse create(Long userId, Long categoryId, SubcategoryRequest request) {
		Category category = categoryService.getOwned(userId, categoryId);
		if (subcategoryRepository.existsByCategoryIdAndCategoryUserIdAndNameKey(categoryId, userId,
				Category.keyOf(request.name()))) {
			throw new DuplicateNameException(DUPLICATED_NAME);
		}
		return save(new Subcategory(category, request.name(), request.icon()));
	}

	/** Reemplaza nombre y logo (omitir el logo lo quita). La categoría no cambia. */
	@Transactional
	public SubcategoryResponse replace(Long userId, Long categoryId, Long subcategoryId, SubcategoryRequest request) {
		return apply(userId, getOwned(userId, categoryId, subcategoryId), request);
	}

	/** Modifica solo los campos enviados ({@code null} quita el logo). */
	@Transactional
	public SubcategoryResponse patch(Long userId, Long categoryId, Long subcategoryId, ObjectNode patch) {
		Subcategory subcategory = getOwned(userId, categoryId, subcategoryId);
		SubcategoryRequest request = mergePatcher.apply(SubcategoryRequest.from(subcategory), patch,
				SubcategoryRequest.class);
		return apply(userId, subcategory, request);
	}

	private Subcategory getOwned(Long userId, Long categoryId, Long subcategoryId) {
		return subcategoryRepository.findByIdAndCategoryIdAndCategoryUserId(subcategoryId, categoryId, userId)
				.orElseThrow(() -> new ResourceNotFoundException("La subcategoría no existe."));
	}

	private SubcategoryResponse apply(Long userId, Subcategory subcategory, SubcategoryRequest request) {
		// La regla se comprueba antes de tocar la entidad.
		if (subcategoryRepository.existsByCategoryIdAndCategoryUserIdAndNameKeyAndIdNot(
				subcategory.getCategory().getId(), userId, Category.keyOf(request.name()), subcategory.getId())) {
			throw new DuplicateNameException(DUPLICATED_NAME);
		}
		subcategory.update(request.name(), request.icon());
		return save(subcategory);
	}

	private SubcategoryResponse save(Subcategory subcategory) {
		try {
			return SubcategoryResponse.from(subcategoryRepository.saveAndFlush(subcategory));
		} catch (DataIntegrityViolationException e) {
			// Otra petición guardó el mismo nombre entre la comprobación y la escritura.
			throw new DuplicateNameException(DUPLICATED_NAME);
		}
	}

}
