package com.example.sjf_order_queue_system.service.impl;

import com.example.sjf_order_queue_system.dto.CheckoutItemRequest;
import com.example.sjf_order_queue_system.dto.CheckoutRequest;
import com.example.sjf_order_queue_system.dto.CheckoutResponse;
import com.example.sjf_order_queue_system.dto.OrderRequest;
import com.example.sjf_order_queue_system.dto.OrderResponse;
import com.example.sjf_order_queue_system.dto.QueueMetricsResponse;
import com.example.sjf_order_queue_system.entity.Order;
import com.example.sjf_order_queue_system.entity.enums.JobCategory;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;
import com.example.sjf_order_queue_system.mapper.OrderMapper;
import com.example.sjf_order_queue_system.repository.OrderRepository;
import com.example.sjf_order_queue_system.service.FileStorageService;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceImplTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private FileStorageService fileStorageService;

    private OrderServiceImpl orderService;

    private final ZoneId zone = ZoneId.systemDefault();
    private final Instant fixedInstant = Instant.parse("2026-11-14T04:00:00Z");
    private final Clock fixedClock = Clock.fixed(fixedInstant, zone);

    @BeforeEach
    void setUp() {
        OrderMapper orderMapper = new OrderMapper();
        orderService = new OrderServiceImpl(orderRepository, orderMapper, fileStorageService, fixedClock);
    }

    @Test
    void getSortedQueue_OrdersByShortestPrepTimeFirst_WhenArrivedTogether() {
        LocalDateTime now = LocalDateTime.now(fixedClock);

        Order longOrder = Order.builder()
                .id(1L).customerName("Alice")
                .orderItems(List.of("1x PLA Prototype Bracket (3D Print)", "1x Lab Handout.pdf (Document Print)"))
                .estimatedPrepTime(15)
                .status(OrderStatus.PENDING).createdAt(now).build();

        Order shortOrder = Order.builder()
                .id(2L).customerName("Bob")
                .orderItems(List.of("1x Glossy Photo Batch (Photo Batch)"))
                .estimatedPrepTime(3)
                .status(OrderStatus.PENDING).createdAt(now).build();

        when(orderRepository.findByStatus(OrderStatus.PENDING))
                .thenReturn(List.of(longOrder, shortOrder));

        List<OrderResponse> queue = orderService.getSortedQueue();

        assertEquals(2, queue.size());
        assertEquals("Bob", queue.get(0).customerName());
        assertEquals("Alice", queue.get(1).customerName());
    }

    @Test
    void getSortedQueue_DoesNotAgeLongJobsAheadOfShorterJobs() {
        LocalDateTime now = LocalDateTime.now(fixedClock);

        Order agedLongJob = Order.builder()
                .id(1L).customerName("Aged 3D Print")
                .orderItems(List.of("1x Large 3D Print"))
                .estimatedPrepTime(90)
                .status(OrderStatus.PENDING).createdAt(now.minusMinutes(180)).build();

        Order freshShortJob = Order.builder()
                .id(2L).customerName("Fresh Handout")
                .orderItems(List.of("1x Handout Print"))
                .estimatedPrepTime(1)
                .status(OrderStatus.PENDING).createdAt(now).build();

        when(orderRepository.findByStatus(OrderStatus.PENDING))
                .thenReturn(List.of(agedLongJob, freshShortJob));

        List<OrderResponse> queue = orderService.getSortedQueue();

        assertEquals("Fresh Handout", queue.get(0).customerName());
        assertEquals(1.0, queue.get(0).priorityScore());
        assertEquals("Aged 3D Print", queue.get(1).customerName());
        assertEquals(90.0, queue.get(1).priorityScore());
    }

    @Test
    void getSortedQueue_BreaksEqualBurstTiesByArrivalThenId() {
        LocalDateTime now = LocalDateTime.now(fixedClock);

        Order laterSameTime = Order.builder()
                .id(3L).customerName("Third")
                .orderItems(List.of("1x Print"))
                .estimatedPrepTime(5)
                .status(OrderStatus.PENDING).createdAt(now).build();

        Order earliest = Order.builder()
                .id(1L).customerName("First")
                .orderItems(List.of("1x Print"))
                .estimatedPrepTime(5)
                .status(OrderStatus.PENDING).createdAt(now.minusMinutes(2)).build();

        Order sameTimeLowerId = Order.builder()
                .id(2L).customerName("Second")
                .orderItems(List.of("1x Print"))
                .estimatedPrepTime(5)
                .status(OrderStatus.PENDING).createdAt(now).build();

        when(orderRepository.findByStatus(OrderStatus.PENDING))
                .thenReturn(List.of(laterSameTime, earliest, sameTimeLowerId));

        List<OrderResponse> queue = orderService.getSortedQueue();

        assertEquals(List.of("First", "Second", "Third"),
                queue.stream().map(OrderResponse::customerName).toList());
    }

    @Test
    void startOrder_ThrowsConflict_WhenOrderIsAlreadyInProgress() {
        Order inProgressOrder = Order.builder()
                .id(1L).customerName("Alice")
                .orderItems(List.of("1x Aluminum Bracket (CNC Milling)"))
                .estimatedPrepTime(5)
                .status(OrderStatus.IN_PROGRESS).createdAt(LocalDateTime.now(fixedClock)).build();

        when(orderRepository.findById(1L)).thenReturn(Optional.of(inProgressOrder));

        assertThrows(IllegalStateException.class, () -> orderService.startOrder(1L));
    }

    @Test
    void startOrder_ThrowsNotFound_WhenIdDoesNotExist() {
        when(orderRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class, () -> orderService.startOrder(99L));
    }

    @Test
    void createOrder_TrimsFieldsAndSetsPending() {
        OrderRequest request = new OrderRequest(
                "  Juan Dela Cruz  ",
                List.of("  2x Lab Report.pdf (Document Print)  ", " 1x Photo Proofs (Photo Batch) "),
                4
        );
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order saved = invocation.getArgument(0);
            saved.setId(10L);
            return saved;
        });

        OrderResponse response = orderService.createOrder(request);

        assertEquals(10L, response.id());
        assertEquals("Juan Dela Cruz", response.customerName());
        assertEquals(List.of("2x Lab Report.pdf (Document Print)", "1x Photo Proofs (Photo Batch)"), response.orderItems());
        assertEquals(OrderStatus.PENDING, response.status());
        assertEquals(4.0, response.priorityScore());
    }

    @Test
    void cancelOrder_SetsStatusCancelled_WhenOrderIsPending() {
        Order pending = Order.builder()
                .id(5L).customerName("Ana")
                .orderItems(List.of("1x Handout.pdf (Document Print)"))
                .estimatedPrepTime(2)
                .status(OrderStatus.PENDING)
                .createdAt(LocalDateTime.now(fixedClock))
                .build();
        when(orderRepository.findById(5L)).thenReturn(Optional.of(pending));
        when(orderRepository.save(pending)).thenReturn(pending);

        OrderResponse response = orderService.cancelOrder(5L);

        assertEquals(OrderStatus.CANCELLED, response.status());
        assertEquals("Ana", response.customerName());
    }

    @Test
    void cancelOrder_SetsStatusCancelled_WhenOrderIsInProgress() {
        Order inProgress = Order.builder()
                .id(1L).customerName("Alice")
                .orderItems(List.of("1x Aluminum Bracket (CNC Milling)"))
                .estimatedPrepTime(5)
                .status(OrderStatus.IN_PROGRESS)
                .createdAt(LocalDateTime.now(fixedClock))
                .build();
        when(orderRepository.findById(1L)).thenReturn(Optional.of(inProgress));
        when(orderRepository.save(inProgress)).thenReturn(inProgress);

        OrderResponse response = orderService.cancelOrder(1L, "TECH-02");

        assertEquals(OrderStatus.CANCELLED, response.status());
        assertEquals("TECH-02", response.cancelledBy());
    }

    @Test
    void cancelOrder_ThrowsConflict_WhenOrderIsCompletedOrPickedUp() {
        Order completed = Order.builder()
                .id(10L).customerName("Alice")
                .orderItems(List.of("1x Aluminum Bracket (CNC Milling)"))
                .estimatedPrepTime(5)
                .status(OrderStatus.COMPLETED)
                .createdAt(LocalDateTime.now(fixedClock))
                .build();
        when(orderRepository.findById(10L)).thenReturn(Optional.of(completed));

        assertThrows(IllegalStateException.class, () -> orderService.cancelOrder(10L));

        Order pickedUp = Order.builder()
                .id(11L).customerName("Bob")
                .orderItems(List.of("1x Handout"))
                .estimatedPrepTime(1)
                .status(OrderStatus.PICKED_UP)
                .createdAt(LocalDateTime.now(fixedClock))
                .build();
        when(orderRepository.findById(11L)).thenReturn(Optional.of(pickedUp));

        assertThrows(IllegalStateException.class, () -> orderService.cancelOrder(11L));
    }

    @Test
    void cancelOrder_ThrowsNotFound_WhenIdDoesNotExist() {
        when(orderRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class, () -> orderService.cancelOrder(99L));
    }

    @Test
    void completeOrder_ThrowsConflict_WhenOrderIsCancelled() {
        Order cancelled = Order.builder()
                .id(3L).customerName("Ben")
                .orderItems(List.of("1x Gear Mount (3D Print)"))
                .estimatedPrepTime(6)
                .status(OrderStatus.CANCELLED)
                .createdAt(LocalDateTime.now(fixedClock))
                .build();
        when(orderRepository.findById(3L)).thenReturn(Optional.of(cancelled));

        assertThrows(IllegalStateException.class, () -> orderService.completeOrder(3L));
    }

    @Test
    void getMetrics_ComputesAverageWaitAndTurnaroundMinutes() {
        LocalDateTime base = LocalDateTime.now(fixedClock);
        Order first = Order.builder()
                .id(1L).customerName("A").orderItems(List.of("1x A"))
                .estimatedPrepTime(2).status(OrderStatus.COMPLETED)
                .createdAt(base.minusMinutes(10))
                .startedAt(base.minusMinutes(8))
                .completedAt(base)
                .build();
        Order second = Order.builder()
                .id(2L).customerName("B").orderItems(List.of("1x B"))
                .estimatedPrepTime(3).status(OrderStatus.COMPLETED)
                .createdAt(base.minusMinutes(16))
                .startedAt(base.minusMinutes(12))
                .completedAt(base)
                .build();
        when(orderRepository.countByStatus(OrderStatus.PENDING)).thenReturn(4L);
        when(orderRepository.countByStatus(OrderStatus.IN_PROGRESS)).thenReturn(2L);
        when(orderRepository.findByStatus(OrderStatus.COMPLETED)).thenReturn(List.of(first, second));

        QueueMetricsResponse metrics = orderService.getMetrics();

        assertEquals(4L, metrics.pendingCount());
        assertEquals(2L, metrics.inProgressCount());
        assertEquals(2L, metrics.completedCount());
        assertEquals(3.0, metrics.averageWaitMinutes(), 0.001);
        assertEquals(13.0, metrics.averageTurnaroundMinutes(), 0.001);
    }

    @Test
    void getMetrics_IgnoresCompletedOrdersWithoutCompletedAt() {
        LocalDateTime base = LocalDateTime.now(fixedClock);
        Order missing = Order.builder()
                .id(3L).customerName("C").orderItems(List.of("1x C"))
                .estimatedPrepTime(2).status(OrderStatus.COMPLETED)
                .createdAt(base.minusMinutes(5))
                .build();
        when(orderRepository.findByStatus(OrderStatus.COMPLETED)).thenReturn(List.of(missing));

        QueueMetricsResponse metrics = orderService.getMetrics();

        assertEquals(0.0, metrics.averageTurnaroundMinutes(), 0.001);
    }

    @Test
    void lifecycleActions_RecordStaffAttributionWhenProvided() {
        LocalDateTime now = LocalDateTime.now(fixedClock);
        Order order = Order.builder()
                .id(7L).customerName("Maya")
                .orderItems(List.of("1x Bracket"))
                .estimatedPrepTime(15)
                .status(OrderStatus.PENDING)
                .createdAt(now.minusMinutes(5))
                .build();
        when(orderRepository.findById(7L)).thenReturn(Optional.of(order));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse started = orderService.startOrder(7L, "  TECH-01  ");
        assertEquals("TECH-01", started.startedBy());

        OrderResponse completed = orderService.completeOrder(7L, "TECH-02");
        assertEquals("TECH-01", completed.startedBy());
        assertEquals("TECH-02", completed.completedBy());

        Order cancellable = Order.builder()
                .id(8L).customerName("Leo")
                .orderItems(List.of("1x Handout"))
                .estimatedPrepTime(2)
                .status(OrderStatus.PENDING)
                .createdAt(now)
                .build();
        when(orderRepository.findById(8L)).thenReturn(Optional.of(cancellable));

        OrderResponse cancelled = orderService.cancelOrder(8L, "TECH-03");
        assertEquals("TECH-03", cancelled.cancelledBy());
    }

    @Test
    void checkout_SplitsMultiItemOrderAndComputesPureSjfPositions() {
        AtomicLong seq = new AtomicLong(1L);
        when(orderRepository.saveAll(anyList())).thenAnswer(inv -> {
            List<Order> items = inv.getArgument(0);
            for (Order item : items) {
                if (item.getId() == null) {
                    item.setId(seq.getAndIncrement());
                }
            }
            return items;
        });
        when(orderRepository.findByStatus(OrderStatus.PENDING)).thenReturn(List.of());

        CheckoutRequest request = new CheckoutRequest(
                "   ",
                List.of(
                        new CheckoutItemRequest("gear.stl", JobCategory.THREE_D_PRINT, "PLA · 40g · Standard", 40, new BigDecimal("370.00"), null),
                        new CheckoutItemRequest("notes.pdf", JobCategory.DOCUMENT_PRINT, "8 pages × 1 copy · B&W · A4", 1, new BigDecimal("24.00"), null)
                )
        );

        CheckoutResponse response = orderService.checkout(request, List.of());

        assertEquals("BATCH-101", response.batchCode());
        assertEquals("Station Guest", response.customerName());
        assertEquals(new BigDecimal("394.00"), response.totalPrice());
        assertEquals(41, response.totalEstimatedMinutes());
        assertEquals(2, response.tickets().size());
        // 40-min 3D print is queued at #2 behind the 1-min PDF at #1
        assertEquals(2, response.tickets().get(0).queuePosition());
        assertEquals(1, response.tickets().get(1).queuePosition());
        assertEquals("BATCH-101", response.tickets().get(0).order().batchCode());
        assertEquals("BATCH-101", response.tickets().get(1).order().batchCode());
    }

    @Test
    void pickupOrder_SetsPickedUpAtAndBy_AndRejectsNonCompleted() {
        LocalDateTime now = LocalDateTime.now(fixedClock);
        Order completed = Order.builder()
                .id(15L).customerName("Maya")
                .orderItems(List.of("notes.pdf (Document Print)"))
                .estimatedPrepTime(2)
                .price(new BigDecimal("30.00"))
                .status(OrderStatus.COMPLETED)
                .createdAt(now.minusMinutes(10))
                .startedAt(now.minusMinutes(8))
                .completedAt(now.minusMinutes(6))
                .build();
        when(orderRepository.findById(15L)).thenReturn(Optional.of(completed));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse pickedUp = orderService.pickupOrder(15L, "TECH-04");
        assertEquals(OrderStatus.PICKED_UP, pickedUp.status());
        assertEquals(fixedInstant, pickedUp.pickedUpAt());
        assertEquals("TECH-04", pickedUp.pickedUpBy());

        Order pending = Order.builder()
                .id(16L).customerName("Dan")
                .orderItems(List.of("part.stl (3D Print)"))
                .estimatedPrepTime(45)
                .status(OrderStatus.PENDING)
                .createdAt(now)
                .build();
        when(orderRepository.findById(16L)).thenReturn(Optional.of(pending));
        assertThrows(IllegalStateException.class, () -> orderService.pickupOrder(16L, "TECH-04"));
    }

    @Test
    void getMetrics_IncludesPickedUpOrdersAndCollectedRevenueExcludingCancelled() {
        LocalDateTime base = LocalDateTime.now(fixedClock);
        Order completed = Order.builder()
                .id(1L).customerName("A").orderItems(List.of("1x A"))
                .estimatedPrepTime(2).price(new BigDecimal("50.00"))
                .status(OrderStatus.COMPLETED)
                .createdAt(base.minusMinutes(10))
                .startedAt(base.minusMinutes(8))
                .completedAt(base)
                .build();
        Order pickedUp = Order.builder()
                .id(2L).customerName("B").orderItems(List.of("1x B"))
                .estimatedPrepTime(4).price(new BigDecimal("150.00"))
                .status(OrderStatus.PICKED_UP)
                .createdAt(base.minusMinutes(16))
                .startedAt(base.minusMinutes(12))
                .completedAt(base)
                .pickedUpAt(fixedInstant)
                .build();
        when(orderRepository.countByStatus(OrderStatus.PENDING)).thenReturn(1L);
        when(orderRepository.countByStatus(OrderStatus.IN_PROGRESS)).thenReturn(1L);
        when(orderRepository.findByStatus(OrderStatus.COMPLETED)).thenReturn(List.of(completed));
        when(orderRepository.findByStatus(OrderStatus.PICKED_UP)).thenReturn(List.of(pickedUp));

        QueueMetricsResponse metrics = orderService.getMetrics();

        assertEquals(1L, metrics.pendingCount());
        assertEquals(1L, metrics.inProgressCount());
        assertEquals(1L, metrics.completedCount());
        assertEquals(1L, metrics.pickedUpCount());
        assertEquals(180.0, metrics.averageWaitingTimeSeconds(), 0.001);
        assertEquals(780.0, metrics.averageTurnaroundTimeSeconds(), 0.001);
        assertEquals(new BigDecimal("150.00"), metrics.collectedRevenuePhp());
        assertEquals(new BigDecimal("200.00"), metrics.totalRevenuePhp());
    }

    @Test
    void pickupOrder_HandlesLegacyOrderWithNullOptionalFieldsAndNullStaffId() {
        LocalDateTime now = LocalDateTime.now(fixedClock);
        Order legacyCompleted = Order.builder()
                .id(44L)
                .customerName("Legacy Student")
                .orderItems(null)
                .estimatedPrepTime(5)
                .status(OrderStatus.COMPLETED)
                .createdAt(now.minusMinutes(12))
                .startedAt(now.minusMinutes(10))
                .completedAt(now.minusMinutes(5))
                .price(null)
                .category(null)
                .specsSummary(null)
                .batchCode(null)
                .originalFileName(null)
                .storedFilePath(null)
                .build();
        when(orderRepository.findById(44L)).thenReturn(Optional.of(legacyCompleted));
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderResponse response = orderService.pickupOrder(44L, null);

        assertEquals(OrderStatus.PICKED_UP, response.status());
        assertNull(response.price());
        assertNull(response.category());
        assertNull(response.pickedUpBy());
        assertEquals(List.of(), response.orderItems());
        assertFalse(response.hasFile());
    }
}