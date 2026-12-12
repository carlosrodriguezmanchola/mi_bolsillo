package com.mibolsillo.backend.category.persistence;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.CategoryType;

import jakarta.persistence.LockModeType;

/** Consultas de categorías, siempre filtradas por su dueño. */
public interface CategoryRepository extends JpaRepository<Category, Long> {

	Optional<Category> findByIdAndUserId(Long id, Long userId);

	/** Como {@link #findByIdAndUserId}, bloqueando la fila hasta que termine la transacción. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Category> findForUpdateByIdAndUserId(Long id, Long userId);

	List<Category> findByUserIdOrderByNameKeyAscIdAsc(Long userId);

	List<Category> findByUserIdAndTypeOrderByNameKeyAscIdAsc(Long userId, CategoryType type);

	boolean existsByUserIdAndTypeAndNameKey(Long userId, CategoryType type, String nameKey);

	boolean existsByUserIdAndTypeAndNameKeyAndIdNot(Long userId, CategoryType type, String nameKey, Long id);

}
