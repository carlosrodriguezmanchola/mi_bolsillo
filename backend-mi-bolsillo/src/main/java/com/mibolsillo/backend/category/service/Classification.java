package com.mibolsillo.backend.category.service;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.Subcategory;

/**
 * Clasificación ya comprobada de un movimiento: la categoría y, si se indicó, una subcategoría de
 * esa categoría ({@code null} si no).
 */
public record Classification(Category category, Subcategory subcategory) {
}
