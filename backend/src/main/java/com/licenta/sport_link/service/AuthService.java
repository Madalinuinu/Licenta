package com.licenta.sport_link.service;

import com.licenta.sport_link.domain.Sport;
import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.dto.AuthRequest;
import com.licenta.sport_link.dto.AuthResponse;
import com.licenta.sport_link.dto.ForgotPasswordConfirmRequest;
import com.licenta.sport_link.dto.ForgotPasswordInitRequest;
import com.licenta.sport_link.dto.GoogleLoginRequest;
import com.licenta.sport_link.dto.RegisterInitRequest;
import com.licenta.sport_link.service.GoogleTokenVerifier.VerifiedGoogleUser;
import com.licenta.sport_link.dto.ResendCodeRequest;
import com.licenta.sport_link.dto.SetSportsRequest;
import com.licenta.sport_link.dto.UsernameAvailableResponse;
import com.licenta.sport_link.dto.VerifyEmailRequest;
import com.licenta.sport_link.repository.UserAccountRepository;
import com.licenta.sport_link.security.JwtService;
import com.licenta.sport_link.security.JwtService.TokenDetails;
import com.licenta.sport_link.security.TokenBlacklistService;
import com.licenta.sport_link.util.UsernameValidator;
import io.jsonwebtoken.Claims;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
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
    private final JwtService jwtService;
    private final TokenBlacklistService tokenBlacklistService;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthService(
            UserAccountRepository userAccountRepository,
            EmailVerificationService emailVerificationService,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            TokenBlacklistService tokenBlacklistService,
            GoogleTokenVerifier googleTokenVerifier
    ) {
        this.userAccountRepository = userAccountRepository;
        this.emailVerificationService = emailVerificationService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.tokenBlacklistService = tokenBlacklistService;
        this.googleTokenVerifier = googleTokenVerifier;
    }

    @Transactional
    public AuthResponse registerInit(RegisterInitRequest request) {
        if (!Boolean.TRUE.equals(request.acceptedTerms())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You must accept the terms and conditions");
        }

        String email = normalizeEmail(request.email());
        String username = UsernameValidator.normalize(request.username());
        UsernameValidator.validate(username);

        Optional<UserAccount> existingByEmail = userAccountRepository.findByEmail(email);
        if (existingByEmail.isPresent()) {
            UserAccount existing = existingByEmail.get();
            if (existing.getGoogleId() == null || existing.isOnboardingComplete()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already in use");
            }
            return completePendingGoogleRegistration(existing, username, request.password().trim());
        }

        Optional<UserAccount> existingByUsername = userAccountRepository.findByUsername(username);
        if (existingByUsername.isPresent()) {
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
        TokenDetails token = jwtService.generateToken(saved.getId(), false);
        return AuthResponse.from(saved, token.token(), token.expiresInSeconds());
    }

    @Transactional
    public AuthResponse login(AuthRequest request) {
        UserAccount user = findUserByUsernameOrEmail(request.username())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        if (!passwordEncoder.matches(request.password().trim(), user.getPassword())) {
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

        boolean rememberMe = Boolean.TRUE.equals(request.rememberMe());
        TokenDetails token = jwtService.generateToken(user.getId(), rememberMe);
        return AuthResponse.from(user, token.token(), token.expiresInSeconds());
    }

    @Transactional
    public AuthResponse loginWithGoogle(GoogleLoginRequest request) {
        VerifiedGoogleUser googleUser = googleTokenVerifier.verify(request.idToken().trim());

        Optional<UserAccount> byGoogleId = userAccountRepository.findByGoogleId(googleUser.googleId());
        UserAccount user;

        if (byGoogleId.isPresent()) {
            user = byGoogleId.get();
        } else {
            Optional<UserAccount> byEmail = userAccountRepository.findByEmail(googleUser.email());
            if (byEmail.isPresent()) {
                user = byEmail.get();
                if (user.getGoogleId() != null && !user.getGoogleId().equals(googleUser.googleId())) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "This email is linked to a different Google account"
                    );
                }
                user.setGoogleId(googleUser.googleId());
                user.setEmailVerified(true);
            } else {
                return buildGoogleRegistrationResponse(googleUser);
            }
        }

        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
        }

        userAccountRepository.save(user);

        boolean rememberMe = Boolean.TRUE.equals(request.rememberMe());
        TokenDetails token = jwtService.generateToken(user.getId(), rememberMe);
        return AuthResponse.from(user, token.token(), token.expiresInSeconds());
    }

    @Transactional(readOnly = true)
    public UsernameAvailableResponse checkUsernameAvailable(String username) {
        String normalized = UsernameValidator.normalize(username);
        try {
            UsernameValidator.validate(normalized);
        } catch (ResponseStatusException exception) {
            return new UsernameAvailableResponse(false, exception.getReason());
        }

        if (userAccountRepository.existsByUsername(normalized)) {
            return new UsernameAvailableResponse(false, "Username already in use");
        }

        return new UsernameAvailableResponse(true, "Username is available");
    }

    @Transactional
    public void initiateForgotPassword(ForgotPasswordInitRequest request) {
        String email = normalizeEmail(request.email());
        userAccountRepository.findByEmail(email).ifPresent(emailVerificationService::sendPasswordResetCode);
    }

    @Transactional
    public void confirmForgotPassword(ForgotPasswordConfirmRequest request) {
        String email = normalizeEmail(request.email());
        UserAccount user = userAccountRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid or expired reset request"));

        emailVerificationService.verifyPasswordResetCode(user, request.code());
        user.setPassword(passwordEncoder.encode(request.newPassword().trim()));
        userAccountRepository.save(user);
    }

    public void logout(String bearerToken) {
        if (bearerToken == null || !bearerToken.startsWith("Bearer ")) {
            return;
        }

        String token = bearerToken.substring(7);
        try {
            Claims claims = jwtService.parseClaims(token);
            String jti = claims.getId();
            if (jti != null && claims.getExpiration() != null) {
                tokenBlacklistService.revoke(jti, claims.getExpiration().toInstant());
            }
        } catch (Exception ignored) {
            // Token already invalid or expired.
        }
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

    private AuthResponse completePendingGoogleRegistration(
            UserAccount user,
            String username,
            String rawPassword
    ) {
        Optional<UserAccount> usernameOwner = userAccountRepository.findByUsername(username);
        if (usernameOwner.isPresent() && !usernameOwner.get().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already in use");
        }

        user.setUsername(username);
        user.setName(capitalizeUsername(username));
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setEmailVerified(true);

        UserAccount saved = userAccountRepository.save(user);
        return AuthResponse.from(saved);
    }

    private AuthResponse buildGoogleRegistrationResponse(VerifiedGoogleUser googleUser) {
        String username = generateUsernameFromEmail(googleUser.email());
        String displayName = googleUser.name() != null && !googleUser.name().isBlank()
                ? googleUser.name().trim()
                : capitalizeUsername(username);

        return new AuthResponse(
                null,
                displayName,
                username,
                googleUser.email(),
                true,
                false,
                List.of(),
                null,
                null
        );
    }

    private UserAccount createGoogleUser(VerifiedGoogleUser googleUser) {
        String username = generateUsernameFromEmail(googleUser.email());
        String displayName = googleUser.name() != null && !googleUser.name().isBlank()
                ? googleUser.name().trim()
                : capitalizeUsername(username);

        UserAccount user = new UserAccount();
        user.setGoogleId(googleUser.googleId());
        user.setEmail(googleUser.email());
        user.setUsername(username);
        user.setName(displayName);
        user.setPassword(passwordEncoder.encode(UUID.randomUUID() + "-" + UUID.randomUUID()));
        user.setEmailVerified(true);
        user.setOnboardingComplete(false);
        user.setPreferredSports(new LinkedHashSet<>());
        return userAccountRepository.save(user);
    }

    private String generateUsernameFromEmail(String email) {
        String localPart = email.substring(0, email.indexOf('@'));
        String base = localPart.toLowerCase()
                .replaceAll("[^a-z0-9_.-]", "")
                .replaceAll("^[^a-z]+", "");

        if (base.length() < 3) {
            base = "user" + base;
        }
        if (base.length() > 26) {
            base = base.substring(0, 26);
        }

        String candidate = base;
        int attempt = 0;
        while (attempt < 20) {
            try {
                UsernameValidator.validate(candidate);
            } catch (ResponseStatusException exception) {
                candidate = "user" + secureRandom.nextInt(9000) + 1000;
                attempt++;
                continue;
            }

            if (!userAccountRepository.existsByUsername(candidate)) {
                return candidate;
            }

            candidate = base + secureRandom.nextInt(9000) + 1000;
            attempt++;
        }

        return "user" + System.currentTimeMillis() % 1_000_000_000L;
    }
}
