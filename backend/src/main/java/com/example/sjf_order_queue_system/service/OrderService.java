package com.example.sjf_order_queue_system.service;

import com.example.sjf_order_queue_system.dto.CheckoutRequest;
import com.example.sjf_order_queue_system.dto.CheckoutResponse;
import com.example.sjf_order_queue_system.dto.OrderFileDownload;
import com.example.sjf_order_queue_system.dto.OrderQuoteRequest;
import com.example.sjf_order_queue_system.dto.OrderRequest;
import com.example.sjf_order_queue_system.dto.OrderResponse;
import com.example.sjf_order_queue_system.dto.QueueMetricsResponse;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface OrderService {

    OrderResponse createOrder(OrderRequest request);

    CheckoutResponse checkout(CheckoutRequest request, List<MultipartFile> files);

    OrderFileDownload getOrderFile(Long id);

    List<OrderResponse> getSortedQueue();

    List<OrderResponse> getOrdersByStatus(OrderStatus status);

    OrderResponse startOrder(Long id);

    OrderResponse startOrder(Long id, String staffId);

    OrderResponse completeOrder(Long id);

    OrderResponse completeOrder(Long id, String staffId);

    OrderResponse cancelOrder(Long id);

    OrderResponse cancelOrder(Long id, String staffId);

    OrderResponse pickupOrder(Long id);

    OrderResponse pickupOrder(Long id, String staffId);

    OrderResponse markFailedPickup(Long id, String staffId);

    OrderResponse updateQuote(Long id, OrderQuoteRequest request);

    List<OrderResponse> getArchivedOrders();

    QueueMetricsResponse getMetrics();
}