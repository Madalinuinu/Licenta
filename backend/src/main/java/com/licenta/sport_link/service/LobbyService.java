package com.licenta.sport_link.service;

import com.licenta.sport_link.domain.Lobby;
import com.licenta.sport_link.domain.LobbyMembership;
import com.licenta.sport_link.domain.Sport;
import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.dto.CreateLobbyRequest;
import com.licenta.sport_link.dto.LobbyResponse;
import com.licenta.sport_link.repository.LobbyMembershipRepository;
import com.licenta.sport_link.repository.LobbyRepository;
import com.licenta.sport_link.repository.UserAccountRepository;
import com.licenta.sport_link.util.SportMatcher;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LobbyService {

    private final LobbyRepository lobbyRepository;
    private final LobbyMembershipRepository membershipRepository;
    private final UserAccountRepository userAccountRepository;

    public LobbyService(
            LobbyRepository lobbyRepository,
            LobbyMembershipRepository membershipRepository,
            UserAccountRepository userAccountRepository
    ) {
        this.lobbyRepository = lobbyRepository;
        this.membershipRepository = membershipRepository;
        this.userAccountRepository = userAccountRepository;
    }

    @Transactional
    public LobbyResponse createLobby(CreateLobbyRequest request) {
        validateCreateLobbyRequest(request);

        UserAccount creator = getUserOrThrow(request.creatorId());
        LocalDateTime now = LocalDateTime.now();

        Lobby lobby = new Lobby();
        lobby.setTitle(request.title().trim());
        lobby.setSport(request.sport().trim());
        lobby.setLocation(request.location().trim());
        lobby.setDateTime(request.dateTime());
        lobby.setMaxPlayers(request.maxPlayers());
        lobby.setCreator(creator);
        lobby.setHost(creator);
        addMember(lobby, creator, now);

        Lobby saved = lobbyRepository.save(lobby);
        return LobbyResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<LobbyResponse> getActiveLobbies(Long userId) {
        List<Lobby> lobbies = lobbyRepository.findActiveLobbiesWithParticipants(LocalDateTime.now());

        if (userId == null) {
            return lobbies.stream().map(LobbyResponse::from).toList();
        }

        Set<Sport> preferredSports = userAccountRepository.findById(userId)
                .map(user -> user.getPreferredSports() != null ? user.getPreferredSports() : Set.<Sport>of())
                .orElse(Set.of());

        return lobbies.stream()
                .filter(lobby -> lobby.getParticipantCount() > 0)
                .sorted(Comparator
                        .comparing((Lobby lobby) -> !SportMatcher.matchesPreferred(lobby.getSport(), preferredSports))
                        .thenComparing(Lobby::getDateTime))
                .map(LobbyResponse::from)
                .toList();
    }

    @Transactional
    public LobbyResponse joinLobby(Long lobbyId, Long userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "userId is required");
        }

        Lobby lobby = getLobbyOrThrow(lobbyId);
        UserAccount user = getUserOrThrow(userId);
        ensureLobbyIsJoinable(lobby);

        if (membershipRepository.existsByLobby_IdAndUser_Id(lobbyId, userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "User is already in this lobby");
        }

        if (lobby.getParticipantCount() >= lobby.getMaxPlayers()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lobby is full");
        }

        addMember(lobby, user, LocalDateTime.now());
        Lobby saved = lobbyRepository.save(lobby);
        return LobbyResponse.from(saved);
    }

    @Transactional
    public Optional<LobbyResponse> leaveLobby(Long lobbyId, Long userId) {
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "userId is required");
        }

        Lobby lobby = getLobbyOrThrow(lobbyId);
        getUserOrThrow(userId);

        boolean wasHost = lobby.getHost().getId().equals(userId);
        boolean wasMember = removeMember(lobby, userId);
        if (!wasMember) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "User is not in this lobby");
        }

        if (lobby.getParticipantCount() == 0) {
            lobbyRepository.delete(lobby);
            return Optional.empty();
        }

        if (wasHost) {
            promoteNextHost(lobby);
        }

        Lobby saved = lobbyRepository.save(lobby);
        return Optional.of(LobbyResponse.from(saved));
    }

    @Transactional
    public void removeUserFromAllLobbies(Long userId) {
        List<Long> lobbyIds = membershipRepository.findByUser_Id(userId).stream()
                .map(membership -> membership.getLobby().getId())
                .distinct()
                .toList();
        for (Long lobbyId : lobbyIds) {
            leaveLobby(lobbyId, userId);
        }
    }

    private void promoteNextHost(Lobby lobby) {
        LobbyMembership nextHostMembership = lobby.getMemberships().stream()
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Lobby has no remaining members to assign as host"
                ));
        lobby.setHost(nextHostMembership.getUser());
    }

    private void addMember(Lobby lobby, UserAccount user, LocalDateTime joinedAt) {
        LobbyMembership membership = new LobbyMembership();
        membership.setLobby(lobby);
        membership.setUser(user);
        membership.setJoinedAt(joinedAt);
        lobby.getMemberships().add(membership);
    }

    private boolean removeMember(Lobby lobby, Long userId) {
        return lobby.getMemberships().removeIf(membership -> membership.getUser().getId().equals(userId));
    }

    private void validateCreateLobbyRequest(CreateLobbyRequest request) {
        if (request == null
                || request.creatorId() == null
                || isBlank(request.title())
                || isBlank(request.sport())
                || isBlank(request.location())
                || request.dateTime() == null
                || request.maxPlayers() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "creatorId, title, sport, location, dateTime and maxPlayers are required"
            );
        }

        if (request.maxPlayers() < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "maxPlayers must be at least 1");
        }

        if (request.dateTime().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "dateTime must be in the future");
        }
    }

    private void ensureLobbyIsJoinable(Lobby lobby) {
        if (lobby.getDateTime().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lobby is no longer active");
        }
    }

    private UserAccount getUserOrThrow(Long userId) {
        return userAccountRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private Lobby getLobbyOrThrow(Long lobbyId) {
        return lobbyRepository.findById(lobbyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Lobby not found"));
    }

    private boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
