package com.mibolsillo.backend.common;

import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import com.mibolsillo.backend.common.exception.BusinessRuleException;
import com.mibolsillo.backend.common.exception.DuplicateNameException;
import com.mibolsillo.backend.common.exception.EmailAlreadyRegisteredException;
import com.mibolsillo.backend.common.exception.InvalidCredentialsException;
import com.mibolsillo.backend.common.exception.InvalidFieldsException;
import com.mibolsillo.backend.common.exception.InvalidTokenException;
import com.mibolsillo.backend.common.exception.ResourceNotFoundException;

import tools.jackson.databind.DatabindException;

/**
 * Convierte las excepciones en respuestas {@link ProblemDetail} (RFC 9457) con el detalle en
 * español, también las propias de Spring MVC (ruta inexistente, método no permitido...). Nunca
 * expone trazas ni mensajes internos.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	@Override
	protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		List<Map<String, String>> errors = ex.getBindingResult().getFieldErrors().stream()
				.map(GlobalExceptionHandler::toError)
				.toList();
		return handleExceptionInternal(ex, invalidFields(errors), headers, HttpStatus.BAD_REQUEST, request);
	}

	/** Parámetros de consulta o de ruta que incumplen sus restricciones. */
	@Override
	protected ResponseEntity<Object> handleHandlerMethodValidationException(HandlerMethodValidationException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		List<Map<String, String>> errors = ex.getParameterValidationResults().stream()
				.flatMap(result -> result.getResolvableErrors().stream()
						.map(error -> error(result.getMethodParameter().getParameterName(),
								error.getDefaultMessage())))
				.toList();
		return handleExceptionInternal(ex, invalidFields(errors), headers, HttpStatus.BAD_REQUEST, request);
	}

	/** Un parámetro o un id de la ruta con un tipo incorrecto. */
	@Override
	protected ResponseEntity<Object> handleTypeMismatch(TypeMismatchException ex, HttpHeaders headers,
			HttpStatusCode status, WebRequest request) {
		String name = ex instanceof MethodArgumentTypeMismatchException mismatch ? mismatch.getName()
				: ex.getPropertyName();
		return handleExceptionInternal(ex, invalidFields(List.of(error(name, null))), headers,
				HttpStatus.BAD_REQUEST, request);
	}

	@Override
	protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		ProblemDetail problem = ex.getCause() instanceof DatabindException cause && !cause.getPath().isEmpty()
				? invalidFields(InvalidFieldsException.from(cause))
				: ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "El cuerpo de la solicitud no es válido.");
		return handleExceptionInternal(ex, problem, headers, HttpStatus.BAD_REQUEST, request);
	}

	@Override
	protected ResponseEntity<Object> handleNoResourceFoundException(NoResourceFoundException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		return fixedDetail(ex, "La ruta solicitada no existe.", headers, status, request);
	}

	@Override
	protected ResponseEntity<Object> handleHttpRequestMethodNotSupported(HttpRequestMethodNotSupportedException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		return fixedDetail(ex, "Método no permitido.", headers, status, request);
	}

	@Override
	protected ResponseEntity<Object> handleHttpMediaTypeNotSupported(HttpMediaTypeNotSupportedException ex,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		return fixedDetail(ex, "Tipo de contenido no soportado.", headers, status, request);
	}

	@ExceptionHandler(InvalidFieldsException.class)
	ProblemDetail handleInvalidFields(InvalidFieldsException ex) {
		return invalidFields(ex);
	}

	@ExceptionHandler(ResourceNotFoundException.class)
	ProblemDetail handleResourceNotFound(ResourceNotFoundException ex) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
	}

	@ExceptionHandler(DuplicateNameException.class)
	ProblemDetail handleDuplicateName(DuplicateNameException ex) {
		return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
	}

	@ExceptionHandler(BusinessRuleException.class)
	ProblemDetail handleBusinessRule(BusinessRuleException ex) {
		ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, ex.getMessage());
		problem.setProperty("errors", List.of(error(ex.getField(), ex.getMessage())));
		return problem;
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

	private ResponseEntity<Object> fixedDetail(Exception ex, String detail, HttpHeaders headers,
			HttpStatusCode status, WebRequest request) {
		ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
		return handleExceptionInternal(ex, problem, headers, status, request);
	}

	private static ProblemDetail invalidFields(InvalidFieldsException ex) {
		return invalidFields(ex.getFields().stream()
				.map(field -> error(field.field(), field.message()))
				.toList());
	}

	private static ProblemDetail invalidFields(List<Map<String, String>> errors) {
		ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
				"Hay campos con errores. Corrígelos e inténtalo de nuevo.");
		problem.setProperty("errors", errors);
		return problem;
	}

	private static Map<String, String> toError(FieldError error) {
		return error(error.getField(), error.getDefaultMessage());
	}

	private static Map<String, String> error(String field, String message) {
		return Map.of("field", Objects.requireNonNullElse(field, ""),
				"message", Objects.requireNonNullElse(message, "Valor no válido"));
	}

}
