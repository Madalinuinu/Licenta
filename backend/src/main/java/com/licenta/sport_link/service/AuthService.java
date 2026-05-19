package com.licenta.sport_link.service;

import com.licenta.sport_link.domain.Sport;
import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.dto.AuthRequest;
import com.licenta.sport_link.dto.AuthResponse;
import com.licenta.sport_link.dto.RegisterInitRequest;
import com.licenta.sport_link.dto.ResendCodeRequest;
import com.licenta.sport_link.dto.SetSportsRequest;
import com.licenta.sport_link.dto.VerifyEmailRequest;
import com.licenta.sport_link.repository.UserAccountRepository;
import com.licenta.sport_link.util.UsernameValidator;
import java.util.LinkedHashSet;
import java.util.Optional;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private final UserAccountRepository userAccountRepository;
    private final EmailVerificationService emailVerificationService;
    private final PasswordEncoder passwordEncoder;

    public AuthService(
            UserAccountRepository userAccountRepository,
            EmailVerificationService emailVerificationService,
            PasswordEncoder passwordEncoder
    ) {
        this.userAccountRepository = userAccountRepository;
        this.emailVerificationService = emailVerificationService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public AuthResponse registerInit(RegisterInitRequest request) {
        String email = normalizeEmail(request.email());
        String username = UsernameValidator.normalize(request.username());
        UsernameValidator.validate(username);

        if (userAccountRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already in use");
        }
        if (userAccountRepository.existsByUsername(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already in use");
        }

        UserAccount user = new UserAccount();
        user.setEmail(email);
        user.setUsername(username);
        user.setName(capitalizeUsername(username));
        user.setPassword(passwordEncoder.encode(request.password().trim()));
        user.setEmailVerified(false);
        user.setOnboardingComplete(false);
        user.setPreferredSports(new LinkedHashSet<>());

        UserAccount saved = userAccountRepository.save(user);
        emailVerificationService.sendVerificationCode(saved);
        return AuthResponse.from(saved);
    }

    @Transactional
    public AuthResponse verifyEmail(VerifyEmailRequest request) {
        String email = normalizeEmail(request.email());
        UserAccount user = userAccountRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (user.isEmailVerified()) {
            return AuthResponse.from(user);
        }

        emailVerificationService.verifyEmailCode(user, request.code());
        UserAccount saved = userAccountRepository.save(user);
        return AuthResponse.from(saved);
    }

    @Transactional
    public void resendVerificationCode(ResendCodeRequest request) {
        String email = normalizeEmail(request.email());
        UserAccount user = userAccountRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (user.isEmailVerified()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is already verified");
        }

        emailVerificationService.sendVerificationCode(user);
    }

    @Transactional
    public AuthResponse completeOnboarding(SetSportsRequest request) {
        UserAccount user = userAccountRepository.findById(request.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (!user.isEmailVerified()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Email must be verified before onboarding");
        }

        Set<Sport> sports = new LinkedHashSet<>(request.sports());
        user.setPreferredSports(sports);
        user.setOnboardingComplete(true);

        UserAccount saved = userAccountRepository.save(user);
        return AuthResponse.from(saved);
    }

    @Transactional
    public AuthResponse login(AuthRequest request) {
        UserAccount user = findUserByUsernameOrEmail(request.username())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        if (!passwordEncoder.matches(request.password().trim(), user.getPassword())) {
            // Support legacy plain-text passwords from earlier MVP data.
            if (!user.getPassword().equals(request.password().trim())) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
            }
            user.setPassword(passwordEncoder.encode(request.password().trim()));
            userAccountRepository.save(user);
        }

        if (!user.isEmailVerified()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Email not verified. Check your inbox for the verification code."
            );
        }

        return AuthResponse.from(user);
    }

    private Optional<UserAccount> findUserByUsernameOrEmail(String identifier) {
        String trimmed = identifier.trim();
        if (trimmed.contains("@")) {
            return userAccountRepository.findByEmail(normalizeEmail(trimmed));
        }
        return userAccountRepository.findByUsername(trimmed.toLowerCase());
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private String capitalizeUsername(String username) {
        if (username.isEmpty()) {
            return username;
        }
        return Character.toUpperCase(username.charAt(0)) + username.substring(1);
    }
}
