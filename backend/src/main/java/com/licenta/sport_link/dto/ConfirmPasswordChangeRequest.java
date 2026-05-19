package com.licenta.sport_link.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ConfirmPasswordChangeRequest(
        @NotNull(message = "userId is required")
        Long userId,
        @NotBlank(message = "code is required")
        @Pattern(regexp = "^\\d{6}$", message = "code must be exactly 6 digits")
        String code,
        @NotBlank(message = "newPassword is required")
        @Size(min = 6, max = 255, message = "password must be between 6 and 255 characters")
        String newPassword
) {
}
