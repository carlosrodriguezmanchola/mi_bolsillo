package com.mibolsillo.backend.category.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Detalle dentro de una categoría ({@code subcategoria} del MER), de la que hereda el dueño y el
 * tipo; por eso no tiene {@code user_id}. No cambia de categoría.
 */
@Entity
@Table(name = "subcategories", uniqueConstraints = @UniqueConstraint(name = "uk_subcategories_category_name",
		columnNames = { "category_id", "name_key" }))
public class Subcategory {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	@Column(name = "id")
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "category_id", nullable = false, updatable = false)
	private Category category;

	@Column(name = "name", nullable = false, length = 80)
	private String name;

	@Column(name = "name_key", nullable = false, length = 160)
	private String nameKey;

	@Column(name = "icon", length = 255)
	private String icon;

	/** Constructor para JPA. */
	protected Subcategory() {
	}

	public Subcategory(Category category, String name, String icon) {
		this.category = category;
		update(name, icon);
	}

	/** Cambia el nombre y el logo; la categoría padre se mantiene. */
	public void update(String name, String icon) {
		this.name = name;
		this.nameKey = Category.keyOf(name);
		this.icon = icon;
	}

	public Long getId() {
		return id;
	}

	public Category getCategory() {
		return category;
	}

	public String getName() {
		return name;
	}

	public String getIcon() {
		return icon;
	}

}
