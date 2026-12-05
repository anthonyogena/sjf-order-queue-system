package com.example.sjf_order_queue_system.dto;

import com.example.sjf_order_queue_system.entity.enums.JobCategory;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record CheckoutItemRequest(
        @NotBlank(message = "Job title or filename is required")
        String title,

        @NotNull(message = "Job category is required")
        JobCategory category,

        @NotBlank(message = "Specs summary is required")
        String specsSummary,

        @NotNull(message = "Estimated prep time is required")
        @Min(value = 1, message = "Estimated prep time must be at least 1 minute")
        Integer estimatedPrepTime,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.00", message = "Price cannot be negative")
        BigDecimal price,

        Integer fileIndex
) {}
