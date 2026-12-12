package com.mibolsillo.backend.expense.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

import com.mibolsillo.backend.category.model.Category;
import com.mibolsillo.backend.category.model.Subcategory;
import com.mibolsillo.backend.user.model.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Gasto de un usuario ({@code gasto} del MER). */
@Entity
@Table(name = "expenses", indexes = {
		@Index(name = "idx_expenses_user_date", columnList = "user_id, transaction_date, id"),
		@Index(name = "idx_expenses_category_date", columnList = "category_id, transaction_date") })
public class Expense {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id")
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false, updatable = false)
	private User user;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "category_id", nullable = false)
	private Category category;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "subcategory_id")
	private Subcategory subcategory;

	@Column(name = "description", nullable = false, length = 150)
	private String description;

	@Column(name = "amount", nullable = false, precision = 12, scale = 2)
	private BigDecimal amount;

	@Column(name = "transaction_date", nullable = false, secondPrecision = 0)
	private LocalDateTime transactionDate;

	@Column(name = "payment_method", nullable = false, length = 50)
	private String paymentMethod;

	/**
	 * Fecha y hora en que se registró el movimiento. Se fija una sola vez, al crearlo. Es {@code null}
	 * en los movimientos anteriores a este dato: no se rellena, porque sería inventarlo.
	 */
	@Column(name = "created_at", nullable = true, updatable = false, secondPrecision = 0)
	private LocalDateTime createdAt;

	/** Constructor para JPA. */
	protected Expense() {
	}

	public Expense(User user, Category category, Subcategory subcategory, String description, BigDecimal amount,
			String paymentMethod, LocalDateTime transactionDate) {
		this.user = user;
		update(category, subcategory, description, amount, paymentMethod, transactionDate);
	}

	/** Registra el movimiento y deja constancia del momento en que se hizo. */
	public Expense(User user, Category category, Subcategory subcategory, String description, BigDecimal amount,
			String paymentMethod, LocalDateTime transactionDate, LocalDateTime createdAt) {
		this(user, category, subcategory, description, amount, paymentMethod, transactionDate);
		// Se trunca, no se redondea, igual que la fecha del movimiento.
		this.createdAt = createdAt.truncatedTo(ChronoUnit.SECONDS);
	}

	/** Cambia los datos del gasto; el dueño se mantiene. */
	public void update(Category category, Subcategory subcategory, String description, BigDecimal amount,
			String paymentMethod, LocalDateTime transactionDate) {
		this.category = category;
		this.subcategory = subcategory;
		this.description = description;
		// El valor ya viene validado con un máximo de 2 decimales: no se redondea.
		this.amount = amount.setScale(2, RoundingMode.UNNECESSARY);
		this.paymentMethod = paymentMethod;
		// Se trunca, no se redondea: un movimiento no debe cambiar de día ni de mes.
		this.transactionDate = transactionDate.truncatedTo(ChronoUnit.SECONDS);
	}

	public Long getId() {
		return id;
	}

	public User getUser() {
		return user;
	}

	public Category getCategory() {
		return category;
	}

	public Subcategory getSubcategory() {
		return subcategory;
	}

	public String getDescription() {
		return description;
	}

	public BigDecimal getAmount() {
		return amount;
	}

	public LocalDateTime getTransactionDate() {
		return transactionDate;
	}

	public String getPaymentMethod() {
		return paymentMethod;
	}

	public LocalDateTime getCreatedAt() {
		return createdAt;
	}

}
