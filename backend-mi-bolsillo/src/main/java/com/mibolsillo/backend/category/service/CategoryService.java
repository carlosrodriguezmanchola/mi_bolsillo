package com.mibolsillo.backend.category.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mibolsillo.backend.category.dto.CategoryCreateRequest;
import com.mibolsillo.backend.category.dto.CategoryResponse;
import com.mibolsillo.backend.category.dto.CategoryUpdateRequest;
import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;
import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.category.persistence.CategoryRepository;
import com.mibolsillo.backend.category.persistence.SubcategoryRepository;
import com.mibolsillo.backend.common.exception.BusinessRuleException;
import com.mibolsillo.backend.common.exception.DuplicateNameException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;
import com.mibolsillo.backend.shared.service.MergePatcher;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.service.UserService;

import tools.jackson.databind.node.ObjectNode;

@Service
public class CategoryService {

	private static final String CATEGORY_NOT_FOUND = "La categoría no existe.";

	private static final String DUPLICATED_NAME = "Ya existe una categoría con ese nombre y tipo.";

	private final CategoryRepository categoryRepository;
	private final SubcategoryRepository subcategoryRepository;
	private final UserService userService;
	private final MergePatcher mergePatcher;

	public CategoryService(CategoryRepository categoryRepository, SubcategoryRepository subcategoryRepository,
			UserService userService, MergePatcher mergePatcher) {
		this.categoryRepository = categoryRepository;
		this.subcategoryRepository = subcategoryRepository;
		this.userService = userService;
		this.mergePatcher = mergePatcher;
	}

	/**
	 * Categorías del usuario ordenadas por nombre, sin distinguir mayúsculas.
	 *
	 * @param type opcional: sin él se devuelven las de ambos tipos
	 */
	@Transactional(readOnly = true)
	public List<CategoryResponse> list(Long userId, CategoryType type) {
		List<Category> categories = type == null
				? categoryRepository.findByUserIdOrderByNameKeyAscIdAsc(userId)
				: categoryRepository.findByUserIdAndTypeOrderByNameKeyAscIdAsc(userId, type);
		return categories.stream().map(CategoryResponse::from).toList();
	}

	/** Una categoría propia del usuario. */
	@Transactional(readOnly = true)
	public CategoryResponse get(Long userId, Long categoryId) {
		return CategoryResponse.from(getOwned(userId, categoryId));
	}

	/**
	 * Crea una categoría a nombre del usuario. El nombre no se puede repetir, sin distinguir
	 * mayúsculas, entre sus categorías del mismo tipo; solo las de gasto admiten presupuesto.
	 */
	@Transactional
	public CategoryResponse create(Long userId, CategoryCreateRequest request) {
		CategoryType type = CategoryType.valueOf(request.type());
		requireBudgetAllowed(type, request.budgetLimit());
		if (categoryRepository.existsByUserIdAndTypeAndNameKey(userId, type, Category.keyOf(request.name()))) {
			throw new DuplicateNameException(DUPLICATED_NAME);
		}
		User user = userService.getAuthenticatedUser(userId);
		return save(new Category(user, request.name(), type, request.icon(), request.budgetLimit()));
	}

	/**
	 * Reemplaza nombre, logo y presupuesto de una categoría propia (omitir el presupuesto lo quita),
	 * con las mismas reglas que al crearla. El tipo no cambia.
	 */
	@Transactional
	public CategoryResponse replace(Long userId, Long categoryId, CategoryUpdateRequest request) {
		return apply(userId, getOwned(userId, categoryId), request);
	}

	/** Modifica solo los campos enviados de una categoría propia ({@code null} quita el presupuesto). */
	@Transactional
	public CategoryResponse patch(Long userId, Long categoryId, ObjectNode patch) {
		Category category = getOwned(userId, categoryId);
		CategoryUpdateRequest request = mergePatcher.apply(CategoryUpdateRequest.from(category), patch,
				CategoryUpdateRequest.class);
		return apply(userId, category, request);
	}

