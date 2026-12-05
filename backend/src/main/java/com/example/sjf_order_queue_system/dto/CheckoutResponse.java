package com.example.sjf_order_queue_system.dto;

import java.math.BigDecimal;
import java.util.List;

public record CheckoutResponse(
        String batchCode,
        String customerName,
        BigDecimal totalPrice,
        int totalEstimatedMinutes,
        List<CheckoutTicketResponse> tickets
) {}
