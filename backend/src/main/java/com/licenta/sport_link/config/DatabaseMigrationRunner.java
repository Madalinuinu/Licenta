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
        migrateUsersGoogleId();
        migrateVerificationCodesTable();
        migrateLobbyHostAndMemberships();
        migrateLobbyDropTitle();
        migrateLobbyCheckpointCoordinates();
        migrateLobbyVisibilityScope();
        migrateUsersProfilePicture();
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
            jdbcTemplate.execute(
                    "ALTER TABLE email_verification_codes ADD COLUMN IF NOT EXISTS pending_email VARCHAR(255)"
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

    private void migrateUsersGoogleId() {
        try {
            jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(64)");
            jdbcTemplate.execute(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_users_google_id ON users (google_id) WHERE google_id IS NOT NULL"
            );
        } catch (Exception exception) {
            log.debug("users google_id migration: {}", exception.getMessage());
        }
    }

    private void migrateLobbyHostAndMemberships() {
        try {
            jdbcTemplate.execute("ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS host_id BIGINT");
            jdbcTemplate.update("UPDATE lobbies SET host_id = creator_id WHERE host_id IS NULL");

            jdbcTemplate.execute("""
                    CREATE TABLE IF NOT EXISTS lobby_memberships (
                        id BIGSERIAL PRIMARY KEY,
                        lobby_id BIGINT NOT NULL,
                        user_id BIGINT NOT NULL,
                        joined_at TIMESTAMP NOT NULL,
                        CONSTRAINT uq_lobby_membership UNIQUE (lobby_id, user_id)
                    )
                    """);

            jdbcTemplate.update("""
                    INSERT INTO lobby_memberships (lobby_id, user_id, joined_at)
                    SELECT ul.lobby_id, ul.user_id, CURRENT_TIMESTAMP
                    FROM user_lobby ul
                    WHERE NOT EXISTS (
                        SELECT 1 FROM lobby_memberships lm
                        WHERE lm.lobby_id = ul.lobby_id AND lm.user_id = ul.user_id
                    )
                    """);

            jdbcTemplate.update("""
                    UPDATE lobbies l
                    SET host_id = (
                        SELECT lm.user_id
                        FROM lobby_memberships lm
                        WHERE lm.lobby_id = l.id
                        ORDER BY lm.joined_at ASC
                        LIMIT 1
                    )
                    WHERE host_id IS NULL
                      AND EXISTS (SELECT 1 FROM lobby_memberships lm WHERE lm.lobby_id = l.id)
                    """);

            jdbcTemplate.update("""
                    DELETE FROM lobbies l
                    WHERE NOT EXISTS (SELECT 1 FROM lobby_memberships lm WHERE lm.lobby_id = l.id)
                    """);
        } catch (Exception exception) {
            log.debug("lobby host/membership migration: {}", exception.getMessage());
        }
    }

    private void migrateLobbyDropTitle() {
        try {
            jdbcTemplate.execute("ALTER TABLE lobbies DROP COLUMN IF EXISTS title");
        } catch (Exception exception) {
            log.debug("lobby title column drop: {}", exception.getMessage());
        }
    }

    private void migrateLobbyCheckpointCoordinates() {
        try {
            jdbcTemplate.execute("ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS location_lat DOUBLE PRECISION");
            jdbcTemplate.execute("ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS location_lon DOUBLE PRECISION");
        } catch (Exception exception) {
            log.debug("lobby checkpoint coordinates migration: {}", exception.getMessage());
        }
    }

    private void migrateLobbyVisibilityScope() {
        try {
            jdbcTemplate.execute("ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS visibility_scope VARCHAR(20)");
            jdbcTemplate.execute("ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS community_id VARCHAR(120)");
            jdbcTemplate.execute("ALTER TABLE lobbies ADD COLUMN IF NOT EXISTS community_name VARCHAR(120)");
            jdbcTemplate.update("UPDATE lobbies SET visibility_scope = 'for-all' WHERE visibility_scope IS NULL OR visibility_scope = ''");
            jdbcTemplate.execute("ALTER TABLE lobbies ALTER COLUMN visibility_scope SET NOT NULL");
        } catch (Exception exception) {
            log.debug("lobby visibility scope migration: {}", exception.getMessage());
        }
    }

    private void migrateUsersProfilePicture() {
        try {
            jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_picture_url TEXT");
        } catch (Exception exception) {
            log.warn("Could not add users.profile_picture_url column: {}", exception.getMessage());
        }

        try {
            jdbcTemplate.execute(
                    "ALTER TABLE users ALTER COLUMN profile_picture_url TYPE TEXT USING profile_picture_url::TEXT"
            );
        } catch (Exception exception) {
            log.warn("Could not widen users.profile_picture_url to TEXT: {}", exception.getMessage());
        }

        try {
            var results = jdbcTemplate.queryForList(
                    """
                    SELECT data_type
                    FROM information_schema.columns
                    WHERE table_schema = current_schema()
                      AND table_name = 'users'
                      AND column_name = 'profile_picture_url'
                    """
            );
            if (results.isEmpty()) {
                log.warn("users.profile_picture_url column was not found after migration");
            } else {
                String columnType = String.valueOf(results.get(0).get("data_type"));
                if ("text".equalsIgnoreCase(columnType)) {
                    log.info("Verified users.profile_picture_url column type: TEXT");
                } else {
                    log.error(
                            "users.profile_picture_url has unsupported type '{}'. Profile pictures require TEXT.",
                            columnType
                    );
                }
            }
        } catch (Exception exception) {
            log.warn("Could not verify users.profile_picture_url column type: {}", exception.getMessage());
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
