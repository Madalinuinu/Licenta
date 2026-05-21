package com.licenta.sport_link.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AuthRequest(
        @NotBlank(message = "username or email is required")
        @Size(max = 255, message = "username or email must have at most 255 characters")
        String username,
        @NotBlank(message = "password is required")
        @Size(min = 6, max = 255, message = "password must be between 6 and 255 characters")
        String password,
        Boolean rememberMe
) {
}
