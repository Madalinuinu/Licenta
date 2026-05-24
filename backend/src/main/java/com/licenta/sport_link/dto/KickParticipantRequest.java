package com.licenta.sport_link.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record KickParticipantRequest(
        @NotNull(message = "targetUserId is required")
        @Positive(message = "targetUserId must be a positive number")
        Long targetUserId
) {
}
