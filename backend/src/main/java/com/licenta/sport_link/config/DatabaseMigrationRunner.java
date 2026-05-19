package com.licenta.sport_link.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
@Order(0)
public class DatabaseMigrationRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DatabaseMigrationRunner.class);

    private final JdbcTemplate jdbcTemplate;

    public DatabaseMigrationRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        migrateUsersTable();
        migrateVerificationCodesTable();
        log.info("Database schema migration check completed.");
    }

    private void migrateVerificationCodesTable() {
        try {
            jdbcTemplate.execute(
                    "ALTER TABLE email_verification_codes ADD COLUMN IF NOT EXISTS purpose VARCHAR(30) DEFAULT 'EMAIL_VERIFICATION'"
            );
            jdbcTemplate.update(
                    "UPDATE email_verification_codes SET purpose = 'EMAIL_VERIFICATION' WHERE purpose IS NULL"
            );
        } catch (Exception exception) {
            log.debug("verification codes purpose column: {}", exception.getMessage());
        }
    }

    private void migrateUsersTable() {
        jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255)");
        addBooleanColumnWithDefault("email_verified", false);
        addBooleanColumnWithDefault("onboarding_complete", false);

        jdbcTemplate.update(
                "UPDATE users SET email = username || '@legacy.sportlink.local' WHERE email IS NULL OR email = ''"
        );
        jdbcTemplate.update("UPDATE users SET email_verified = false WHERE email_verified IS NULL");
        jdbcTemplate.update("UPDATE users SET onboarding_complete = false WHERE onboarding_complete IS NULL");

        try {
            jdbcTemplate.execute("ALTER TABLE users ALTER COLUMN email_verified SET NOT NULL");
        } catch (Exception exception) {
            log.debug("email_verified already NOT NULL: {}", exception.getMessage());
        }

        try {
            jdbcTemplate.execute("ALTER TABLE users ALTER COLUMN onboarding_complete SET NOT NULL");
        } catch (Exception exception) {
            log.debug("onboarding_complete already NOT NULL: {}", exception.getMessage());
        }
    }

    private void addBooleanColumnWithDefault(String columnName, boolean defaultValue) {
        String defaultLiteral = defaultValue ? "TRUE" : "FALSE";
        try {
            jdbcTemplate.execute(
                    "ALTER TABLE users ADD COLUMN IF NOT EXISTS " + columnName
                            + " BOOLEAN NOT NULL DEFAULT " + defaultLiteral
            );
        } catch (Exception exception) {
            log.debug("Column {} add skipped, trying patch: {}", columnName, exception.getMessage());
            try {
                jdbcTemplate.execute(
                        "ALTER TABLE users ADD COLUMN IF NOT EXISTS " + columnName + " BOOLEAN DEFAULT " + defaultLiteral
                );
                jdbcTemplate.update(
                        "UPDATE users SET " + columnName + " = " + defaultLiteral + " WHERE " + columnName + " IS NULL"
                );
                jdbcTemplate.execute(
                        "ALTER TABLE users ALTER COLUMN " + columnName + " SET NOT NULL"
                );
            } catch (Exception inner) {
                log.warn("Could not fully migrate column {}: {}", columnName, inner.getMessage());
            }
        }
    }
}
