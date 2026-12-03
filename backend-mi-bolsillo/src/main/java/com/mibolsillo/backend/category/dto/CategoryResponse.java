package com.mibolsillo.backend.category.dto;

import java.math.BigDecimal;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;

/** Categoría tal como la devuelve la API. {@code budgetLimit} va como {@code null} si no hay límite. */
public record CategoryResponse(Long id, String name, CategoryType type, String icon, BigDecimal budgetLimit) {

	public static CategoryResponse from(Category category) {
		return new CategoryResponse(category.getId(), category.getName(), category.getType(), category.getIcon(),
				category.getBudgetLimit());
	}

}
