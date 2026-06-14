package com.licenta.sport_link.repository;

import com.licenta.sport_link.domain.UserAccount;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {
    boolean existsByUsername(String username);

    boolean existsByEmail(String email);

    Optional<UserAccount> findByUsername(String username);

    Optional<UserAccount> findByEmail(String email);

    Optional<UserAccount> findByGoogleId(String googleId);

    @Query("""
            SELECT u.id AS id, u.username AS username, u.name AS name, u.profilePictureUrl AS profilePictureUrl
            FROM UserAccount u
            WHERE u.id = :userId
            """)
    Optional<UserPublicSummaryView> findPublicSummaryById(@Param("userId") Long userId);
}
