package com.example.sjf_order_queue_system.service;

import com.example.sjf_order_queue_system.dto.StaffLoginResponse;
import com.example.sjf_order_queue_system.exception.UnauthorizedException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StaffAuthServiceTest {

    private static final Instant BASE_TIME = Instant.parse("2026-12-05T12:00:00Z");
    private static final String PASSCODE = "printforge-staff-2026";
    private static final String SECRET = "test-secret-key-2026";

    @Test
    void authenticate_ReturnsTokenAndStaffRole_WhenCredentialsAreValid() {
        Clock clock = Clock.fixed(BASE_TIME, ZoneOffset.UTC);
        StaffAuthService service = new StaffAuthService(clock, PASSCODE, SECRET, 12);

        StaffLoginResponse response = service.authenticate("  TECH-01  ", PASSCODE);

        assertEquals("TECH-01", response.staffId());
        assertEquals("STAFF", response.role());
        assertFalse(response.token().isBlank());
        assertEquals(Optional.of("TECH-01"), service.verifyToken(response.token()));
    }

    @Test
    void authenticate_ThrowsUnauthorized_WhenPasscodeIsWrong() {
        Clock clock = Clock.fixed(BASE_TIME, ZoneOffset.UTC);
        StaffAuthService service = new StaffAuthService(clock, PASSCODE, SECRET, 12);

        assertThrows(UnauthorizedException.class, () -> service.authenticate("TECH-01", "wrong-passcode"));
    }

    @Test
    void authenticate_ThrowsUnauthorized_WhenStaffIdIsBlank() {
        Clock clock = Clock.fixed(BASE_TIME, ZoneOffset.UTC);
        StaffAuthService service = new StaffAuthService(clock, PASSCODE, SECRET, 12);

        assertThrows(UnauthorizedException.class, () -> service.authenticate("   ", PASSCODE));
    }

    @Test
    void verifyToken_RejectsTamperedOrExpiredTokens() {
        Clock issueClock = Clock.fixed(BASE_TIME, ZoneOffset.UTC);
        StaffAuthService issuer = new StaffAuthService(issueClock, PASSCODE, SECRET, 1);
        String token = issuer.authenticate("TECH-01", PASSCODE).token();

        String tampered = token.substring(0, token.length() - 2) + "xx";
        assertTrue(issuer.verifyToken(tampered).isEmpty());

        Clock expiredClock = Clock.fixed(BASE_TIME.plusSeconds(3601), ZoneOffset.UTC);
        StaffAuthService verifierAfterExpiry = new StaffAuthService(expiredClock, PASSCODE, SECRET, 1);
        assertTrue(verifierAfterExpiry.verifyToken(token).isEmpty());
    }
}
