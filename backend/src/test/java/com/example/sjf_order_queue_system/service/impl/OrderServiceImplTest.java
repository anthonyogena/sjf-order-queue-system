package com.example.sjf_order_queue_system.service.impl;

import com.example.sjf_order_queue_system.dto.OrderRequest;
import com.example.sjf_order_queue_system.dto.OrderResponse;
import com.example.sjf_order_queue_system.dto.QueueMetricsResponse;
import com.example.sjf_order_queue_system.entity.Order;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;
import com.example.sjf_order_queue_system.mapper.OrderMapper;
import com.example.sjf_order_queue_system.repository.OrderRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceImplTest {

    @Mock
    private OrderRepository orderRepository;

    private OrderServiceImpl orderService;

    private final ZoneId zone = ZoneId.systemDefault();
    private final Instant fixedInstant = Instant.parse("2026-11-14T04:00:00Z");
    private final Clock fixedClock = Clock.fixed(fixedInstant, zone);

    @BeforeEach
    void setUp() {
        OrderMapper orderMapper = new OrderMapper();
        orderService = new OrderServiceImpl(orderRepository, orderMapper, fixedClock);
    }

    @Test
    void getSortedQueue_OrdersByShortestPrepTimeFirst_WhenArrivedTogether() {
        LocalDateTime now = LocalDateTime.now(fixedClock);

        Order longOrder = Order.builder()
                .id(1L).customerName("Alice")
                .orderItems(List.of("1x Ribeye Steak", "1x Mashed Potatoes"))
                .estimatedPrepTime(15)
                .status(OrderStatus.PENDING).createdAt(now).build();

        Order shortOrder = Order.builder()
                .id(2L).customerName("Bob")
                .orderItems(List.of("1x Iced Latte"))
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
                .orderItems(List.of("1x Club Sandwich"))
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
                List.of("  2x Iced Latte  ", " 1x Pasta "),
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
        assertEquals(List.of("2x Iced Latte", "1x Pasta"), response.orderItems());
        assertEquals(OrderStatus.PENDING, response.status());
        assertEquals(4.0, response.priorityScore());
    }

    @Test
    void cancelOrder_SetsStatusCancelled_WhenOrderIsPending() {
        Order pending = Order.builder()
                .id(5L).customerName("Ana")
                .orderItems(List.of("1x Tea"))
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
    void cancelOrder_ThrowsConflict_WhenOrderIsNotPending() {
        Order inProgress = Order.builder()
                .id(1L).customerName("Alice")
                .orderItems(List.of("1x Club Sandwich"))
                .estimatedPrepTime(5)
                .status(OrderStatus.IN_PROGRESS)
                .createdAt(LocalDateTime.now(fixedClock))
                .build();
        when(orderRepository.findById(1L)).thenReturn(Optional.of(inProgress));

        assertThrows(IllegalStateException.class, () -> orderService.cancelOrder(1L));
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
                .orderItems(List.of("1x Soup"))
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
}