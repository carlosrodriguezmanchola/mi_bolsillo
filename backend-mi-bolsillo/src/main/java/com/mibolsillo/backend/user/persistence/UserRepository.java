package com.mibolsillo.backend.user.persistence;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mibolsillo.backend.user.model.User;

/** Acceso a la tabla {@code users}. Los emails se buscan ya normalizados (en minúsculas). */
public interface UserRepository extends JpaRepository<User, Long> {

	boolean existsByEmail(String email);

	Optional<User> findByEmail(String email);

}
