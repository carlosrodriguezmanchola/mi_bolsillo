package com.mibolsillo.backend.category.dto;

import com.mibolsillo.backend.category.model.Subcategory;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Datos de una subcategoría: es el cuerpo de {@code POST} y {@code PUT} y la base sobre la que se
 * aplica un {@code PATCH}. La categoría va en la ruta y no se puede cambiar. Un logo en blanco
 * equivale a no tener logo.
 */
public record SubcategoryRequest(
		@NotBlank(message = "El nombre es obligatorio")
		@Size(max = 80, message = "El nombre no puede superar los 80 caracteres")
		String name,

		@Size(max = 255, message = "El logo no puede superar los 255 caracteres")
		String icon) {

	public SubcategoryRequest {
		name = name == null ? null : name.strip();
		icon = icon == null || icon.isBlank() ? null : icon.strip();
	}

	/** Petición equivalente al estado actual de la subcategoría. */
	public static SubcategoryRequest from(Subcategory subcategory) {
		return new SubcategoryRequest(subcategory.getName(), subcategory.getIcon());
	}

}
