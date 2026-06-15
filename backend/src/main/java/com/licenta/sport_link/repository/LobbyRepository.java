package com.licenta.sport_link.repository;

import com.licenta.sport_link.domain.Lobby;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LobbyRepository extends JpaRepository<Lobby, Long> {

    @Query("""
            SELECT DISTINCT l FROM Lobby l
            JOIN l.memberships m
            WHERE l.dateTime > :now
            ORDER BY l.dateTime ASC
            """)
    List<Lobby> findActiveLobbiesWithParticipants(@Param("now") LocalDateTime now);

    @Query("""
            SELECT DISTINCT l FROM Lobby l
            JOIN l.memberships m
            ORDER BY l.dateTime DESC
            """)
    List<Lobby> findAllLobbiesWithParticipants();

    List<Lobby> findByHost_Id(Long hostId);

    @Query("SELECT DISTINCT l FROM Lobby l JOIN l.memberships m WHERE m.user.id = :userId")
    List<Lobby> findLobbiesWithParticipant(@Param("userId") Long userId);

    @Query("""
            SELECT COUNT(l) > 0 FROM Lobby l
            WHERE l.creator.id = :creatorId
              AND l.dateTime = :dateTime
              AND l.dateTime > :now
              AND (:excludeLobbyId IS NULL OR l.id <> :excludeLobbyId)
            """)
    boolean existsActiveLobbyByCreatorAndDateTime(
            @Param("creatorId") Long creatorId,
            @Param("dateTime") LocalDateTime dateTime,
            @Param("now") LocalDateTime now,
            @Param("excludeLobbyId") Long excludeLobbyId
    );
}
