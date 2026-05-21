package com.licenta.sport_link.security;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

@Service
public class TokenBlacklistService {

    private final Map<String, Long> revokedTokens = new ConcurrentHashMap<>();

    public void revoke(String jti, Instant expiresAt) {
        revokedTokens.put(jti, expiresAt.getEpochSecond());
    }

    public boolean isRevoked(String jti) {
        Long expiry = revokedTokens.get(jti);
        if (expiry == null) {
            return false;
        }
        if (expiry < Instant.now().getEpochSecond()) {
            revokedTokens.remove(jti);
            return false;
        }
        return true;
    }
}
