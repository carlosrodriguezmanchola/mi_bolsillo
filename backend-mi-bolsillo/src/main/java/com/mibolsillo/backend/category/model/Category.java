package com.mibolsillo.backend.category.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Locale;

import com.mibolsillo.backend.user.model.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Categoría propia de un usuario ({@code categoria} del MER). El tipo y el dueño no cambian.
 * {@code name_key} es una columna técnica que impide nombres repetidos sin distinguir mayúsculas.
 */
@Entity
@Table(name = "categories", uniqueConstraints = @UniqueConstraint(name = "uk_categories_user_type_name",
		columnNames = { "user_id", "type", "name_key" }))
public class Category {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id")
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "user_id", nullable = false, updatable = false)
	private User user;

	@Column(name = "name", nullable = false, length = 80)
	private String name;

	@Column(name = "name_key", nullable = false, length = 160)
	private String nameKey;

	@Enumerated(EnumType.STRING)
	@Column(name = "type", nullable = false, updatable = false, length = 20)
	private CategoryType type;

	@Column(name = "icon", nullable = false, length = 255)
	private String icon;

	@Column(name = "budget_limit", precision = 12, scale = 2)
	private BigDecimal budgetLimit;

	/** Constructor para JPA. */
	protected Category() {
	}

	public Category(User user, String name, CategoryType type, String icon, BigDecimal budgetLimit) {
		this.user = user;
		this.type = type;
		update(name, icon, budgetLimit);
	}

	/** Cambia los datos modificables; el tipo y el dueño se mantienen. */
	public void update(String name, String icon, BigDecimal budgetLimit) {
		this.name = name;
		this.nameKey = keyOf(name);
		this.icon = icon;
		// El valor ya viene validado con un máximo de 2 decimales: no se redondea.
		this.budgetLimit = budgetLimit == null ? null : budgetLimit.setScale(2, RoundingMode.UNNECESSARY);
	}

	/** Forma de comparar nombres (ya sin espacios extremos): sin distinguir mayúsculas. */
	public static String keyOf(String name) {
		return name.toLowerCase(Locale.ROOT);
	}

	public Long getId() {
		return id;
	}

	public User getUser() {
		return user;
	}

	public String getName() {
		return name;
	}

	public CategoryType getType() {
		return type;
	}

	public String getIcon() {
		return icon;
	}

	public BigDecimal getBudgetLimit() {
		return budgetLimit;
	}

}
