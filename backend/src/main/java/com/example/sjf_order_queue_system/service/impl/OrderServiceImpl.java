package com.example.sjf_order_queue_system.service.impl;

import com.example.sjf_order_queue_system.dto.CheckoutItemRequest;
import com.example.sjf_order_queue_system.dto.CheckoutRequest;
import com.example.sjf_order_queue_system.dto.CheckoutResponse;
import com.example.sjf_order_queue_system.dto.CheckoutTicketResponse;
import com.example.sjf_order_queue_system.dto.OrderFileDownload;
import com.example.sjf_order_queue_system.dto.OrderQuoteRequest;
import com.example.sjf_order_queue_system.dto.OrderRequest;
import com.example.sjf_order_queue_system.dto.OrderResponse;
import com.example.sjf_order_queue_system.dto.QueueMetricsResponse;
import com.example.sjf_order_queue_system.entity.Order;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;
import com.example.sjf_order_queue_system.mapper.OrderMapper;
import com.example.sjf_order_queue_system.repository.OrderRepository;
import com.example.sjf_order_queue_system.service.FileStorageService;
import com.example.sjf_order_queue_system.service.OrderService;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class OrderServiceImpl implements OrderService {

    private static final Comparator<OrderResponse> PURE_SJF_ORDER =
            Comparator.comparing(OrderResponse::estimatedPrepTime)
                    .thenComparing(OrderResponse::createdAt)
                    .thenComparing(OrderResponse::id);

    private final OrderRepository orderRepository;
    private final OrderMapper orderMapper;
    private final FileStorageService fileStorageService;
    private final Clock clock;

    @Override
    @Transactional
    public OrderResponse createOrder(OrderRequest request) {
        LocalDateTime now = LocalDateTime.now(clock);
        Order order = orderMapper.mapToOrder(request, now);
        Order savedOrder = orderRepository.save(order);
        return buildOrderResponse(savedOrder, now);
    }

    @Override
    @Transactional
    public CheckoutResponse checkout(CheckoutRequest request, List<MultipartFile> files) {
        if (request == null || request.items() == null || request.items().isEmpty()) {
            throw new IllegalArgumentException("At least one job item is required for checkout.");
        }

        String rawCustomer = request.customerName();
        String customerName = (rawCustomer == null || rawCustomer.trim().isEmpty())
                ? "Station Guest"
                : rawCustomer.trim();

        LocalDateTime now = LocalDateTime.now(clock);
        List<Order> pendingToSave = new ArrayList<>();

        for (CheckoutItemRequest item : request.items()) {
            String originalFileName = null;
            String storedFileName = null;
            if (item.fileIndex() != null) {
                int idx = item.fileIndex();
                if (files == null || idx < 0 || idx >= files.size()) {
                    throw new IllegalArgumentException("Missing uploaded file for item: " + item.title());
                }
                FileStorageService.StoredFile stored = fileStorageService.store(files.get(idx));
                originalFileName = stored.originalFileName();
                storedFileName = stored.storedFileName();
            }

            BigDecimal normalizedPrice = item.price().setScale(2, RoundingMode.HALF_UP);
            String label = item.title().trim() + " (" + item.category().getDisplayName() + ")";

            Order order = Order.builder()
                    .customerName(customerName)
                    .orderItems(List.of(label))
                    .estimatedPrepTime(item.estimatedPrepTime())
                    .status(OrderStatus.PENDING)
                    .createdAt(now)
                    .category(item.category())
                    .specsSummary(item.specsSummary().trim())
                    .price(normalizedPrice)
                    .originalFileName(originalFileName)
                    .storedFilePath(storedFileName)
                    .build();
            pendingToSave.add(order);
        }

        List<Order> savedOrders = orderRepository.saveAll(pendingToSave);
        long batchSeed = savedOrders.get(0).getId() != null ? savedOrders.get(0).getId() : 1L;
        String batchCode = "BATCH-" + (100L + batchSeed);
        for (Order saved : savedOrders) {
            saved.setBatchCode(batchCode);
        }
        savedOrders = orderRepository.saveAll(savedOrders);

        List<Order> activePending = orderRepository.findByStatus(OrderStatus.PENDING);
        List<OrderResponse> sortedQueue = (activePending.isEmpty() ? savedOrders : activePending).stream()
                .map(order -> buildOrderResponse(order, now))
                .sorted(PURE_SJF_ORDER)
                .toList();

        Map<Long, Integer> positionById = new HashMap<>();
        for (int i = 0; i < sortedQueue.size(); i++) {
            positionById.put(sortedQueue.get(i).id(), i + 1);
        }

        List<CheckoutTicketResponse> tickets = new ArrayList<>();
        BigDecimal totalPrice = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        int totalEstimatedMinutes = 0;

        for (Order saved : savedOrders) {
            OrderResponse response = buildOrderResponse(saved, now);
            int position = positionById.getOrDefault(response.id(), 1);
            tickets.add(new CheckoutTicketResponse(response, position));
            if (saved.getPrice() != null) {
                totalPrice = totalPrice.add(saved.getPrice());
            }
            totalEstimatedMinutes += saved.getEstimatedPrepTime();
        }

        return new CheckoutResponse(
                batchCode,
                customerName,
                totalPrice,
                totalEstimatedMinutes,
                tickets
        );
    }

    @Override
    @Transactional(readOnly = true)
    public OrderFileDownload getOrderFile(Long id) {
        Order order = findOrderOrThrow(id);
        if (order.getStoredFilePath() == null || order.getStoredFilePath().isBlank()) {
            throw new EntityNotFoundException("No file attached to order with id: " + id);
        }
        Resource resource = fileStorageService.loadAsResource(order.getStoredFilePath());
        String contentType = fileStorageService.detectContentType(order.getStoredFilePath());
        String downloadName = (order.getOriginalFileName() != null && !order.getOriginalFileName().isBlank())
                ? order.getOriginalFileName()
                : "order-" + id + "-file";
        return new OrderFileDownload(downloadName, resource, contentType);
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderResponse> getSortedQueue() {
        LocalDateTime now = LocalDateTime.now(clock);
        return orderRepository.findByStatus(OrderStatus.PENDING).stream()
                .map(order -> buildOrderResponse(order, now))
                .sorted(PURE_SJF_ORDER)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderResponse> getOrdersByStatus(OrderStatus status) {
        LocalDateTime now = LocalDateTime.now(clock);
        return orderRepository.findByStatus(status).stream()
                .map(order -> buildOrderResponse(order, now))
                .toList();
    }

    @Override
    @Transactional
    public OrderResponse startOrder(Long id) {
        return startOrder(id, null);
    }

    @Override
    @Transactional
    public OrderResponse startOrder(Long id, String staffId) {
        Order order = findOrderOrThrow(id);
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new IllegalStateException("Only PENDING orders can be started.");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        order.setStatus(OrderStatus.IN_PROGRESS);
        order.setStartedAt(now);
        if (staffId != null && !staffId.isBlank()) {
            order.setStartedBy(staffId.trim());
        }
        return buildOrderResponse(orderRepository.save(order), now);
    }

    @Override
    @Transactional
    public OrderResponse completeOrder(Long id) {
        return completeOrder(id, null);
    }

    @Override
    @Transactional
    public OrderResponse completeOrder(Long id, String staffId) {
        Order order = findOrderOrThrow(id);
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new IllegalStateException("Cancelled orders cannot be completed.");
        }
        if (order.getStatus() == OrderStatus.COMPLETED
                || order.getStatus() == OrderStatus.PICKED_UP
                || order.getStatus() == OrderStatus.FAILED_PICKUP) {
            throw new IllegalStateException("Order is already completed.");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        if (order.getStartedAt() == null) {
            order.setStartedAt(now);
            if (staffId != null && !staffId.isBlank()) {
                order.setStartedBy(staffId.trim());
            }
        }
        order.setStatus(OrderStatus.COMPLETED);
        order.setCompletedAt(now);
        if (staffId != null && !staffId.isBlank()) {
            order.setCompletedBy(staffId.trim());
        }
        return buildOrderResponse(orderRepository.save(order), now);
    }

    @Override
    @Transactional
    public OrderResponse cancelOrder(Long id) {
        return cancelOrder(id, null);
    }

    @Override
    @Transactional
    public OrderResponse cancelOrder(Long id, String staffId) {
        Order order = findOrderOrThrow(id);
        if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.IN_PROGRESS) {
            throw new IllegalStateException("Only PENDING or IN_PROGRESS orders can be cancelled.");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        order.setStatus(OrderStatus.CANCELLED);
        if (staffId != null && !staffId.isBlank()) {
            order.setCancelledBy(staffId.trim());
        }
        return buildOrderResponse(orderRepository.save(order), now);
    }

    @Override
    @Transactional
    public OrderResponse pickupOrder(Long id) {
        return pickupOrder(id, null);
    }

    @Override
    @Transactional
    public OrderResponse pickupOrder(Long id, String staffId) {
        Order order = findOrderOrThrow(id);
        if (order.getStatus() != OrderStatus.COMPLETED) {
            throw new IllegalStateException("Only COMPLETED orders can be marked as picked up.");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        order.setStatus(OrderStatus.PICKED_UP);
        order.setPickedUpAt(clock.instant());
        if (staffId != null && !staffId.isBlank()) {
            order.setPickedUpBy(staffId.trim());
        }
        return buildOrderResponse(orderRepository.save(order), now);
    }

    @Override
    @Transactional
    public OrderResponse markFailedPickup(Long id, String staffId) {
        Order order = findOrderOrThrow(id);
        if (order.getStatus() != OrderStatus.COMPLETED) {
            throw new IllegalStateException("Only COMPLETED orders can be marked as failed pickup.");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        order.setStatus(OrderStatus.FAILED_PICKUP);
        order.setFailedPickupAt(clock.instant());
        if (staffId != null && !staffId.isBlank()) {
            order.setFailedPickupBy(staffId.trim());
        }
        return buildOrderResponse(orderRepository.save(order), now);
    }

    @Override
    @Transactional
    public OrderResponse updateQuote(Long id, OrderQuoteRequest request) {
        if (request == null || request.quotedPricePhp() == null) {
            throw new IllegalArgumentException("Quoted price is required.");
        }
        Order order = findOrderOrThrow(id);
        if (request.burstTimeMinutes() != null) {
            if (order.getStatus() != OrderStatus.PENDING) {
                throw new IllegalStateException("Burst time can only be adjusted while the order is PENDING.");
            }
            order.setEstimatedPrepTime(request.burstTimeMinutes());
        }
        order.setPrice(request.quotedPricePhp().setScale(2, RoundingMode.HALF_UP));
        return buildOrderResponse(orderRepository.save(order), LocalDateTime.now(clock));
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderResponse> getArchivedOrders() {
        LocalDateTime now = LocalDateTime.now(clock);
        ZoneId zone = clock.getZone();
        return orderRepository.findByStatusIn(
                        List.of(OrderStatus.PICKED_UP, OrderStatus.FAILED_PICKUP, OrderStatus.CANCELLED)).stream()
                .sorted(Comparator
                        .comparing((Order o) -> resolveActivityTimestamp(o, zone), Comparator.reverseOrder())
                        .thenComparing(Order::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(order -> buildOrderResponse(order, now))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public QueueMetricsResponse getMetrics() {
        long pending = orderRepository.countByStatus(OrderStatus.PENDING);
        long inProgress = orderRepository.countByStatus(OrderStatus.IN_PROGRESS);
        List<Order> completedOrders = orderRepository.findByStatus(OrderStatus.COMPLETED);
        List<Order> pickedUpOrders = orderRepository.findByStatus(OrderStatus.PICKED_UP);

        List<Order> finishedOrders = new ArrayList<>(completedOrders.size() + pickedUpOrders.size());
        finishedOrders.addAll(completedOrders);
        finishedOrders.addAll(pickedUpOrders);

        double avgWaitSeconds = finishedOrders.stream()
                .filter(o -> o.getStartedAt() != null)
                .mapToLong(o -> Math.max(0L, ChronoUnit.SECONDS.between(o.getCreatedAt(), o.getStartedAt())))
                .average()
                .orElse(0.0);

        double avgTurnaroundSeconds = finishedOrders.stream()
                .filter(o -> o.getCompletedAt() != null)
                .mapToLong(o -> Math.max(0L, ChronoUnit.SECONDS.between(o.getCreatedAt(), o.getCompletedAt())))
                .average()
                .orElse(0.0);

        BigDecimal collectedRevenuePhp = pickedUpOrders.stream()
                .map(Order::getPrice)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalRevenuePhp = finishedOrders.stream()
                .map(Order::getPrice)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        return new QueueMetricsResponse(
                pending,
                inProgress,
                completedOrders.size(),
                pickedUpOrders.size(),
                roundTwoDecimals(avgWaitSeconds / 60.0),
                roundTwoDecimals(avgTurnaroundSeconds / 60.0),
                roundTwoDecimals(avgWaitSeconds),
                roundTwoDecimals(avgTurnaroundSeconds),
                collectedRevenuePhp,
                totalRevenuePhp
        );
    }

    private static Instant resolveActivityTimestamp(Order order, ZoneId zone) {
        if (order.getFailedPickupAt() != null) {
            return order.getFailedPickupAt();
        }
        if (order.getPickedUpAt() != null) {
            return order.getPickedUpAt();
        }
        LocalDateTime local = order.getCompletedAt() != null
                ? order.getCompletedAt()
                : (order.getStartedAt() != null ? order.getStartedAt() : order.getCreatedAt());
        return local != null ? local.atZone(zone).toInstant() : Instant.EPOCH;
    }

    private static double roundTwoDecimals(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    private Order findOrderOrThrow(Long id) {
        return orderRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Order not found with id: " + id));
    }

    private OrderResponse buildOrderResponse(Order order, LocalDateTime now) {
        LocalDateTime createdAt = order.getCreatedAt();
        LocalDateTime endPoint = (order.getStartedAt() != null) ? order.getStartedAt() : now;
        long waitingSeconds = (createdAt != null && endPoint != null)
                ? Math.max(0, ChronoUnit.SECONDS.between(createdAt, endPoint))
                : 0L;
        double burstScore = order.getEstimatedPrepTime() != null ? order.getEstimatedPrepTime() : 0.0;
        // Pure non-preemptive SJF: priority never drifts with time. Keep the legacy
        // DTO field populated with the upfront burst time for client compatibility.
        return orderMapper.mapToOrderResponse(order, waitingSeconds, burstScore);
    }
}