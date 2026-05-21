package com.licenta.sport_link.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterInitRequest(
        @NotBlank(message = "email is required")
        @Email(message = "email must be valid")
        @Size(max = 255, message = "email must have at most 255 characters")
        String email,
        @NotBlank(message = "username is required")
        @Size(min = 3, max = 30, message = "username must be between 3 and 30 characters")
        @Pattern(
                regexp = "^[a-z][a-z0-9_.-]{2,29}$",
                message = "username must start with a letter and use only lowercase letters, numbers, dot, underscore or dash"
        )
        String username,
        @NotBlank(message = "password is required")
        @Size(min = 6, max = 255, message = "password must be between 6 and 255 characters")
        String password,
        @NotNull(message = "acceptedTerms is required")
        Boolean acceptedTerms
) {
}
