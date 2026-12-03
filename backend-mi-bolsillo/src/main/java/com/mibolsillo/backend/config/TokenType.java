package com.mibolsillo.backend.config;

/** Tipo de token JWT, guardado en el claim {@value #CLAIM}. */
public enum TokenType {

	ACCESS("access"),
	REFRESH("refresh");

	/** Nombre del claim que distingue el tipo de token. */
	public static final String CLAIM = "token_type";

	private final String claimValue;

	TokenType(String claimValue) {
		this.claimValue = claimValue;
	}

	/** Valor que se guarda en el claim {@value #CLAIM}. */
	public String claimValue() {
		return claimValue;
	}

}
