package com.example.sjf_order_queue_system.controller;

import com.example.sjf_order_queue_system.entity.Order;
import com.example.sjf_order_queue_system.entity.enums.JobCategory;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;
import com.example.sjf_order_queue_system.exception.GlobalExceptionHandler;
import com.example.sjf_order_queue_system.mapper.OrderMapper;
import com.example.sjf_order_queue_system.repository.OrderRepository;
import com.example.sjf_order_queue_system.security.StaffAuthFilter;
import com.example.sjf_order_queue_system.service.FileStorageService;
import com.example.sjf_order_queue_system.service.StaffAuthService;
import com.example.sjf_order_queue_system.service.impl.OrderServiceImpl;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class PickupAndArchiveMockMvcTest {

    @TempDir
    Path uploadDir;

    @Mock
    private OrderRepository orderRepository;

    private MockMvc mockMvc;
    private ObjectMapper objectMapper;
    private Map<Long, Order> store;
    private Clock fixedClock;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        store = new ConcurrentHashMap<>();
        fixedClock = Clock.fixed(Instant.parse("2026-12-05T15:00:00Z"), ZoneOffset.UTC);

        lenient().when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order order = inv.getArgument(0);
            store.put(order.getId(), order);
            return order;
        });
        lenient().when(orderRepository.findById(anyLong())).thenAnswer(inv ->
                Optional.ofNullable(store.get(inv.getArgument(0)))
        );
        lenient().when(orderRepository.findByStatus(any(OrderStatus.class))).thenAnswer(inv -> {
            OrderStatus status = inv.getArgument(0);
            return store.values().stream().filter(o -> o.getStatus() == status).toList();
        });
        lenient().when(orderRepository.findByStatusIn(anyCollection())).thenAnswer(inv -> {
            Collection<OrderStatus> statuses = inv.getArgument(0);
            return store.values().stream().filter(o -> statuses.contains(o.getStatus())).toList();
        });
        lenient().when(orderRepository.countByStatus(any(OrderStatus.class))).thenAnswer(inv -> {
            OrderStatus status = inv.getArgument(0);
            return store.values().stream().filter(o -> o.getStatus() == status).count();
        });

        OrderServiceImpl orderService = new OrderServiceImpl(
                orderRepository,
                new OrderMapper(),
                new FileStorageService(uploadDir),
                fixedClock
        );
        StaffAuthService staffAuthService = new StaffAuthService(
                fixedClock,
                "printforge-staff-2026",
                "test-secret-2026",
                12
        );
        StaffAuthFilter staffAuthFilter = new StaffAuthFilter(staffAuthService, objectMapper);
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

        mockMvc = MockMvcBuilders
                .standaloneSetup(
                        new StaffAuthController(staffAuthService),
                        new OrderController(orderService, objectMapper, validator)
                )
                .setControllerAdvice(new GlobalExceptionHandler())
                .addFilters(staffAuthFilter)
                .build();
    }

    @Test
    void pickupArchiveQueueAndMetrics_BehaveAccordingToSpec() throws Exception {
        LocalDateTime now = LocalDateTime.ofInstant(fixedClock.instant(), ZoneOffset.UTC);

        store.put(1L, Order.builder()
                .id(1L).customerName("Pending Guy")
                .orderItems(List.of("sheet.pdf (Document Print)"))
                .category(JobCategory.DOCUMENT_PRINT)
                .estimatedPrepTime(2).price(new BigDecimal("30.00"))
                .status(OrderStatus.PENDING).createdAt(now.minusMinutes(5)).build());

        store.put(2L, Order.builder()
                .id(2L).customerName("Running Guy")
                .orderItems(List.of("part.stl (3D Print)"))
                .category(JobCategory.THREE_D_PRINT)
                .estimatedPrepTime(40).price(new BigDecimal("370.00"))
                .status(OrderStatus.IN_PROGRESS).createdAt(now.minusMinutes(10))
                .startedAt(now.minusMinutes(8)).build());

        store.put(3L, Order.builder()
                .id(3L).customerName("Ready Maya")
                .orderItems(List.of("thesis.pdf (Document Print)"))
                .category(JobCategory.DOCUMENT_PRINT)
                .specsSummary("10 pages × 1 copy · Colored · A4")
                .estimatedPrepTime(2).price(new BigDecimal("100.00"))
                .status(OrderStatus.COMPLETED).createdAt(now.minusMinutes(20))
                .startedAt(now.minusMinutes(18)).completedAt(now.minusMinutes(14)).build());

        store.put(4L, Order.builder()
                .id(4L).customerName("Cancelled Leo")
                .orderItems(List.of("bad.gcode (CNC Milling)"))
                .category(JobCategory.CNC_MILLING)
                .estimatedPrepTime(45).price(new BigDecimal("280.00"))
                .status(OrderStatus.CANCELLED).createdAt(now.minusMinutes(30)).build());

        // 1. Unauthenticated pickup -> 401
        mockMvc.perform(patch("/api/orders/3/pickup"))
                .andExpect(status().isUnauthorized());

        MvcResult loginResult = mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"TECH-09\",\"passcode\":\"printforge-staff-2026\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String token = objectMapper.readTree(loginResult.getResponse().getContentAsString()).get("token").asText();

        // 2. Pickup on PENDING / IN_PROGRESS -> 409 Conflict
        mockMvc.perform(patch("/api/orders/1/pickup").header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict());
        mockMvc.perform(patch("/api/orders/2/pickup").header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict());

        // 3. Pickup on COMPLETED -> 200 OK with PICKED_UP + pickedUpAt + pickedUpBy
        mockMvc.perform(patch("/api/orders/3/pickup").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PICKED_UP"))
                .andExpect(jsonPath("$.pickedUpBy").value("TECH-09"))
                .andExpect(jsonPath("$.pickedUpAt").isNotEmpty());

        // 4. Queue excludes PICKED_UP and CANCELLED
        mockMvc.perform(get("/api/orders/queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(1));

        // 5. Archive returns PICKED_UP (most recent) then CANCELLED
        mockMvc.perform(get("/api/orders/archive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(3))
                .andExpect(jsonPath("$[0].status").value("PICKED_UP"))
                .andExpect(jsonPath("$[1].id").value(4))
                .andExpect(jsonPath("$[1].status").value("CANCELLED"));

        // 6. Metrics include PICKED_UP wait/TAT and collected revenue excluding CANCELLED
        mockMvc.perform(get("/api/orders/metrics"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingCount").value(1))
                .andExpect(jsonPath("$.inProgressCount").value(1))
                .andExpect(jsonPath("$.completedCount").value(0))
                .andExpect(jsonPath("$.pickedUpCount").value(1))
                .andExpect(jsonPath("$.averageWaitingTimeSeconds").value(120.0))
                .andExpect(jsonPath("$.averageTurnaroundTimeSeconds").value(360.0))
                .andExpect(jsonPath("$.collectedRevenuePhp").value(100.00));
    }

    @Test
    void pickup_SucceedsOnLegacyCompletedOrderWithNullOptionalColumns() throws Exception {
        LocalDateTime now = LocalDateTime.ofInstant(fixedClock.instant(), ZoneOffset.UTC);

        store.put(99L, Order.builder()
                .id(99L)
                .customerName("Station Guest")
                .orderItems(List.of("Standard Lab Sheet (Document Print)"))
                .estimatedPrepTime(1)
                .status(OrderStatus.COMPLETED)
                .createdAt(now.minusMinutes(8))
                .startedAt(now.minusMinutes(7))
                .completedAt(now.minusMinutes(6))
                .price(null)
                .category(null)
                .specsSummary(null)
                .batchCode(null)
                .originalFileName(null)
                .storedFilePath(null)
                .startedBy(null)
                .completedBy(null)
                .build());

        MvcResult loginResult = mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"TECH-01\",\"passcode\":\"printforge-staff-2026\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String token = objectMapper.readTree(loginResult.getResponse().getContentAsString()).get("token").asText();

        mockMvc.perform(patch("/api/orders/99/pickup").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(99))
                .andExpect(jsonPath("$.status").value("PICKED_UP"))
                .andExpect(jsonPath("$.pickedUpBy").value("TECH-01"))
                .andExpect(jsonPath("$.price").doesNotExist());
    }

    @Test
    void cancel_AllowsPendingAndInProgressWithStaffAuth_AndRejectsUnauthenticatedOrCompleted() throws Exception {
        LocalDateTime now = LocalDateTime.ofInstant(fixedClock.instant(), ZoneOffset.UTC);

        store.put(10L, Order.builder()
                .id(10L).customerName("Pending Student")
                .orderItems(List.of("notes.pdf (Document Print)"))
                .category(JobCategory.DOCUMENT_PRINT)
                .estimatedPrepTime(2).price(new BigDecimal("30.00"))
                .status(OrderStatus.PENDING).createdAt(now.minusMinutes(5)).build());

        store.put(11L, Order.builder()
                .id(11L).customerName("Running Student")
                .orderItems(List.of("bracket.stl (3D Print)"))
                .category(JobCategory.THREE_D_PRINT)
                .estimatedPrepTime(45).price(new BigDecimal("410.00"))
                .status(OrderStatus.IN_PROGRESS).createdAt(now.minusMinutes(10))
                .startedAt(now.minusMinutes(8)).build());

        store.put(12L, Order.builder()
                .id(12L).customerName("Completed Student")
                .orderItems(List.of("photos.jpg (Photo Batch)"))
                .category(JobCategory.PHOTO_BATCH)
                .estimatedPrepTime(3).price(new BigDecimal("60.00"))
                .status(OrderStatus.COMPLETED).createdAt(now.minusMinutes(15))
                .startedAt(now.minusMinutes(12)).completedAt(now.minusMinutes(9)).build());

        // 1. Unauthenticated cancel -> 401
        mockMvc.perform(patch("/api/orders/10/cancel"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/orders/11/cancel"))
                .andExpect(status().isUnauthorized());

        MvcResult loginResult = mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"TECH-07\",\"passcode\":\"printforge-staff-2026\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String token = objectMapper.readTree(loginResult.getResponse().getContentAsString()).get("token").asText();

        // 2. Staff can cancel both PENDING and IN_PROGRESS
        mockMvc.perform(patch("/api/orders/10/cancel").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.cancelledBy").value("TECH-07"));

        mockMvc.perform(patch("/api/orders/11/cancel").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.cancelledBy").value("TECH-07"));

        // 3. Cannot cancel COMPLETED -> 409 Conflict
        mockMvc.perform(patch("/api/orders/12/cancel").header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict());

        // 4. Cancelled jobs are excluded from active queues and metrics, and listed in archive
        mockMvc.perform(get("/api/orders/queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/orders").param("status", "IN_PROGRESS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/orders/metrics"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingCount").value(0))
                .andExpect(jsonPath("$.inProgressCount").value(0))
                .andExpect(jsonPath("$.completedCount").value(1));

        mockMvc.perform(get("/api/orders/archive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }
}
