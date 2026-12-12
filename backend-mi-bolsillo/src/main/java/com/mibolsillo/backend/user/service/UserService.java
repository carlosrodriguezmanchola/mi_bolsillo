package com.mibolsillo.backend.user.service;

import java.util.Locale;
import java.util.Optional;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mibolsillo.backend.common.exception.EmailAlreadyRegisteredException;
import com.mibolsillo.backend.common.exception.InvalidTokenException;
import com.mibolsillo.backend.user.model.User;
import com.mibolsillo.backend.user.persistence.UserRepository;

@Service
public class UserService {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;

	public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
	}

	/**
	 * Crea una cuenta. El email se normaliza (sin espacios y en minúsculas) para que
	 * {@code Ana@Correo.com} y {@code ana@correo.com} sean la misma cuenta, y la clave se guarda
	 * solo como hash BCrypt.
	 *
	 * @throws EmailAlreadyRegisteredException si el email ya pertenece a otra cuenta, incluso si
	 *                                         otro registro idéntico ocurre al mismo tiempo
	 */
	@Transactional
	public User register(String name, String email, String rawPassword) {
		String normalizedEmail = normalizeEmail(email);
		if (userRepository.existsByEmail(normalizedEmail)) {
			throw new EmailAlreadyRegisteredException();
		}
		User user = new User(name, normalizedEmail, passwordEncoder.encode(rawPassword));
		try {
			return userRepository.saveAndFlush(user);
		} catch (DataIntegrityViolationException e) {
			// Otro registro con el mismo email ganó la carrera: la restricción única es la garantía real.
			throw new EmailAlreadyRegisteredException();
		}
	}

	/** Busca una cuenta por email, normalizándolo igual que en el registro. */
	@Transactional(readOnly = true)
	public Optional<User> findByEmail(String email) {
		return userRepository.findByEmail(normalizeEmail(email));
	}

	/** Busca una cuenta por su identificador. */
	@Transactional(readOnly = true)
	public Optional<User> findById(Long id) {
		return userRepository.findById(id);
	}

	/**
	 * Cuenta del usuario autenticado, para asociarle los datos que crea. Un token válido cuyo
	 * usuario ya no existe no autoriza nada.
	 *
	 * @throws InvalidTokenException si la cuenta no existe
	 */
	@Transactional(readOnly = true)
	public User getAuthenticatedUser(Long userId) {
		return userRepository.findById(userId).orElseThrow(InvalidTokenException::new);
	}

	private static String normalizeEmail(String email) {
		return email.trim().toLowerCase(Locale.ROOT);
	}

}
