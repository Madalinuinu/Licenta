package com.licenta.sport_link.controller;

import com.licenta.sport_link.dto.AuthRequest;
import com.licenta.sport_link.dto.AuthResponse;
import com.licenta.sport_link.dto.ForgotPasswordConfirmRequest;
import com.licenta.sport_link.dto.ForgotPasswordInitRequest;
import com.licenta.sport_link.dto.GoogleLoginRequest;
import com.licenta.sport_link.dto.MessageResponse;
import com.licenta.sport_link.dto.RegisterInitRequest;
import com.licenta.sport_link.dto.ResendCodeRequest;
import com.licenta.sport_link.dto.SetSportsRequest;
import com.licenta.sport_link.dto.UsernameAvailableResponse;
import com.licenta.sport_link.dto.VerifyEmailRequest;
import com.licenta.sport_link.service.AuthRateLimitService;
import com.licenta.sport_link.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthRateLimitService authRateLimitService;

    public AuthController(AuthService authService, AuthRateLimitService authRateLimitService) {
        this.authService = authService;
        this.authRateLimitService = authRateLimitService;
    }

    @PostMapping("/register/init")
    public AuthResponse registerInit(
            @Valid @RequestBody RegisterInitRequest request,
            HttpServletRequest httpRequest
    ) {
        authRateLimitService.checkRegister(httpRequest);
        return authService.registerInit(request);
    }

    @PostMapping("/verify-email")
    public AuthResponse verifyEmail(
            @Valid @RequestBody VerifyEmailRequest request,
            HttpServletRequest httpRequest
    ) {
        authRateLimitService.checkEmailCode(httpRequest);
        return authService.verifyEmail(request);
    }

    @PostMapping("/resend-code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resendCode(@Valid @RequestBody ResendCodeRequest request, HttpServletRequest httpRequest) {
        authRateLimitService.checkEmailCode(httpRequest);
        authService.resendVerificationCode(request);
    }

    @PostMapping("/onboarding/sports")
    public AuthResponse completeOnboarding(@Valid @RequestBody SetSportsRequest request) {
        return authService.completeOnboarding(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody AuthRequest request, HttpServletRequest httpRequest) {
        authRateLimitService.checkLogin(httpRequest);
        return authService.login(request);
    }

    @PostMapping("/google")
    public AuthResponse loginWithGoogle(
            @Valid @RequestBody GoogleLoginRequest request,
            HttpServletRequest httpRequest
    ) {
        authRateLimitService.checkLogin(httpRequest);
        return authService.loginWithGoogle(request);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestHeader(value = "Authorization", required = false) String authorization) {
        authService.logout(authorization);
    }

    @GetMapping("/username-available")
    public UsernameAvailableResponse usernameAvailable(@RequestParam String username) {
        return authService.checkUsernameAvailable(username);
    }

    @PostMapping("/forgot-password/init")
    public MessageResponse forgotPasswordInit(
            @Valid @RequestBody ForgotPasswordInitRequest request,
            HttpServletRequest httpRequest
    ) {
        authRateLimitService.checkEmailCode(httpRequest);
        authService.initiateForgotPassword(request);
        return new MessageResponse(
                "If an account exists for this email, a reset code has been sent."
        );
    }

    @PostMapping("/forgot-password/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void forgotPasswordConfirm(
            @Valid @RequestBody ForgotPasswordConfirmRequest request,
            HttpServletRequest httpRequest
    ) {
        authRateLimitService.checkEmailCode(httpRequest);
        authService.confirmForgotPassword(request);
    }
}
