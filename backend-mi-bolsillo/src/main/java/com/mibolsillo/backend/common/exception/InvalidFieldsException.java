package com.mibolsillo.backend.common.exception;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.DatabindException;
import tools.jackson.databind.exc.MismatchedInputException;

/** Uno o varios campos de la solicitud no son válidos. */
public class InvalidFieldsException extends RuntimeException {

	/** Campo rechazado y el motivo, en español. */
	public record FieldMessage(String field, String message) {
	}

	private static final String INVALID_VALUE = "Valor no válido";
	private static final String INVALID_DATE_TIME =
			"La fecha y hora debe tener el formato AAAA-MM-DDTHH:MM:SS, sin zona horaria.";

	private final List<FieldMessage> fields;

	public InvalidFieldsException(List<FieldMessage> fields) {
		super("Hay campos con errores. Corrígelos e inténtalo de nuevo.");
		this.fields = List.copyOf(fields);
	}

	/** Traduce un error de lectura del JSON al campo que lo causó, sin exponer detalles internos. */
	public static InvalidFieldsException from(DatabindException exception) {
		String field = exception.getPath().stream()
				.map(JacksonException.Reference::getPropertyName)
				.filter(Objects::nonNull)
				.collect(Collectors.joining("."));
		boolean isDateTime = exception instanceof MismatchedInputException mismatch
				&& LocalDateTime.class.equals(mismatch.getTargetType());
		return new InvalidFieldsException(
				List.of(new FieldMessage(field, isDateTime ? INVALID_DATE_TIME : INVALID_VALUE)));
	}

	public List<FieldMessage> getFields() {
		return fields;
	}

}
