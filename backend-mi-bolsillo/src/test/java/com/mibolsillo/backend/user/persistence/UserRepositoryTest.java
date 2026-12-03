package com.mibolsillo.backend.user.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import com.mibolsillo.backend.user.model.User;

// Usa el PostgreSQL local (base mi_bolsillo_test); cada prueba revierte su transacción.
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class UserRepositoryTest {

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private JdbcTemplate jdbcTemplate;

	@Test
	void saveAndFind_returnsUser_byEmail() {
		userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));

		assertThat(userRepository.existsByEmail("ana@correo.com")).isTrue();
		assertThat(userRepository.findByEmail("ana@correo.com"))
				.hasValueSatisfying(user -> {
					assertThat(user.getId()).isNotNull();
					assertThat(user.getName()).isEqualTo("Ana");
					assertThat(user.getPasswordHash()).isEqualTo("$2a$hash");
				});
		assertThat(userRepository.existsByEmail("otra@correo.com")).isFalse();
	}

	@Test
	void save_throwsDataIntegrityViolation_whenEmailIsDuplicated() {
		userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));

		assertThatThrownBy(() -> userRepository.saveAndFlush(new User("Otra Ana", "ana@correo.com", "$2a$otro")))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void save_allowsSameName_forDifferentEmails() {
		userRepository.saveAndFlush(new User("Ana", "ana1@correo.com", "$2a$hash"));
		userRepository.saveAndFlush(new User("Ana", "ana2@correo.com", "$2a$hash"));

		assertThat(userRepository.count()).isEqualTo(2);
	}

	@Test
	void schema_usesColumnNamesFromTheConstitution() {
		userRepository.saveAndFlush(new User("Ana", "ana@correo.com", "$2a$hash"));

		// Si las columnas no se llaman id, name, email y password_hash, esta consulta falla.
		String hash = jdbcTemplate.queryForObject(
				"select password_hash from users where email = 'ana@correo.com'", String.class);
		assertThat(hash).isEqualTo("$2a$hash");
	}

}
