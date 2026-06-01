package com.licenta.sport_link.dto;

import com.licenta.sport_link.domain.Lobby;
import com.licenta.sport_link.domain.LobbyMembership;
import java.time.LocalDateTime;
import java.util.List;

public record LobbyResponse(
        Long id,
        String sport,
        String location,
        Double locationLat,
        Double locationLon,
        LocalDateTime dateTime,
        Integer maxPlayers,
        String visibilityScope,
        String communityId,
        String communityName,
        Integer participantCount,
        Integer availableSpots,
        Long creatorId,
        Long hostId,
        String hostUsername,
        List<Long> participantIds,
        List<LobbyParticipantResponse> participants,
        boolean recommended
) {
    public static LobbyResponse from(Lobby lobby) {
        return from(lobby, false);
    }

    public static LobbyResponse from(Lobby lobby, boolean recommended) {
        Long hostId = lobby.getHost().getId();
        List<LobbyParticipantResponse> participants = lobby.getMemberships()
                .stream()
                .map(membership -> toParticipant(membership, hostId))
                .toList();

        List<Long> participantIds = participants.stream()
                .map(LobbyParticipantResponse::userId)
                .toList();

        int participantCount = participantIds.size();
        return new LobbyResponse(
                lobby.getId(),
                lobby.getSport(),
                lobby.getLocation(),
                lobby.getLocationLat(),
                lobby.getLocationLon(),
                lobby.getDateTime(),
                lobby.getMaxPlayers(),
                lobby.getVisibilityScope(),
                lobby.getCommunityId(),
                lobby.getCommunityName(),
                participantCount,
                Math.max(lobby.getMaxPlayers() - participantCount, 0),
                lobby.getCreator().getId(),
                lobby.getHost().getId(),
                lobby.getHost().getUsername(),
                participantIds,
                participants,
                recommended
        );
    }

    private static LobbyParticipantResponse toParticipant(LobbyMembership membership, Long hostId) {
        return new LobbyParticipantResponse(
                membership.getUser().getId(),
                membership.getUser().getUsername(),
                membership.getJoinedAt(),
                membership.getUser().getId().equals(hostId)
        );
    }
}
