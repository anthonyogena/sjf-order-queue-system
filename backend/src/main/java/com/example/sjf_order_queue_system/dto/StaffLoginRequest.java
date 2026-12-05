package com.example.sjf_order_queue_system.dto;

import jakarta.validation.constraints.NotBlank;

public record StaffLoginRequest(
        @NotBlank(message = "Staff ID is required")
        String staffId,

        @NotBlank(message = "Passcode is required")
        String passcode
) {}
