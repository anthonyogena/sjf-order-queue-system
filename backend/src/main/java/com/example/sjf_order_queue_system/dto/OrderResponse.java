package com.example.sjf_order_queue_system.dto;

import com.example.sjf_order_queue_system.entity.enums.JobCategory;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse (
        Long id,
        String customerName,
        List<String> orderItems,
        Integer estimatedPrepTime,
        OrderStatus status,
        LocalDateTime createdAt,
        LocalDateTime startedAt,
        LocalDateTime completedAt,
        String startedBy,
        String completedBy,
        String cancelledBy,
        JobCategory category,
        String specsSummary,
        BigDecimal price,
        String batchCode,
        String originalFileName,
        boolean hasFile,
        Instant pickedUpAt,
        String pickedUpBy,
        Instant failedPickupAt,
        String failedPickupBy,
        long waitingSeconds,
        double priorityScore
) {}
