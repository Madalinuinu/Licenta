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

    List<Lobby> findByHost_Id(Long hostId);

    @Query("SELECT DISTINCT l FROM Lobby l JOIN l.memberships m WHERE m.user.id = :userId")
    List<Lobby> findLobbiesWithParticipant(@Param("userId") Long userId);
}
