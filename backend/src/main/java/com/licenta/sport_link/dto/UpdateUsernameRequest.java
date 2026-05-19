package com.licenta.sport_link.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateUsernameRequest(
        @NotNull(message = "userId is required")
        Long userId,
        @NotBlank(message = "username is required")
        @Size(min = 3, max = 30, message = "username must be between 3 and 30 characters")
        @Pattern(
                regexp = "^[a-z][a-z0-9_.-]{2,29}$",
                message = "username must start with a letter and use only lowercase letters, numbers, dot, underscore or dash"
        )
        String username
) {
}
