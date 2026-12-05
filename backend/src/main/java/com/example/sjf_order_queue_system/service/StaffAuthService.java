package com.example.sjf_order_queue_system.service;

import com.example.sjf_order_queue_system.dto.StaffLoginResponse;
import com.example.sjf_order_queue_system.exception.UnauthorizedException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import java.util.Optional;

@Service
public class StaffAuthService {

    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final String STAFF_ROLE = "STAFF";

    private final Clock clock;
    private final String operatorPasscode;
    private final byte[] tokenSecretBytes;
    private final long tokenTtlHours;

    public StaffAuthService(
            Clock clock,
            @Value("${app.operator.passcode:printforge-staff-2026}") String operatorPasscode,
            @Value("${app.auth.token-secret:printforge-dev-hmac-secret-2026}") String tokenSecret,
            @Value("${app.auth.token-ttl-hours:12}") long tokenTtlHours) {
        this.clock = clock;
        this.operatorPasscode = operatorPasscode;
        this.tokenSecretBytes = tokenSecret.getBytes(StandardCharsets.UTF_8);
        this.tokenTtlHours = tokenTtlHours;
    }

    public StaffLoginResponse authenticate(String staffId, String passcode) {
        String trimmedStaffId = staffId == null ? "" : staffId.trim();
        if (trimmedStaffId.isEmpty() || passcode == null || !constantTimeEquals(passcode, operatorPasscode)) {
            throw new UnauthorizedException("Invalid staff ID or passcode.");
        }

        String encodedStaffId = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(trimmedStaffId.getBytes(StandardCharsets.UTF_8));
        long expiresAt = clock.instant().plus(Duration.ofHours(tokenTtlHours)).getEpochSecond();
        String payload = encodedStaffId + "." + expiresAt;
        String signature = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(hmacSha256(payload));

        return new StaffLoginResponse(payload + "." + signature, trimmedStaffId, STAFF_ROLE);
    }

    public Optional<String> verifyToken(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            return Optional.empty();
        }

        String payload = parts[0] + "." + parts[1];
        byte[] expectedSig = hmacSha256(payload);
        byte[] providedSig;
        try {
            providedSig = Base64.getUrlDecoder().decode(parts[2]);
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }

        if (!MessageDigest.isEqual(expectedSig, providedSig)) {
            return Optional.empty();
        }

        long expiresAt;
        try {
            expiresAt = Long.parseLong(parts[1]);
        } catch (NumberFormatException ex) {
            return Optional.empty();
        }

        if (clock.instant().getEpochSecond() >= expiresAt) {
            return Optional.empty();
        }

        try {
            String decodedStaffId = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8).trim();
            if (decodedStaffId.isEmpty()) {
                return Optional.empty();
            }
            return Optional.of(decodedStaffId);
        } catch (IllegalArgumentException ex) {
            return Optional.empty();
        }
    }

    private static boolean constantTimeEquals(String provided, String expected) {
        byte[] a = provided.getBytes(StandardCharsets.UTF_8);
        byte[] b = expected.getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(a, b);
    }

    private byte[] hmacSha256(String payload) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(tokenSecretBytes, HMAC_ALGORITHM));
            return mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Unable to compute HMAC-SHA256 signature", ex);
        }
    }
}
