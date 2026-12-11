package com.mibolsillo.backend.category.dto;

import java.math.BigDecimal;

import com.mibolsillo.backend.category.model.Category;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * Datos modificables de una categoría: es el cuerpo de {@code PUT} y la base sobre la que se aplica
 * un {@code PATCH}. El tipo no se puede cambiar.
 */
public record CategoryUpdateRequest(
		@NotBlank(message = "El nombre es obligatorio")
		@Size(max = 80, message = "El nombre no puede superar los 80 caracteres")
		String name,

		@NotBlank(message = "El logo es obligatorio")
		@Size(max = 255, message = "El logo no puede superar los 255 caracteres")
		String icon,

		@Positive(message = "El presupuesto debe ser mayor que cero")
		@Digits(integer = 10, fraction = 2, message = "El presupuesto admite hasta 10 dígitos enteros y 2 decimales")
		BigDecimal budgetLimit) {

	public CategoryUpdateRequest {
		name = name == null ? null : name.strip();
		icon = icon == null ? null : icon.strip();
	}

	/** Petición equivalente al estado actual de la categoría. */
	public static CategoryUpdateRequest from(Category category) {
		return new CategoryUpdateRequest(category.getName(), category.getIcon(), category.getBudgetLimit());
	}

}
