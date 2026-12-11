package com.mibolsillo.backend.income.persistence;

import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import com.mibolsillo.backend.income.model.Income;

/** Consultas de ingresos, siempre filtradas por su dueño. */
public interface IncomeRepository extends JpaRepository<Income, Long> {

	@EntityGraph(attributePaths = { "category", "subcategory" })
	Optional<Income> findByIdAndUserId(Long id, Long userId);

	/** Ingresos del usuario con fecha en {@code [from, to)}. */
	@EntityGraph(attributePaths = { "category", "subcategory" })
	Page<Income> findByUserIdAndTransactionDateGreaterThanEqualAndTransactionDateLessThan(Long userId,
			LocalDateTime from, LocalDateTime to, Pageable pageable);

}
