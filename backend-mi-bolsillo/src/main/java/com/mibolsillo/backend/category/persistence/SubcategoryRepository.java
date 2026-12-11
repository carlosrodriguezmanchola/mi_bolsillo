package com.mibolsillo.backend.category.persistence;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mibolsillo.backend.category.model.Subcategory;

/** Consultas de subcategorías, siempre filtradas por el dueño de su categoría. */
public interface SubcategoryRepository extends JpaRepository<Subcategory, Long> {

	Optional<Subcategory> findByIdAndCategoryIdAndCategoryUserId(Long id, Long categoryId, Long userId);

	List<Subcategory> findByCategoryIdAndCategoryUserIdOrderByNameKeyAscIdAsc(Long categoryId, Long userId);

	boolean existsByCategoryIdAndCategoryUserIdAndNameKey(Long categoryId, Long userId, String nameKey);

	boolean existsByCategoryIdAndCategoryUserIdAndNameKeyAndIdNot(Long categoryId, Long userId, String nameKey,
			Long id);

}
