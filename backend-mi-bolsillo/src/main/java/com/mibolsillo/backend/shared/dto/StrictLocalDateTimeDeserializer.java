package com.mibolsillo.backend.shared.dto;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.regex.Pattern;

import tools.jackson.core.JsonParser;
import tools.jackson.core.JsonToken;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;

/**
 * Lee una fecha y hora local ({@code AAAA-MM-DDTHH:MM[:SS[.fracción]]}). El deserializador por
 * defecto acepta una {@code Z} final y la descarta; aquí se rechaza cualquier zona, los arreglos,
 * el texto vacío y los años que no sean de cuatro dígitos.
 */
public class StrictLocalDateTimeDeserializer extends ValueDeserializer<LocalDateTime> {

	private static final Pattern FORMAT =
			Pattern.compile("^(?!0000)\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}(:\\d{2}(\\.\\d{1,9})?)?$");

	@Override
	public LocalDateTime deserialize(JsonParser parser, DeserializationContext context) {
		if (parser.hasToken(JsonToken.VALUE_STRING)) {
			String text = parser.getString();
			if (FORMAT.matcher(text).matches()) {
				try {
					return LocalDateTime.parse(text, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
				} catch (DateTimeParseException e) {
					// Fecha inexistente (por ejemplo, 30 de febrero): se informa igual que el formato.
				}
			}
		}
		return (LocalDateTime) context.handleUnexpectedToken(context.constructType(LocalDateTime.class), parser);
	}

}
