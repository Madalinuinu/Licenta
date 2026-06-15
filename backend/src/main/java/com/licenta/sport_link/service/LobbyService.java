package com.licenta.sport_link.service;

import com.licenta.sport_link.domain.Lobby;
import com.licenta.sport_link.domain.LobbyMembership;
import com.licenta.sport_link.domain.Sport;
import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.dto.AreaPopularityStat;
import com.licenta.sport_link.dto.AreaSportStat;
import com.licenta.sport_link.dto.CreateLobbyRequest;
import com.licenta.sport_link.dto.LobbyResponse;
import com.licenta.sport_link.dto.LobbyStatsResponse;
import com.licenta.sport_link.dto.SportPopularityStat;
import com.licenta.sport_link.dto.UpdateLobbyRequest;
import com.licenta.sport_link.repository.LobbyMembershipRepository;
import com.licenta.sport_link.repository.LobbyRepository;
import com.licenta.sport_link.repository.UserAccountRepository;
import com.licenta.sport_link.util.SportMatcher;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LobbyService {

    public static final String SORT_DATE = "date";
    public static final String SORT_SPOTS = "spots";
    public static final String SORT_RECOMMENDED = "recommended";
    public static final String VISIBILITY_FOR_ALL = "for-all";
    public static final String VISIBILITY_COMMUNITY = "community";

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
        ensureCreatorHasNoLobbyAtDateTime(request.creatorId(), request.dateTime(), null);

        UserAccount creator = getUserOrThrow(request.creatorId());
        LocalDateTime now = LocalDateTime.now();

        Lobby lobby = new Lobby();
        lobby.setSport(request.sport().trim());
        lobby.setLocation(request.location().trim());
        lobby.setLocationLat(request.locationLat());
        lobby.setLocationLon(request.locationLon());
        lobby.setDateTime(request.dateTime());
        lobby.setMaxPlayers(request.maxPlayers());
        String normalizedVisibilityScope = normalizeVisibilityScope(request.visibilityScope());
        lobby.setVisibilityScope(normalizedVisibilityScope);
        if (VISIBILITY_COMMUNITY.equals(normalizedVisibilityScope)) {
            lobby.setCommunityId(request.communityId().trim());
            lobby.setCommunityName(request.communityName().trim());
        } else {
            lobby.setCommunityId(null);
            lobby.setCommunityName(null);
        }
        lobby.setCreator(creator);
        lobby.setHost(creator);
        addMember(lobby, creator, now);

        Lobby saved = lobbyRepository.save(lobby);
        return LobbyResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<LobbyResponse> getActiveLobbies(
            Long userId,
            String sport,
            String search,
            String sort,
            Set<String> visibleCommunityIds
    ) {
        Set<Sport> preferredSports = resolvePreferredSports(userId);
        String normalizedSort = normalizeSort(sort);
        Set<String> normalizedCommunityIds = normalizeCommunityIds(visibleCommunityIds);

        return lobbyRepository.findActiveLobbiesWithParticipants(LocalDateTime.now()).stream()
                .filter(lobby -> lobby.getParticipantCount() > 0)
                .filter(lobby -> isVisibleForCommunities(lobby, normalizedCommunityIds))
                .filter(lobby -> matchesSportFilter(lobby, sport))
                .filter(lobby -> matchesSearchFilter(lobby, search))
                .sorted(buildComparator(normalizedSort, preferredSports))
                .map(lobby -> LobbyResponse.from(
                        lobby,
                        SportMatcher.matchesPreferred(lobby.getSport(), preferredSports)
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public LobbyStatsResponse getLobbyStats(Long userId, Set<String> visibleCommunityIds) {
        Set<String> normalizedCommunityIds = normalizeCommunityIds(visibleCommunityIds);
        List<Lobby> activeLobbies = lobbyRepository.findActiveLobbiesWithParticipants(LocalDateTime.now()).stream()
                .filter(lobby -> lobby.getParticipantCount() > 0)
                .filter(lobby -> isVisibleForCommunities(lobby, normalizedCommunityIds))
                .toList();
        List<Lobby> allTimeLobbies = lobbyRepository.findAllLobbiesWithParticipants().stream()
                .filter(lobby -> lobby.getParticipantCount() > 0)
                .filter(lobby -> isVisibleForCommunities(lobby, normalizedCommunityIds))
                .toList();

        return new LobbyStatsResponse(
                buildPopularSports(allTimeLobbies),
                buildPopulatedAreas(activeLobbies),
                LocalDateTime.now()
        );
    }

    private List<SportPopularityStat> buildPopularSports(List<Lobby> lobbies) {
        Map<String, SportAccumulator> bySport = new HashMap<>();

        for (Lobby lobby : lobbies) {
            String sport = lobby.getSport().trim();
            SportAccumulator accumulator = bySport.computeIfAbsent(sport, ignored -> new SportAccumulator(sport));
            accumulator.lobbyCount += 1;
            for (LobbyMembership membership : lobby.getMemberships()) {
                accumulator.uniqueUserIds.add(membership.getUser().getId());
            }
        }

        List<SportAccumulator> ranked = bySport.values().stream()
                .sorted(Comparator
                        .comparingInt((SportAccumulator item) -> item.uniqueUserIds.size()).reversed()
                        .thenComparing(Comparator.comparingInt((SportAccumulator item) -> item.lobbyCount).reversed())
                        .thenComparing(item -> item.sport, String.CASE_INSENSITIVE_ORDER))
                .limit(5)
                .toList();

        List<SportPopularityStat> stats = new ArrayList<>();
        for (int index = 0; index < ranked.size(); index++) {
            SportAccumulator item = ranked.get(index);
            stats.add(new SportPopularityStat(
                    index + 1,
                    item.sport,
                    item.uniqueUserIds.size(),
                    item.lobbyCount
            ));
        }
        return stats;
    }

    private List<AreaPopularityStat> buildPopulatedAreas(List<Lobby> lobbies) {
        Map<String, AreaAccumulator> byLocation = new HashMap<>();

        for (Lobby lobby : lobbies) {
            String location = lobby.getLocation().trim();
            AreaAccumulator accumulator = byLocation.computeIfAbsent(location, ignored -> new AreaAccumulator(location));
            accumulator.totalPeople += lobby.getParticipantCount();
            accumulator.lobbyCount += 1;
            if (accumulator.locationLat == null && lobby.getLocationLat() != null) {
                accumulator.locationLat = lobby.getLocationLat();
            }
            if (accumulator.locationLon == null && lobby.getLocationLon() != null) {
                accumulator.locationLon = lobby.getLocationLon();
            }

            String sport = lobby.getSport().trim();
            AreaSportAccumulator sportAccumulator = accumulator.sportsByName.computeIfAbsent(
                    sport,
                    ignored -> new AreaSportAccumulator(sport)
            );
            sportAccumulator.totalPeople += lobby.getParticipantCount();
            sportAccumulator.lobbyCount += 1;
        }

        List<AreaAccumulator> ranked = byLocation.values().stream()
                .sorted(Comparator
                        .comparingInt((AreaAccumulator item) -> item.totalPeople).reversed()
                        .thenComparing(Comparator.comparingInt((AreaAccumulator item) -> item.lobbyCount).reversed())
                        .thenComparing(item -> item.location, String.CASE_INSENSITIVE_ORDER))
                .limit(5)
                .toList();

        List<AreaPopularityStat> stats = new ArrayList<>();
        for (int index = 0; index < ranked.size(); index++) {
            AreaAccumulator item = ranked.get(index);
            List<AreaSportStat> sports = item.sportsByName.values().stream()
                    .sorted(Comparator
                            .comparingInt((AreaSportAccumulator sportItem) -> sportItem.totalPeople).reversed()
                            .thenComparing(Comparator.comparingInt((AreaSportAccumulator sportItem) -> sportItem.lobbyCount).reversed())
                            .thenComparing(sportItem -> sportItem.sport, String.CASE_INSENSITIVE_ORDER))
                    .map(sportItem -> new AreaSportStat(
                            sportItem.sport,
                            sportItem.totalPeople,
                            sportItem.lobbyCount
                    ))
                    .toList();

            stats.add(new AreaPopularityStat(
                    index + 1,
                    item.location,
                    item.locationLat,
                    item.locationLon,
                    item.totalPeople,
                    item.lobbyCount,
                    sports
            ));
        }
        return stats;
    }

    private static final class SportAccumulator {
        private final String sport;
        private final Set<Long> uniqueUserIds = new HashSet<>();
        private int lobbyCount;

        private SportAccumulator(String sport) {
            this.sport = sport;
        }
    }

    private static final class AreaAccumulator {
        private final String location;
        private Double locationLat;
        private Double locationLon;
        private int totalPeople;
        private int lobbyCount;
        private final Map<String, AreaSportAccumulator> sportsByName = new HashMap<>();

        private AreaAccumulator(String location) {
            this.location = location;
        }
    }

    private static final class AreaSportAccumulator {
        private final String sport;
        private int totalPeople;
        private int lobbyCount;

        private AreaSportAccumulator(String sport) {
            this.sport = sport;
        }
    }

    @Transactional(readOnly = true)
    public LobbyResponse getLobby(Long lobbyId, Long userId) {
        Lobby lobby = getLobbyOrThrow(lobbyId);
        ensureLobbyIsActive(lobby);
        if (lobby.getParticipantCount() == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Lobby not found");
        }

        Set<Sport> preferredSports = resolvePreferredSports(userId);
        boolean recommended = SportMatcher.matchesPreferred(lobby.getSport(), preferredSports);
        return LobbyResponse.from(lobby, recommended);
    }

    @Transactional
    public LobbyResponse updateLobby(Long lobbyId, Long hostUserId, UpdateLobbyRequest request) {
        Lobby lobby = getLobbyOrThrow(lobbyId);
        assertIsHost(lobby, hostUserId);
        ensureLobbyNotStarted(lobby);

        String nextLocation = request.location().trim();
        String previousLocation = lobby.getLocation();
        boolean locationChanged = !nextLocation.equals(previousLocation);

        lobby.setLocation(nextLocation);
        if (request.locationLat() != null && request.locationLon() != null) {
            lobby.setLocationLat(request.locationLat());
            lobby.setLocationLon(request.locationLon());
        } else if (locationChanged) {
            lobby.setLocationLat(null);
            lobby.setLocationLon(null);
        }
        LocalDateTime nextDateTime = request.dateTime();
        ensureCreatorHasNoLobbyAtDateTime(lobby.getCreator().getId(), nextDateTime, lobbyId);
        lobby.setDateTime(nextDateTime);

        Lobby saved = lobbyRepository.save(lobby);
        Set<Sport> preferredSports = resolvePreferredSports(hostUserId);
        return LobbyResponse.from(saved, SportMatcher.matchesPreferred(saved.getSport(), preferredSports));
    }

    @Transactional
    public void closeLobby(Long lobbyId, Long hostUserId) {
        Lobby lobby = getLobbyOrThrow(lobbyId);
        assertIsHost(lobby, hostUserId);
        lobbyRepository.delete(lobby);
    }

    @Transactional
    public Optional<LobbyResponse> kickParticipant(Long lobbyId, Long hostUserId, Long targetUserId) {
        if (hostUserId.equals(targetUserId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Host cannot kick themselves");
        }

        Lobby lobby = getLobbyOrThrow(lobbyId);
        assertIsHost(lobby, hostUserId);
        ensureLobbyNotStarted(lobby);

        boolean removed = removeMember(lobby, targetUserId);
        if (!removed) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "User is not in this lobby");
        }

        if (lobby.getParticipantCount() == 0) {
            lobbyRepository.delete(lobby);
            return Optional.empty();
        }

        Lobby saved = lobbyRepository.save(lobby);
        Set<Sport> preferredSports = resolvePreferredSports(hostUserId);
        return Optional.of(LobbyResponse.from(
                saved,
                SportMatcher.matchesPreferred(saved.getSport(), preferredSports)
        ));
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
        Set<Sport> preferredSports = resolvePreferredSports(userId);
        return LobbyResponse.from(saved, SportMatcher.matchesPreferred(saved.getSport(), preferredSports));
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
        Set<Sport> preferredSports = resolvePreferredSports(userId);
        return Optional.of(LobbyResponse.from(
                saved,
                SportMatcher.matchesPreferred(saved.getSport(), preferredSports)
        ));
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

    private Comparator<Lobby> buildComparator(String sort, Set<Sport> preferredSports) {
        return switch (sort) {
            case SORT_SPOTS -> Comparator
                    .comparing((Lobby lobby) -> lobby.getMaxPlayers() - lobby.getParticipantCount())
                    .reversed()
                    .thenComparing(Lobby::getDateTime);
            case SORT_RECOMMENDED -> Comparator
                    .comparing((Lobby lobby) -> !SportMatcher.matchesPreferred(lobby.getSport(), preferredSports))
                    .thenComparing(Lobby::getDateTime);
            default -> Comparator.comparing(Lobby::getDateTime);
        };
    }

    private String normalizeSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return SORT_DATE;
        }
        return switch (sort.trim().toLowerCase(Locale.ROOT)) {
            case SORT_SPOTS, SORT_RECOMMENDED -> sort.trim().toLowerCase(Locale.ROOT);
            default -> SORT_DATE;
        };
    }

    private boolean matchesSportFilter(Lobby lobby, String sport) {
        if (sport == null || sport.isBlank()) {
            return true;
        }

        String filter = sport.trim();
        if (lobby.getSport().equalsIgnoreCase(filter)) {
            return true;
        }

        for (Sport candidate : Sport.values()) {
            if (!candidate.name().equalsIgnoreCase(filter)
                    && !candidate.getDisplayName().equalsIgnoreCase(filter)) {
                continue;
            }
            return lobby.getSport().equalsIgnoreCase(candidate.getDisplayName())
                    || lobby.getSport().equalsIgnoreCase(candidate.name());
        }

        return false;
    }

    private boolean matchesSearchFilter(Lobby lobby, String search) {
        if (search == null || search.isBlank()) {
            return true;
        }
        String query = search.trim().toLowerCase(Locale.ROOT);
        return lobby.getLocation().toLowerCase(Locale.ROOT).contains(query);
    }

    private Set<Sport> resolvePreferredSports(Long userId) {
        if (userId == null) {
            return Set.of();
        }
        return userAccountRepository.findById(userId)
                .map(user -> user.getPreferredSports() != null ? user.getPreferredSports() : Set.<Sport>of())
                .orElse(Set.of());
    }

    private void assertIsHost(Lobby lobby, Long userId) {
        if (!lobby.getHost().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the host can perform this action");
        }
    }

    private void ensureLobbyNotStarted(Lobby lobby) {
        if (!lobby.getDateTime().isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lobby has already started and cannot be modified");
        }
    }

    private void ensureLobbyIsActive(Lobby lobby) {
        if (lobby.getDateTime().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Lobby is no longer active");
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
                || isBlank(request.sport())
                || isBlank(request.location())
                || request.dateTime() == null
                || request.maxPlayers() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "creatorId, sport, location, dateTime and maxPlayers are required"
            );
        }

        if (request.maxPlayers() < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "maxPlayers must be at least 1");
        }

        if (request.dateTime().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "dateTime must be in the future");
        }

        String normalizedVisibilityScope = normalizeVisibilityScope(request.visibilityScope());
        if (VISIBILITY_COMMUNITY.equals(normalizedVisibilityScope)) {
            if (isBlank(request.communityId()) || isBlank(request.communityName())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "communityId and communityName are required for community lobbies"
                );
            }
        }
    }

    private void ensureLobbyIsJoinable(Lobby lobby) {
        ensureLobbyIsActive(lobby);
    }

    private void ensureCreatorHasNoLobbyAtDateTime(Long creatorId, LocalDateTime dateTime, Long excludeLobbyId) {
        if (lobbyRepository.existsActiveLobbyByCreatorAndDateTime(
                creatorId,
                dateTime,
                LocalDateTime.now(),
                excludeLobbyId
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You already have a lobby scheduled at this date and time"
            );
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

    private String normalizeVisibilityScope(String value) {
        if (value == null || value.isBlank()) {
            return VISIBILITY_FOR_ALL;
        }
        return VISIBILITY_COMMUNITY.equalsIgnoreCase(value.trim())
                ? VISIBILITY_COMMUNITY
                : VISIBILITY_FOR_ALL;
    }

    private Set<String> normalizeCommunityIds(Set<String> communityIds) {
        if (communityIds == null || communityIds.isEmpty()) {
            return Set.of();
        }
        return communityIds.stream()
                .filter(value -> value != null && !value.isBlank())
                .map(String::trim)
                .collect(Collectors.toSet());
    }

    private boolean isVisibleForCommunities(Lobby lobby, Set<String> visibleCommunityIds) {
        String visibilityScope = normalizeVisibilityScope(lobby.getVisibilityScope());
        if (!VISIBILITY_COMMUNITY.equals(visibilityScope)) {
            return true;
        }
        if (isBlank(lobby.getCommunityId())) {
            return false;
        }
        return visibleCommunityIds.contains(lobby.getCommunityId().trim());
    }
}
