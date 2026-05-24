package com.licenta.sport_link.config;

import com.licenta.sport_link.domain.UserAccount;
import com.licenta.sport_link.repository.UserAccountRepository;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(1)
public class LegacyUserMigration implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LegacyUserMigration.class);

    private final UserAccountRepository userAccountRepository;

    public LegacyUserMigration(UserAccountRepository userAccountRepository) {
        this.userAccountRepository = userAccountRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<UserAccount> users = userAccountRepository.findAll();
        int updated = 0;

        for (UserAccount user : users) {
            boolean changed = false;

            if (user.getEmail() == null || user.getEmail().isBlank()) {
                user.setEmail(user.getUsername() + "@legacy.sportlink.local");
                changed = true;
            }

            if (user.getPreferredSports() == null) {
                user.setPreferredSports(new java.util.HashSet<>());
                changed = true;

            }

            if (changed) {
                userAccountRepository.save(user);
                updated++;
            }
        }

        if (updated > 0) {
            log.info("Patched {} legacy user account(s) with placeholder email.", updated);
        }
    }
}
