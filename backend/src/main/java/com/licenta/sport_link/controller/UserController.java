package com.licenta.sport_link.controller;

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
import com.licenta.sport_link.security.CurrentUserService;
import com.licenta.sport_link.service.UserProfileService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserProfileService userProfileService;
    private final CurrentUserService currentUserService;

    public UserController(UserProfileService userProfileService, CurrentUserService currentUserService) {
        this.userProfileService = userProfileService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/{userId}/profile")
    public UserProfileResponse getProfile(@PathVariable Long userId) {
        currentUserService.assertCurrentUser(userId);
        return userProfileService.getProfile(userId);
    }

    @GetMapping("/{userId}/summary")
    public UserPublicSummaryResponse getPublicSummary(@PathVariable Long userId) {
        currentUserService.getCurrentUserId();
        return userProfileService.getPublicSummary(userId);
    }

    @PutMapping("/profile-picture")
    public UpdateProfilePictureResponse updateProfilePicture(@Valid @RequestBody UpdateProfilePictureRequest request) {
        currentUserService.assertCurrentUser(request.userId());
        return userProfileService.updateProfilePicture(request);
    }

    @PutMapping("/username")
    public AuthResponse updateUsername(@Valid @RequestBody UpdateUsernameRequest request) {
        currentUserService.assertCurrentUser(request.userId());
        return userProfileService.updateUsername(request);
    }

    @PostMapping("/{userId}/password-change/init")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void initiatePasswordChange(@PathVariable Long userId) {
        currentUserService.assertCurrentUser(userId);
        userProfileService.initiatePasswordChange(userId);
    }

    @PostMapping("/password-change/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirmPasswordChange(@Valid @RequestBody ConfirmPasswordChangeRequest request) {
        currentUserService.assertCurrentUser(request.userId());
        userProfileService.confirmPasswordChange(request);
    }

    @PostMapping("/email-change/init")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void initiateEmailChange(@Valid @RequestBody ChangeEmailInitRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        userProfileService.initiateEmailChange(userId, request);
    }

    @PostMapping("/email-change/confirm")
    public AuthResponse confirmEmailChange(@Valid @RequestBody ChangeEmailConfirmRequest request) {
        Long userId = currentUserService.getCurrentUserId();
        return userProfileService.confirmEmailChange(userId, request);
    }

    @DeleteMapping("/account")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(@Valid @RequestBody DeleteAccountRequest request) {
        currentUserService.assertCurrentUser(request.userId());
        userProfileService.deleteAccount(request);
    }
}
