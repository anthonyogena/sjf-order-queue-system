package com.example.sjf_order_queue_system.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record OrderQuoteRequest(
        @NotNull(message = "Quoted price is required.")
        @DecimalMin(value = "0.0", message = "Quoted price must be zero or greater.")
        BigDecimal quotedPricePhp,

        @Min(value = 1, message = "Burst time must be at least 1 minute.")
        Integer burstTimeMinutes
) {}
