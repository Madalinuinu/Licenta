package com.licenta.sport_link.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record CreateLobbyRequest(
        @NotNull(message = "creatorId is required")
        @Positive(message = "creatorId must be a positive number")
        Long creatorId,
        @NotBlank(message = "sport is required")
        @Size(max = 50, message = "sport must have at most 50 characters")
        String sport,
        @NotBlank(message = "location is required")
        @Size(max = 100, message = "location must have at most 100 characters")
        String location,
        @DecimalMin(value = "-90.0", message = "locationLat must be between -90 and 90")
        @DecimalMax(value = "90.0", message = "locationLat must be between -90 and 90")
        Double locationLat,
        @DecimalMin(value = "-180.0", message = "locationLon must be between -180 and 180")
        @DecimalMax(value = "180.0", message = "locationLon must be between -180 and 180")
        Double locationLon,
        @NotNull(message = "dateTime is required")
        @Future(message = "dateTime must be in the future")
        LocalDateTime dateTime,
        @NotNull(message = "maxPlayers is required")
        @Positive(message = "maxPlayers must be greater than 0")
        Integer maxPlayers,
        @Size(max = 20, message = "visibilityScope must have at most 20 characters")
        String visibilityScope,
        @Size(max = 120, message = "communityId must have at most 120 characters")
        String communityId,
        @Size(max = 120, message = "communityName must have at most 120 characters")
        String communityName
) {
}
