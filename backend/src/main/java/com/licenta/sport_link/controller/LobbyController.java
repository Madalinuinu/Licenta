package com.licenta.sport_link.controller;

import com.licenta.sport_link.dto.CreateLobbyRequest;
import com.licenta.sport_link.dto.JoinLeaveLobbyRequest;
import com.licenta.sport_link.dto.LobbyResponse;
import com.licenta.sport_link.security.CurrentUserService;
import com.licenta.sport_link.service.LobbyService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/lobbies")
public class LobbyController {

    private final LobbyService lobbyService;
    private final CurrentUserService currentUserService;

    public LobbyController(LobbyService lobbyService, CurrentUserService currentUserService) {
        this.lobbyService = lobbyService;
        this.currentUserService = currentUserService;
    }

    @PostMapping
    public LobbyResponse createLobby(@Valid @RequestBody CreateLobbyRequest request) {
        currentUserService.assertCurrentUser(request.creatorId());
        return lobbyService.createLobby(request);
    }

    @PostMapping("/create")
    public LobbyResponse createLobbyAlias(@Valid @RequestBody CreateLobbyRequest request) {
        return createLobby(request);
    }

    @GetMapping("/active")
    public List<LobbyResponse> getActiveLobbies() {
        Long userId = currentUserService.getCurrentUserId();
        return lobbyService.getActiveLobbies(userId);
    }

    @PostMapping("/{lobbyId}/join")
    public LobbyResponse joinLobby(@PathVariable Long lobbyId, @Valid @RequestBody JoinLeaveLobbyRequest request) {
        assertLobbyUser(request.userId());
        return lobbyService.joinLobby(lobbyId, request.userId());
    }

    @PostMapping("/{lobbyId}/leave")
    public ResponseEntity<LobbyResponse> leaveLobby(
            @PathVariable Long lobbyId,
            @Valid @RequestBody JoinLeaveLobbyRequest request
    ) {
        assertLobbyUser(request.userId());
        Optional<LobbyResponse> result = lobbyService.leaveLobby(lobbyId, request.userId());
        return result.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.noContent().build());
    }

    private void assertLobbyUser(Long userId) {
        try {
            currentUserService.assertCurrentUser(userId);
        } catch (ResponseStatusException exception) {
            if (exception.getStatusCode().value() == HttpStatus.FORBIDDEN.value()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only act on your own behalf");
            }
            throw exception;
        }
    }
}
