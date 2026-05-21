package com.licenta.sport_link.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record DeleteAccountRequest(
        @NotNull(message = "userId is required")
        Long userId,
        @NotBlank(message = "confirmUsername is required")
        String confirmUsername,
        @NotBlank(message = "confirmPassword is required")
        String confirmPassword
) {
}
