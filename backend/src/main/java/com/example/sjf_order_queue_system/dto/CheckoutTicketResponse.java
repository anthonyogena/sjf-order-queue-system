package com.example.sjf_order_queue_system.dto;

public record CheckoutTicketResponse(
        OrderResponse order,
        int queuePosition
) {}
