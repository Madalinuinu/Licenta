package com.licenta.sport_link.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangeEmailInitRequest(
        @NotBlank(message = "newEmail is required")
        @Email(message = "newEmail must be valid")
        @Size(max = 255, message = "newEmail must have at most 255 characters")
        String newEmail
) {
}
