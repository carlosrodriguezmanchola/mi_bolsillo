package com.mibolsillo.backend.expense.persistence;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.mibolsillo.backend.expense.model.Expense;

/** Consultas de gastos, siempre filtradas por su dueño. */
public interface ExpenseRepository extends JpaRepository<Expense, Long> {

	@EntityGraph(attributePaths = { "category", "subcategory" })
	Optional<Expense> findByIdAndUserId(Long id, Long userId);

	/** Gastos del usuario con fecha en {@code [from, to)}. */
	@EntityGraph(attributePaths = { "category", "subcategory" })
	Page<Expense> findByUserIdAndTransactionDateGreaterThanEqualAndTransactionDateLessThan(Long userId,
			LocalDateTime from, LocalDateTime to, Pageable pageable);

	/** Suma de los gastos del usuario en una categoría con fecha en {@code [from, to)}; 0 si no hay. */
	@Query("select coalesce(sum(e.amount), 0) from Expense e where e.user.id = :userId "
			+ "and e.category.id = :categoryId and e.transactionDate >= :from and e.transactionDate < :to")
	BigDecimal sumAmount(@Param("userId") Long userId, @Param("categoryId") Long categoryId,
			@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

	/** Suma de los gastos del usuario con fecha en {@code [from, to)}; 0 si no hay. */
	@Query("select coalesce(sum(e.amount), 0) from Expense e where e.user.id = :userId "
			+ "and e.transactionDate >= :from and e.transactionDate < :to")
	BigDecimal sumAmountInRange(@Param("userId") Long userId, @Param("from") LocalDateTime from,
			@Param("to") LocalDateTime to);

	/** Suma de todos los gastos del usuario con fecha anterior a {@code to}; 0 si no hay. */
	@Query("select coalesce(sum(e.amount), 0) from Expense e where e.user.id = :userId "
			+ "and e.transactionDate < :to")
	BigDecimal sumAmountBefore(@Param("userId") Long userId, @Param("to") LocalDateTime to);

	/**
	 * Elimina un gasto del usuario en una sola sentencia y devuelve cuántas filas borró: {@code 1} si
	 * existía y era suyo; {@code 0} si es de otro usuario, no existe o ya se eliminó. No se carga la
	 * entidad antes de borrarla: así dos peticiones simultáneas sobre la misma fila no pueden fallar por
	 * un conflicto de estado, solo una de ellas borra y la otra recibe {@code 0}.
	 */
	@Modifying
	@Query("delete from Expense e where e.id = :id and e.user.id = :userId")
	int deleteOwned(@Param("id") Long id, @Param("userId") Long userId);

}
