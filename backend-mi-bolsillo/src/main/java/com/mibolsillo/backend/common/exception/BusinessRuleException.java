package com.mibolsillo.backend.common.exception;

/** Los datos tienen un formato válido pero incumplen una regla de negocio sobre un campo. */
public class BusinessRuleException extends RuntimeException {

	private final String field;

	public BusinessRuleException(String field, String message) {
		super(message);
		this.field = field;
	}

	public String getField() {
		return field;
	}

}
