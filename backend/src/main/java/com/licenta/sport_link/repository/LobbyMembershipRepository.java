package com.licenta.sport_link.repository;

import com.licenta.sport_link.domain.LobbyMembership;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LobbyMembershipRepository extends JpaRepository<LobbyMembership, Long> {

    List<LobbyMembership> findByUser_Id(Long userId);

    boolean existsByLobby_IdAndUser_Id(Long lobbyId, Long userId);
}
