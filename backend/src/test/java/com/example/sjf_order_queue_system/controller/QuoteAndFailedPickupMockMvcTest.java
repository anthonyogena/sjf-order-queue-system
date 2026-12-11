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

import static org.junit.jupiter.api.Assertions.assertEquals;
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
class QuoteAndFailedPickupMockMvcTest {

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
    void quote_RequiresStaffAuth_AndUpdatesPriceAndPendingBurstTimeOnly() throws Exception {
        LocalDateTime now = LocalDateTime.ofInstant(fixedClock.instant(), ZoneOffset.UTC);
        LocalDateTime arrival = now.minusMinutes(5);

        store.put(1L, Order.builder()
                .id(1L).customerName("Custom Student")
                .orderItems(List.of("Custom Fabrication (CNC Milling)"))
                .category(JobCategory.CNC_MILLING)
                .specsSummary("Custom Request · 200x150mm acrylic")
                .estimatedPrepTime(45).price(BigDecimal.ZERO)
                .status(OrderStatus.PENDING).createdAt(arrival).build());

        store.put(2L, Order.builder()
                .id(2L).customerName("Running Student")
                .orderItems(List.of("bracket.stl (3D Print)"))
                .category(JobCategory.THREE_D_PRINT)
                .estimatedPrepTime(40).price(new BigDecimal("250.00"))
                .status(OrderStatus.IN_PROGRESS).createdAt(now.minusMinutes(20))
                .startedAt(now.minusMinutes(18)).build());

        // 1. Unauthenticated quote update -> 401
        mockMvc.perform(patch("/api/orders/1/quote")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quotedPricePhp\":275.50}"))
                .andExpect(status().isUnauthorized());

        String token = loginToken();

        // 2. Staff quote on PENDING updates price + burst time without changing arrival/status
        mockMvc.perform(patch("/api/orders/1/quote")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quotedPricePhp\":275.50,\"burstTimeMinutes\":12}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.price").value(275.50))
                .andExpect(jsonPath("$.estimatedPrepTime").value(12));

        Order quoted = store.get(1L);
        assertEquals(arrival, quoted.getCreatedAt());
        assertEquals(OrderStatus.PENDING, quoted.getStatus());

        // 3. Burst time edits are rejected once the job is IN_PROGRESS
        mockMvc.perform(patch("/api/orders/2/quote")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quotedPricePhp\":250.00,\"burstTimeMinutes\":30}"))
                .andExpect(status().isConflict());

        // 4. Price-only quote is still allowed while IN_PROGRESS
        mockMvc.perform(patch("/api/orders/2/quote")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quotedPricePhp\":260.00}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.price").value(260.00))
                .andExpect(jsonPath("$.estimatedPrepTime").value(40));

        // 5. Validation: negative price and non-positive burst time -> 400
        mockMvc.perform(patch("/api/orders/1/quote")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quotedPricePhp\":-1}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/orders/1/quote")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quotedPricePhp\":10,\"burstTimeMinutes\":0}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void failedPickup_MovesCompletedOrderToArchive_AndDoesNotCountCollectedRevenue() throws Exception {
        LocalDateTime now = LocalDateTime.ofInstant(fixedClock.instant(), ZoneOffset.UTC);

        store.put(5L, Order.builder()
                .id(5L).customerName("Unclaimed Student")
                .orderItems(List.of("thesis.pdf (Document Print)"))
                .category(JobCategory.DOCUMENT_PRINT)
                .estimatedPrepTime(2).price(new BigDecimal("100.00"))
                .status(OrderStatus.COMPLETED).createdAt(now.minusMinutes(30))
                .startedAt(now.minusMinutes(28)).completedAt(now.minusMinutes(24)).build());

        store.put(6L, Order.builder()
                .id(6L).customerName("Collected Student")
                .orderItems(List.of("photos.jpg (Photo Batch)"))
                .category(JobCategory.PHOTO_BATCH)
                .estimatedPrepTime(3).price(new BigDecimal("150.00"))
                .status(OrderStatus.PICKED_UP).createdAt(now.minusMinutes(50))
                .startedAt(now.minusMinutes(45)).completedAt(now.minusMinutes(40))
                .pickedUpAt(fixedClock.instant().minusSeconds(60)).pickedUpBy("TECH-01").build());

        // 1. Unauthenticated failed pickup -> 401
        mockMvc.perform(patch("/api/orders/5/failed-pickup"))
                .andExpect(status().isUnauthorized());

        String token = loginToken();

        // 2. Failed pickup requires a COMPLETED order
        mockMvc.perform(patch("/api/orders/6/failed-pickup")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict());

        // 3. COMPLETED -> FAILED_PICKUP records staff + timestamp
        mockMvc.perform(patch("/api/orders/5/failed-pickup")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FAILED_PICKUP"))
                .andExpect(jsonPath("$.failedPickupBy").value("TECH-09"))
                .andExpect(jsonPath("$.failedPickupAt").isNotEmpty());

        // 4. Active COMPLETED lane and queue exclude the failed pickup; archive includes it
        mockMvc.perform(get("/api/orders").param("status", "COMPLETED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/orders/queue"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/orders/archive"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(5))
                .andExpect(jsonPath("$[0].status").value("FAILED_PICKUP"))
                .andExpect(jsonPath("$[1].id").value(6))
                .andExpect(jsonPath("$[1].status").value("PICKED_UP"));

        // 5. Collected revenue counts only PICKED_UP orders
        mockMvc.perform(get("/api/orders/metrics"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedCount").value(0))
                .andExpect(jsonPath("$.pickedUpCount").value(1))
                .andExpect(jsonPath("$.collectedRevenuePhp").value(150.00));
    }

    private String loginToken() throws Exception {
        MvcResult loginResult = mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"TECH-09\",\"passcode\":\"printforge-staff-2026\"}"))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("token").asText();
    }
}
