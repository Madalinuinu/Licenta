package com.licenta.sport_link.repository;

import com.licenta.sport_link.domain.Lobby;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LobbyRepository extends JpaRepository<Lobby, Long> {
    List<Lobby> findByDateTimeAfterOrderByDateTimeAsc(LocalDateTime now);

    List<Lobby> findByCreator_Id(Long creatorId);

    @Query("SELECT DISTINCT l FROM Lobby l JOIN l.participants p WHERE p.id = :userId")
    List<Lobby> findLobbiesWithParticipant(@Param("userId") Long userId);
}
