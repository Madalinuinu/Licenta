package com.licenta.sport_link.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

public record UpdateLobbyRequest(
        @NotBlank(message = "location is required")
        @Size(max = 100, message = "location must have at most 100 characters")
        String location,
        @NotNull(message = "dateTime is required")
        @Future(message = "dateTime must be in the future")
        LocalDateTime dateTime
) {
}
