package com.licenta.sport_link.dto;

import java.time.LocalDateTime;

public record LobbyParticipantResponse(
        Long userId,
        String username,
        LocalDateTime joinedAt,
        boolean host
) {
}
