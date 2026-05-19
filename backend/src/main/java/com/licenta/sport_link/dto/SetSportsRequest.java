package com.licenta.sport_link.dto;

import com.licenta.sport_link.domain.Sport;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record SetSportsRequest(
        @NotNull(message = "userId is required")
        Long userId,
        @NotEmpty(message = "at least one sport is required")
        @Size(min = 1, max = 8, message = "select between 1 and 8 sports")
        List<Sport> sports
) {
}
