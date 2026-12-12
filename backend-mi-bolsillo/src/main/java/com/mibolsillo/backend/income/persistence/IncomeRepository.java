package com.mibolsillo.backend.income.persistence;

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

import com.mibolsillo.backend.income.model.Income;

/** Consultas de ingresos, siempre filtradas por su dueño. */
public interface IncomeRepository extends JpaRepository<Income, Long> {

	@EntityGraph(attributePaths = { "category", "subcategory" })
	Optional<Income> findByIdAndUserId(Long id, Long userId);

	/** Ingresos del usuario con fecha en {@code [from, to)}. */
	@EntityGraph(attributePaths = { "category", "subcategory" })
	Page<Income> findByUserIdAndTransactionDateGreaterThanEqualAndTransactionDateLessThan(Long userId,
			LocalDateTime from, LocalDateTime to, Pageable pageable);

	/** Suma de los ingresos del usuario con fecha en {@code [from, to)}; 0 si no hay. */
	@Query("select coalesce(sum(i.amount), 0) from Income i where i.user.id = :userId "
			+ "and i.transactionDate >= :from and i.transactionDate < :to")
	BigDecimal sumAmountInRange(@Param("userId") Long userId, @Param("from") LocalDateTime from,
			@Param("to") LocalDateTime to);

	/** Suma de todos los ingresos del usuario con fecha anterior a {@code to}; 0 si no hay. */
	@Query("select coalesce(sum(i.amount), 0) from Income i where i.user.id = :userId "
			+ "and i.transactionDate < :to")
	BigDecimal sumAmountBefore(@Param("userId") Long userId, @Param("to") LocalDateTime to);

	/**
	 * Elimina un ingreso del usuario en una sola sentencia y devuelve cuántas filas borró: {@code 1} si
	 * existía y era suyo; {@code 0} si es de otro usuario, no existe o ya se eliminó. No se carga la
	 * entidad antes de borrarla: así dos peticiones simultáneas sobre la misma fila no pueden fallar por
	 * un conflicto de estado, solo una de ellas borra y la otra recibe {@code 0}.
	 */
	@Modifying
	@Query("delete from Income i where i.id = :id and i.user.id = :userId")
	int deleteOwned(@Param("id") Long id, @Param("userId") Long userId);

}
