package com.mibolsillo.backend.common.validation;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/**
 * El texto no puede ocupar más de {@link #value()} bytes en UTF-8. BCrypt solo usa los primeros
 * 72 bytes de la clave, así que una clave más larga se truncaría en silencio.
 */
@Documented
@Constraint(validatedBy = MaxUtf8BytesValidator.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT })
@Retention(RetentionPolicy.RUNTIME)
public @interface MaxUtf8Bytes {

	/** Cantidad máxima de bytes en UTF-8. */
	int value();

	String message() default "El texto supera el tamaño máximo permitido";

	Class<?>[] groups() default {};

	Class<? extends Payload>[] payload() default {};

}
