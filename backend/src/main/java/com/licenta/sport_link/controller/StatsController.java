package com.licenta.sport_link.controller;

import com.licenta.sport_link.dto.LobbyStatsResponse;
import com.licenta.sport_link.security.CurrentUserService;
import com.licenta.sport_link.service.LobbyService;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stats")
public class StatsController {

    private final LobbyService lobbyService;
    private final CurrentUserService currentUserService;

    public StatsController(LobbyService lobbyService, CurrentUserService currentUserService) {
        this.lobbyService = lobbyService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/lobbies")
    public LobbyStatsResponse getLobbyStats(
            @RequestParam(name = "communityId", required = false) List<String> communityIds
    ) {
        Long userId = currentUserService.getCurrentUserId();
        Set<String> visibleCommunityIds = communityIds == null
                ? Set.of()
                : communityIds.stream()
                .filter(value -> value != null && !value.isBlank())
                .map(String::trim)
                .collect(Collectors.toSet());
        return lobbyService.getLobbyStats(userId, visibleCommunityIds);
    }
}
