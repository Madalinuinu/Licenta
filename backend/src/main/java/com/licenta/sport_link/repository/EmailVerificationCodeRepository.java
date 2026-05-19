package com.licenta.sport_link.repository;

import com.licenta.sport_link.domain.EmailVerificationCode;
import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.domain.VerificationPurpose;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmailVerificationCodeRepository extends JpaRepository<EmailVerificationCode, Long> {

    Optional<EmailVerificationCode> findFirstByUserAndPurposeAndUsedFalseOrderByCreatedAtDesc(
            UserAccount user,
            VerificationPurpose purpose
    );

    @Modifying
    @Query("update EmailVerificationCode c set c.used = true where c.user = :user and c.purpose = :purpose and c.used = false")
    void invalidateActiveCodesForUserAndPurpose(
            @Param("user") UserAccount user,
            @Param("purpose") VerificationPurpose purpose
    );

    @Modifying
    @Query("delete from EmailVerificationCode c where c.user = :user")
    void deleteAllForUser(@Param("user") UserAccount user);
}
