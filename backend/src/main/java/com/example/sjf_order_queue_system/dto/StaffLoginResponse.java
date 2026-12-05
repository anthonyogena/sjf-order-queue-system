package com.example.sjf_order_queue_system.dto;

public record StaffLoginResponse(
        String token,
        String staffId,
        String role
) {}
