package com.mibolsillo.backend.category.dto;

import com.mibolsillo.backend.category.model.Subcategory;

/** Subcategoría tal como la devuelve la API. {@code icon} va como {@code null} si no tiene. */
public record SubcategoryResponse(Long id, Long categoryId, String name, String icon) {

	public static SubcategoryResponse from(Subcategory subcategory) {
		return new SubcategoryResponse(subcategory.getId(), subcategory.getCategory().getId(), subcategory.getName(),
				subcategory.getIcon());
	}

}
