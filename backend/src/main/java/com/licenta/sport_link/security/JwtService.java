package com.licenta.sport_link.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final SecretKey secretKey;
    private final long shortTtlSeconds;
    private final long rememberTtlSeconds;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-seconds:3600}") long shortTtlSeconds,
            @Value("${app.jwt.remember-me-expiration-seconds:604800}") long rememberTtlSeconds
    ) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.shortTtlSeconds = shortTtlSeconds;
        this.rememberTtlSeconds = rememberTtlSeconds;
    }

    public TokenDetails generateToken(Long userId, boolean rememberMe) {
        long ttl = rememberMe ? rememberTtlSeconds : shortTtlSeconds;
        Instant now = Instant.now();
        String jti = UUID.randomUUID().toString();

        String token = Jwts.builder()
                .id(jti)
                .subject(String.valueOf(userId))
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(ttl)))
                .signWith(secretKey)
                .compact();

        return new TokenDetails(token, jti, ttl);
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public record TokenDetails(String token, String jti, long expiresInSeconds) {
    }
}
