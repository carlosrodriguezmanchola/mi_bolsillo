package com.mibolsillo.backend.common;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import com.mibolsillo.backend.common.exception.EmailAlreadyRegisteredException;
import com.mibolsillo.backend.common.exception.InvalidCredentialsException;
import com.mibolsillo.backend.common.exception.InvalidTokenException;

/**
 * Convierte las excepciones en respuestas {@link ProblemDetail} (RFC 9457) con el detalle en
 * español. Nunca expone trazas ni mensajes internos. Las excepciones propias de Spring MVC
 * (ruta inexistente, método no permitido...) las maneja la clase base.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	@Override
	protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
				"Hay campos con errores. Corrígelos e inténtalo de nuevo.");
		List<Map<String, String>> errors = ex.getBindingResult().getFieldErrors().stream()
				.map(GlobalExceptionHandler::toError)
				.toList();
		problem.setProperty("errors", errors);
		return handleExceptionInternal(ex, problem, headers, HttpStatus.BAD_REQUEST, request);
	}

	@Override
	protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
				"El cuerpo de la solicitud no es válido.");
		return handleExceptionInternal(ex, problem, headers, HttpStatus.BAD_REQUEST, request);
	}

	@ExceptionHandler(EmailAlreadyRegisteredException.class)
	ProblemDetail handleEmailAlreadyRegistered(EmailAlreadyRegisteredException ex) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
	}

	@ExceptionHandler({ InvalidCredentialsException.class, InvalidTokenException.class })
	ProblemDetail handleUnauthorized(RuntimeException ex) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, ex.getMessage());
	}

	@ExceptionHandler(Exception.class)
	ProblemDetail handleUnexpected(Exception ex) {
		// Se registra solo el tipo de la excepción: el mensaje podría contener datos sensibles.
		log.error("Error inesperado: {}", ex.getClass().getName());
		return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
				"Ocurrió un error inesperado. Inténtalo de nuevo más tarde.");
	}

	private static Map<String, String> toError(FieldError error) {
		String message = error.getDefaultMessage() == null ? "Valor no válido" : error.getDefaultMessage();
		return Map.of("field", error.getField(), "message", message);
	}

}
