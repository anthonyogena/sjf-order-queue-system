package com.example.sjf_order_queue_system.controller;

import com.example.sjf_order_queue_system.dto.StaffLoginRequest;
import com.example.sjf_order_queue_system.dto.StaffLoginResponse;
import com.example.sjf_order_queue_system.service.StaffAuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth/staff")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
@Tag(name = "Staff Authentication", description = "PrintForge Staff ID + Passcode authentication")
public class StaffAuthController {

    private final StaffAuthService staffAuthService;

    @PostMapping("/login")
    @Operation(summary = "Authenticate a PrintForge staff member and issue a Bearer token")
    public ResponseEntity<StaffLoginResponse> login(@Valid @RequestBody StaffLoginRequest request) {
        return ResponseEntity.ok(staffAuthService.authenticate(request.staffId(), request.passcode()));
    }
}
