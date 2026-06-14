package com.licenta.sport_link.service;

import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.dto.AuthResponse;
import com.licenta.sport_link.dto.ChangeEmailConfirmRequest;
import com.licenta.sport_link.dto.ChangeEmailInitRequest;
import com.licenta.sport_link.dto.ConfirmPasswordChangeRequest;
import com.licenta.sport_link.dto.DeleteAccountRequest;
import com.licenta.sport_link.dto.UpdateProfilePictureRequest;
import com.licenta.sport_link.dto.UpdateProfilePictureResponse;
import com.licenta.sport_link.dto.UpdateUsernameRequest;
import com.licenta.sport_link.dto.UserProfileResponse;
import com.licenta.sport_link.dto.UserPublicSummaryResponse;
import com.licenta.sport_link.repository.EmailVerificationCodeRepository;
import com.licenta.sport_link.repository.UserAccountRepository;
import com.licenta.sport_link.repository.UserPublicSummaryView;
import com.licenta.sport_link.util.UsernameValidator;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserProfileService {

    private static final int MAX_PROFILE_PICTURE_LENGTH = 400_000;
    private static final int MAX_PUBLIC_PROFILE_PICTURE_LENGTH = 120_000;

    private final UserAccountRepository userAccountRepository;
    private final LobbyService lobbyService;
    private final EmailVerificationCodeRepository verificationCodeRepository;
    private final EmailVerificationService emailVerificationService;
    private final PasswordEncoder passwordEncoder;

    public UserProfileService(
            UserAccountRepository userAccountRepository,
            LobbyService lobbyService,
            EmailVerificationCodeRepository verificationCodeRepository,
            EmailVerificationService emailVerificationService,
            PasswordEncoder passwordEncoder
    ) {
        this.userAccountRepository = userAccountRepository;
        this.lobbyService = lobbyService;
        this.verificationCodeRepository = verificationCodeRepository;
        this.emailVerificationService = emailVerificationService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        return UserProfileResponse.from(getUserOrThrow(userId));
    }

    @Transactional(readOnly = true)
    public UserPublicSummaryResponse getPublicSummary(Long userId) {
        return userAccountRepository.findPublicSummaryById(userId)
                .map(this::toPublicSummary)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private UserPublicSummaryResponse toPublicSummary(UserPublicSummaryView summary) {
        return new UserPublicSummaryResponse(
                summary.getId(),
                summary.getUsername(),
                summary.getName(),
                sanitizePublicProfilePicture(summary.getProfilePictureUrl())
        );
    }

    private String sanitizePublicProfilePicture(String profilePictureUrl) {
        if (profilePictureUrl == null || profilePictureUrl.isBlank()) {
            return null;
        }
        if (profilePictureUrl.length() > MAX_PUBLIC_PROFILE_PICTURE_LENGTH) {
            return null;
        }
        return profilePictureUrl;
    }

    @Transactional
    public UpdateProfilePictureResponse updateProfilePicture(UpdateProfilePictureRequest request) {
        UserAccount user = getUserOrThrow(request.userId());
        String profilePictureUrl = request.profilePictureUrl();
        if (profilePictureUrl == null || profilePictureUrl.isBlank()) {
            profilePictureUrl = null;
        } else {
            validateProfilePicture(profilePictureUrl);
        }

        user.setProfilePictureUrl(profilePictureUrl);
        UserAccount saved = userAccountRepository.save(user);
        return new UpdateProfilePictureResponse(saved.getId(), saved.getProfilePictureUrl());
    }

    @Transactional
    public AuthResponse updateUsername(UpdateUsernameRequest request) {
        UserAccount user = getUserOrThrow(request.userId());
        String newUsername = UsernameValidator.normalize(request.username());
        UsernameValidator.validate(newUsername);

        if (user.getUsername().equals(newUsername)) {
            return AuthResponse.from(user);
        }

        if (userAccountRepository.existsByUsername(newUsername)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already in use");
        }

        user.setUsername(newUsername);
        user.setName(capitalizeUsername(newUsername));
        UserAccount saved = userAccountRepository.save(user);
        return AuthResponse.from(saved);
    }

    @Transactional
    public void initiatePasswordChange(Long userId) {
        UserAccount user = getUserOrThrow(userId);
        if (user.getEmail() == null || user.getEmail().isBlank() || user.getEmail().endsWith("@legacy.sportlink.local")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account has no valid email for password change");
        }
        emailVerificationService.sendPasswordChangeCode(user);
    }

    @Transactional
    public void confirmPasswordChange(ConfirmPasswordChangeRequest request) {
        UserAccount user = getUserOrThrow(request.userId());
        emailVerificationService.verifyPasswordChangeCode(user, request.code());
        user.setPassword(passwordEncoder.encode(request.newPassword().trim()));
        userAccountRepository.save(user);
    }

    @Transactional
    public void initiateEmailChange(Long userId, ChangeEmailInitRequest request) {
        UserAccount user = getUserOrThrow(userId);
        String newEmail = normalizeEmail(request.newEmail());

        if (newEmail.equals(user.getEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New email must be different from current email");
        }

        if (userAccountRepository.existsByEmail(newEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already in use");
        }

        emailVerificationService.sendEmailChangeCode(user, newEmail);
    }

    @Transactional
    public AuthResponse confirmEmailChange(Long userId, ChangeEmailConfirmRequest request) {
        UserAccount user = getUserOrThrow(userId);
        String newEmail = normalizeEmail(request.newEmail());
        emailVerificationService.verifyEmailChangeCode(user, request.code(), newEmail);
        user.setEmail(newEmail);
        user.setEmailVerified(true);
        UserAccount saved = userAccountRepository.save(user);
        return AuthResponse.from(saved);
    }

    @Transactional
    public void deleteAccount(DeleteAccountRequest request) {
        UserAccount user = getUserOrThrow(request.userId());
        String confirmUsername = UsernameValidator.normalize(request.confirmUsername());

        if (!user.getUsername().equals(confirmUsername)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Username confirmation does not match. Type your exact username to delete the account."
            );
        }

        if (!passwordEncoder.matches(request.confirmPassword().trim(), user.getPassword())) {
            if (!user.getPassword().equals(request.confirmPassword().trim())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password confirmation is incorrect");
            }
        }

        lobbyService.removeUserFromAllLobbies(user.getId());

        verificationCodeRepository.deleteAllForUser(user);
        userAccountRepository.delete(user);
    }

    private UserAccount getUserOrThrow(Long userId) {
        return userAccountRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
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

    private void validateProfilePicture(String profilePictureUrl) {
        if (profilePictureUrl == null || profilePictureUrl.isBlank()) {
            return;
        }

        if (profilePictureUrl.length() > MAX_PROFILE_PICTURE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Profile picture is too large");
        }

        String normalized = profilePictureUrl.toLowerCase();
        if (!normalized.startsWith("data:image/jpeg;base64,")
                && !normalized.startsWith("data:image/png;base64,")
                && !normalized.startsWith("data:image/webp;base64,")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Profile picture must be a JPEG, PNG or WebP image");
        }
    }
}
