package com.mibolsillo.backend.support.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import java.nio.charset.StandardCharsets;

import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.jayway.jsonpath.JsonPath;

/** Peticiones autenticadas contra la aplicación completa, para las pruebas de integración. */
public final class ApiClient {

	/** Respuesta de la API. */
	public record Reply(int status, String body) {

		public <T> T read(String path) {
			return JsonPath.read(body, path);
		}

		/** Lee un identificador numérico. */
		public long id(String path) {
			return JsonPath.<Number>read(body, path).longValue();
		}

		/** Comprueba el estado y devuelve la misma respuesta. */
		public Reply expect(int expected) {
			assertThat(status).as("respuesta: %s", body).isEqualTo(expected);
			return this;
		}

	}

	private final MockMvc mockMvc;

	public ApiClient(WebApplicationContext context) {
		this.mockMvc = MockMvcBuilders.webAppContextSetup(context)
				.apply(SecurityMockMvcConfigurers.springSecurity())
				.build();
	}

	public Reply get(long userId, String path) {
		return send(userId, HttpMethod.GET, path, null, null);
	}

	public Reply post(long userId, String path, String json) {
		return send(userId, HttpMethod.POST, path, json, MediaType.APPLICATION_JSON_VALUE);
	}

	public Reply put(long userId, String path, String json) {
		return send(userId, HttpMethod.PUT, path, json, MediaType.APPLICATION_JSON_VALUE);
	}

	public Reply patch(long userId, String path, String json) {
		return send(userId, HttpMethod.PATCH, path, json, "application/merge-patch+json");
	}

	public Reply delete(long userId, String path) {
		return send(userId, HttpMethod.DELETE, path, null, null);
	}

	/** Petición sin token de acceso, para comprobar que una operación privada se rechaza. */
	public Reply deleteWithoutToken(String path) {
		return send(null, HttpMethod.DELETE, path, null, null);
	}

	private Reply send(Long userId, HttpMethod method, String path, String json, String contentType) {
		var builder = request(method, path);
		if (userId != null) {
			builder = builder.with(jwt().jwt(j -> j.subject(String.valueOf(userId))));
		}
		if (json != null) {
			builder.contentType(contentType).content(json);
		}
		try {
			var response = mockMvc.perform(builder).andReturn().getResponse();
			return new Reply(response.getStatus(), response.getContentAsString(StandardCharsets.UTF_8));
		} catch (Exception e) {
			throw new IllegalStateException("La petición de prueba falló: " + method + " " + path, e);
		}
	}

}
