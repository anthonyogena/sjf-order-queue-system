package com.example.sjf_order_queue_system.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record CheckoutRequest(
        String customerName,

        @NotEmpty(message = "At least one job item is required")
        List<@Valid CheckoutItemRequest> items
) {}
