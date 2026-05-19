package com.licenta.sport_link.service;

import com.licenta.sport_link.domain.Lobby;
import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.dto.AuthResponse;
import com.licenta.sport_link.dto.ConfirmPasswordChangeRequest;
import com.licenta.sport_link.dto.DeleteAccountRequest;
import com.licenta.sport_link.dto.UpdateUsernameRequest;
import com.licenta.sport_link.dto.UserProfileResponse;
import com.licenta.sport_link.repository.EmailVerificationCodeRepository;
import com.licenta.sport_link.repository.LobbyRepository;
import com.licenta.sport_link.repository.UserAccountRepository;
import com.licenta.sport_link.util.UsernameValidator;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserProfileService {

    private final UserAccountRepository userAccountRepository;
    private final LobbyRepository lobbyRepository;
    private final EmailVerificationCodeRepository verificationCodeRepository;
    private final EmailVerificationService emailVerificationService;
    private final PasswordEncoder passwordEncoder;

    public UserProfileService(
            UserAccountRepository userAccountRepository,
            LobbyRepository lobbyRepository,
            EmailVerificationCodeRepository verificationCodeRepository,
            EmailVerificationService emailVerificationService,
            PasswordEncoder passwordEncoder
    ) {
        this.userAccountRepository = userAccountRepository;
        this.lobbyRepository = lobbyRepository;
        this.verificationCodeRepository = verificationCodeRepository;
        this.emailVerificationService = emailVerificationService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        return UserProfileResponse.from(getUserOrThrow(userId));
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
    public void deleteAccount(DeleteAccountRequest request) {
        UserAccount user = getUserOrThrow(request.userId());
        String confirmUsername = UsernameValidator.normalize(request.confirmUsername());

        if (!user.getUsername().equals(confirmUsername)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Username confirmation does not match. Type your exact username to delete the account."
            );
        }

        List<Lobby> participantLobbies = lobbyRepository.findLobbiesWithParticipant(user.getId());
        for (Lobby lobby : participantLobbies) {
            lobby.getParticipants().removeIf(participant -> participant.getId().equals(user.getId()));
            lobbyRepository.save(lobby);
        }

        List<Lobby> createdLobbies = lobbyRepository.findByCreator_Id(user.getId());
        lobbyRepository.deleteAll(createdLobbies);

        verificationCodeRepository.deleteAllForUser(user);
        userAccountRepository.delete(user);
    }

    private UserAccount getUserOrThrow(Long userId) {
        return userAccountRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private String capitalizeUsername(String username) {
        if (username.isEmpty()) {
            return username;
        }
        return Character.toUpperCase(username.charAt(0)) + username.substring(1);
    }
}
