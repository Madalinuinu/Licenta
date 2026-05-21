package com.licenta.sport_link.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ForgotPasswordConfirmRequest(
        @NotBlank(message = "email is required")
        @Email(message = "email must be valid")
        @Size(max = 255, message = "email must have at most 255 characters")
        String email,
        @NotBlank(message = "code is required")
        @Size(min = 6, max = 6, message = "code must be 6 digits")
        String code,
        @NotBlank(message = "newPassword is required")
        @Size(min = 6, max = 255, message = "newPassword must be between 6 and 255 characters")
        String newPassword
) {
}
