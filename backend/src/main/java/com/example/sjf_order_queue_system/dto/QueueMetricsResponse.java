package com.example.sjf_order_queue_system.dto;

import java.math.BigDecimal;

public record QueueMetricsResponse(
        long pendingCount,
        long inProgressCount,
        long completedCount,
        long pickedUpCount,
        double averageWaitMinutes,
        double averageTurnaroundMinutes,
        double averageWaitingTimeSeconds,
        double averageTurnaroundTimeSeconds,
        BigDecimal collectedRevenuePhp,
        BigDecimal totalRevenuePhp
) {}
