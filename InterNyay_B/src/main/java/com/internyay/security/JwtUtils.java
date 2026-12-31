package com.internyay.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class JwtUtils {

    @Value("${internyay.jwt.secret}")
    private String secret;

    @Value("${internyay.jwt.expiration-ms:0}")
    private long expirationMs;

    @Value("${internyay.jwt.refresh-after-ms:86400000}")
    private long refreshAfterMs;

    private SecretKey getKey() {
        return Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateToken(UserDetails userDetails) {
        Date now = new Date();
        var builder = Jwts.builder()
                .subject(userDetails.getUsername())
                .issuedAt(now);
        if (expirationMs > 0) builder.expiration(new Date(now.getTime() + expirationMs));
        return builder.signWith(getKey(), Jwts.SIG.HS256).compact();
    }

    private Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(getKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean needsRefresh(String token) {
        if (expirationMs <= 0 || refreshAfterMs <= 0) return false;
        try {
            Date issued = parseClaims(token).getIssuedAt();
            return issued != null && System.currentTimeMillis() - issued.getTime() >= refreshAfterMs;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    public String extractUsername(String token) {
        return parseClaims(token).getSubject();
    }

    public boolean validateToken(String token, UserDetails userDetails) {
        try {
            Claims claims = parseClaims(token);
            return claims.getSubject().equals(userDetails.getUsername())
                    && (claims.getExpiration() == null || claims.getExpiration().after(new Date()));
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}
