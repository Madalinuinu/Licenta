package com.licenta.sport_link.controller;

import com.licenta.sport_link.dto.AuthRequest;
import com.licenta.sport_link.dto.AuthResponse;
import com.licenta.sport_link.dto.RegisterInitRequest;
import com.licenta.sport_link.dto.ResendCodeRequest;
import com.licenta.sport_link.dto.SetSportsRequest;
import com.licenta.sport_link.dto.VerifyEmailRequest;
import com.licenta.sport_link.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register/init")
    public AuthResponse registerInit(@Valid @RequestBody RegisterInitRequest request) {
        return authService.registerInit(request);
    }

    @PostMapping("/verify-email")
    public AuthResponse verifyEmail(@Valid @RequestBody VerifyEmailRequest request) {
        return authService.verifyEmail(request);
    }

    @PostMapping("/resend-code")
    public void resendCode(@Valid @RequestBody ResendCodeRequest request) {
        authService.resendVerificationCode(request);
    }

    @PostMapping("/onboarding/sports")
    public AuthResponse completeOnboarding(@Valid @RequestBody SetSportsRequest request) {
        return authService.completeOnboarding(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody AuthRequest request) {
        return authService.login(request);
    }
}
