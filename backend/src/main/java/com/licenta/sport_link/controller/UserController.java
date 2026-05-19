package com.licenta.sport_link.controller;

import com.licenta.sport_link.dto.AuthResponse;
import com.licenta.sport_link.dto.ConfirmPasswordChangeRequest;
import com.licenta.sport_link.dto.DeleteAccountRequest;
import com.licenta.sport_link.dto.UpdateUsernameRequest;
import com.licenta.sport_link.dto.UserProfileResponse;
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

    public UserController(UserProfileService userProfileService) {
        this.userProfileService = userProfileService;
    }

    @GetMapping("/{userId}/profile")
    public UserProfileResponse getProfile(@PathVariable Long userId) {
        return userProfileService.getProfile(userId);
    }

    @PutMapping("/username")
    public AuthResponse updateUsername(@Valid @RequestBody UpdateUsernameRequest request) {
        return userProfileService.updateUsername(request);
    }

    @PostMapping("/{userId}/password-change/init")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void initiatePasswordChange(@PathVariable Long userId) {
        userProfileService.initiatePasswordChange(userId);
    }

    @PostMapping("/password-change/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirmPasswordChange(@Valid @RequestBody ConfirmPasswordChangeRequest request) {
        userProfileService.confirmPasswordChange(request);
    }

    @DeleteMapping("/account")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAccount(@Valid @RequestBody DeleteAccountRequest request) {
        userProfileService.deleteAccount(request);
    }
}
