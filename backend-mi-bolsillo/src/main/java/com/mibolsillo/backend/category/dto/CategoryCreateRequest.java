package com.mibolsillo.backend.category.dto;

import java.math.BigDecimal;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** Solicitud para crear una categoría. Los espacios extremos del nombre y del logo se ignoran. */
public record CategoryCreateRequest(
		@NotBlank(message = "El nombre es obligatorio")
		@Size(max = 80, message = "El nombre no puede superar los 80 caracteres")
		String name,

		// Texto y no enum: así un número no se interpreta como la posición de un valor.
		@NotNull(message = "El tipo es obligatorio")
		@Pattern(regexp = "INCOME|EXPENSE", message = "El tipo debe ser INCOME o EXPENSE")
		String type,

		@NotBlank(message = "El logo es obligatorio")
		@Size(max = 255, message = "El logo no puede superar los 255 caracteres")
		String icon,

		@Positive(message = "El presupuesto debe ser mayor que cero")
		@Digits(integer = 10, fraction = 2, message = "El presupuesto admite hasta 10 dígitos enteros y 2 decimales")
		BigDecimal budgetLimit) {

	public CategoryCreateRequest {
		name = name == null ? null : name.strip();
		icon = icon == null ? null : icon.strip();
	}

}
