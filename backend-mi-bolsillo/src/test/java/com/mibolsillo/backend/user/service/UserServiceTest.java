package com.mibolsillo.backend.user.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.mibolsillo.backend.common.exception.EmailAlreadyRegisteredException;
import com.mibolsillo.backend.common.exception.InvalidTokenException;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

	@Mock
	private UserRepository userRepository;

	@Mock
	private PasswordEncoder passwordEncoder;

	private UserService userService() {
		return new UserService(userRepository, passwordEncoder);
	}

	@Test
	void register_savesNormalizedEmailAndPasswordHash_whenEmailIsNew() {
		when(userRepository.existsByEmail("ana@correo.com")).thenReturn(false);
		when(passwordEncoder.encode("unaClaveSegura1")).thenReturn("$2a$hash");
		when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

		User created = userService().register("Ana", "  Ana@Correo.com ", "unaClaveSegura1");

		ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
		verify(userRepository).saveAndFlush(saved.capture());
		assertThat(saved.getValue().getEmail()).isEqualTo("ana@correo.com");
		assertThat(saved.getValue().getName()).isEqualTo("Ana");
		assertThat(saved.getValue().getPasswordHash()).isEqualTo("$2a$hash").isNotEqualTo("unaClaveSegura1");
		assertThat(created.getEmail()).isEqualTo("ana@correo.com");
	}

	@Test
	void register_throwsEmailAlreadyRegistered_whenEmailExists() {
		when(userRepository.existsByEmail("ana@correo.com")).thenReturn(true);

		assertThatThrownBy(() -> userService().register("Ana", "Ana@Correo.com", "unaClaveSegura1"))
				.isInstanceOf(EmailAlreadyRegisteredException.class);

		verify(userRepository, never()).saveAndFlush(any());
	}

	@Test
	void register_throwsEmailAlreadyRegistered_whenUniqueConstraintFailsOnConcurrentRegistration() {
		when(userRepository.existsByEmail("ana@correo.com")).thenReturn(false);
		when(passwordEncoder.encode("unaClaveSegura1")).thenReturn("$2a$hash");
		when(userRepository.saveAndFlush(any(User.class))).thenThrow(new DataIntegrityViolationException("uk_users_email"));

		assertThatThrownBy(() -> userService().register("Ana", "ana@correo.com", "unaClaveSegura1"))
				.isInstanceOf(EmailAlreadyRegisteredException.class);
	}

	@Test
	void findByEmail_normalizesEmailBeforeSearching() {
		User user = new User("Ana", "ana@correo.com", "$2a$hash");
		when(userRepository.findByEmail("ana@correo.com")).thenReturn(Optional.of(user));

		assertThat(userService().findByEmail(" ANA@correo.com ")).contains(user);
	}

	@Test
	void findById_returnsEmpty_whenUserDoesNotExist() {
		when(userRepository.findById(99L)).thenReturn(Optional.empty());

		assertThat(userService().findById(99L)).isEmpty();
	}

	@Test
	void getAuthenticatedUser_returnsUser_whenAccountExists() {
		User user = new User("Ana", "ana@correo.com", "$2a$hash");
		when(userRepository.findById(1L)).thenReturn(Optional.of(user));

		assertThat(userService().getAuthenticatedUser(1L)).isSameAs(user);
	}

	@Test
	void getAuthenticatedUser_throwsInvalidToken_whenAccountDoesNotExist() {
		when(userRepository.findById(99L)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> userService().getAuthenticatedUser(99L))
				.isInstanceOf(InvalidTokenException.class);
	}

}
