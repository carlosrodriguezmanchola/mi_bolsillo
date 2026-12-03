package com.mibolsillo.backend.auth.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import com.mibolsillo.backend.auth.dto.LoginRequest;
import com.mibolsillo.backend.auth.dto.LoginResponse;
import com.mibolsillo.backend.auth.dto.RefreshRequest;
import com.mibolsillo.backend.auth.dto.RefreshResponse;
import com.mibolsillo.backend.auth.dto.RegisterRequest;
import com.mibolsillo.backend.auth.service.AuthService;
import com.mibolsillo.backend.user.dto.UserResponse;
import jakarta.validation.Valid;

/**
 * Registro, inicio de sesión y renovación de sesión. Los tres endpoints son públicos.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/refresh")
    public RefreshResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return authService.refresh(request);
    }

}