	private CategoryResponse apply(Long userId, Category category, CategoryUpdateRequest request) {
		// Todas las reglas se comprueban antes de tocar la entidad.
		requireBudgetAllowed(category.getType(), request.budgetLimit());
		if (categoryRepository.existsByUserIdAndTypeAndNameKeyAndIdNot(userId, category.getType(),
				Category.keyOf(request.name()), category.getId())) {
			throw new DuplicateNameException(DUPLICATED_NAME);
		}
		category.update(request.name(), request.icon(), request.budgetLimit());
		return save(category);
	}

	private CategoryResponse save(Category category) {
		try {
			return CategoryResponse.from(categoryRepository.saveAndFlush(category));
		} catch (DataIntegrityViolationException e) {
			// Otra petición guardó el mismo nombre entre la comprobación y la escritura.
			throw new DuplicateNameException(DUPLICATED_NAME);
		}
	}

	private static void requireBudgetAllowed(CategoryType type, BigDecimal budgetLimit) {
		if (budgetLimit != null && type != CategoryType.EXPENSE) {
			throw new BusinessRuleException("budgetLimit", "Solo las categorías de gasto admiten presupuesto.");
		}
	}

	/**
	 * Categoría propia del usuario, para operar sobre ella.
	 *
	 * @throws ResourceNotFoundException si no existe o es de otro usuario (no se distingue)
	 */
	@Transactional(readOnly = true)
	public Category getOwned(Long userId, Long categoryId) {
		return categoryRepository.findByIdAndUserId(categoryId, userId)
				.orElseThrow(() -> new ResourceNotFoundException(CATEGORY_NOT_FOUND));
	}

	/**
	 * Comprueba la categoría y la subcategoría con las que se quiere clasificar un movimiento: ambas
	 * deben ser del usuario, la categoría del tipo del movimiento y la subcategoría de esa categoría.
	 *
	 * @param subcategoryId opcional
	 * @throws BusinessRuleException si alguna regla no se cumple; una categoría o subcategoría ajena
	 *                               se informa igual que una inexistente
	 */
	@Transactional(readOnly = true)
	public Classification resolveForTransaction(Long userId, Long categoryId, Long subcategoryId,
			CategoryType expectedType) {
		return classify(userId, categoryRepository.findByIdAndUserId(categoryId, userId), subcategoryId,
				expectedType);
	}

	/**
	 * Como {@link #resolveForTransaction} para un gasto, bloqueando la categoría hasta el final de la
	 * transacción: dos gastos simultáneos en ella se guardan uno tras otro y el consumo del
	 * presupuesto que se informa incluye el que se confirmó antes.
	 *
	 * @param subcategoryId opcional
	 */
	@Transactional
	public Classification resolveForExpense(Long userId, Long categoryId, Long subcategoryId) {
		return classify(userId, categoryRepository.findForUpdateByIdAndUserId(categoryId, userId), subcategoryId,
				CategoryType.EXPENSE);
	}

	private Classification classify(Long userId, Optional<Category> found, Long subcategoryId,
			CategoryType expectedType) {
		Category category = found.orElseThrow(() -> new BusinessRuleException("categoryId", CATEGORY_NOT_FOUND));
		if (category.getType() != expectedType) {
			String type = expectedType == CategoryType.EXPENSE ? "gasto" : "ingreso";
			throw new BusinessRuleException("categoryId", "La categoría no es de tipo " + type + ".");
		}
		Subcategory subcategory = null;
		if (subcategoryId != null) {
			subcategory = subcategoryRepository
					.findByIdAndCategoryIdAndCategoryUserId(subcategoryId, category.getId(), userId)
					.orElseThrow(() -> new BusinessRuleException("subcategoryId",
							"La subcategoría no existe en la categoría elegida."));
		}
		return new Classification(category, subcategory);
	}

}
