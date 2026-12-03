package com.mibolsillo.backend.shared.service;

import java.lang.reflect.RecordComponent;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.mibolsillo.backend.common.exception.InvalidFieldsException;
import com.mibolsillo.backend.common.exception.InvalidFieldsException.FieldMessage;

import jakarta.validation.Validator;
import tools.jackson.databind.DatabindException;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Aplica un {@code PATCH} con la semántica de JSON Merge Patch sobre una petición plana: un campo
 * ausente no cambia y un {@code null} lo quita (si el campo es obligatorio, la validación lo
 * rechaza).
 */
@Component
public class MergePatcher {

	private final JsonMapper mapper;
	private final Validator validator;

	public MergePatcher(JsonMapper mapper, Validator validator) {
		this.mapper = mapper;
		this.validator = validator;
	}

	/**
	 * Devuelve la petición que resulta de aplicar {@code patch} sobre {@code current}, ya
	 * normalizada y validada con las mismas reglas que un {@code PUT}.
	 *
	 * @param current petición equivalente al estado actual del recurso
	 * @param type    {@code record} de la petición; solo sus componentes se pueden modificar
	 * @throws InvalidFieldsException si el parche toca un campo no modificable o el resultado no
	 *                                es válido
	 */
	public <T> T apply(T current, ObjectNode patch, Class<T> type) {
		Set<String> allowed = Arrays.stream(type.getRecordComponents())
				.map(RecordComponent::getName)
				.collect(Collectors.toSet());
		reject(patch.propertyNames().stream()
				.filter(name -> !allowed.contains(name))
				.map(name -> new FieldMessage(name, "Este campo no se puede modificar."))
				.toList());

		ObjectNode merged = mapper.valueToTree(current);
		patch.properties().forEach(entry -> merged.set(entry.getKey(), entry.getValue()));
		T result;
		try {
			result = mapper.treeToValue(merged, type);
		} catch (DatabindException e) {
			// Sin esta conversión, el manejador genérico respondería 500.
			throw InvalidFieldsException.from(e);
		}
		reject(validator.validate(result).stream()
				.map(violation -> new FieldMessage(violation.getPropertyPath().toString(), violation.getMessage()))
				.toList());
		return result;
	}

	private static void reject(List<FieldMessage> errors) {
		if (!errors.isEmpty()) {
			throw new InvalidFieldsException(errors);
		}
	}

}
