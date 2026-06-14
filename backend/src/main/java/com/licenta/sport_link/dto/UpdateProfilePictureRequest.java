package com.licenta.sport_link.dto;

import jakarta.validation.constraints.NotNull;

public record UpdateProfilePictureRequest(
        @NotNull(message = "userId is required")
        Long userId,
        String profilePictureUrl
) {
}
