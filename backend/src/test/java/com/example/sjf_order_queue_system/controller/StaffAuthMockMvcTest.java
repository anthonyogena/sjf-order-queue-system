package com.example.sjf_order_queue_system.controller;

import com.example.sjf_order_queue_system.dto.OrderRequest;
import com.example.sjf_order_queue_system.dto.OrderResponse;
import com.example.sjf_order_queue_system.dto.QueueMetricsResponse;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;
import com.example.sjf_order_queue_system.exception.GlobalExceptionHandler;
import com.example.sjf_order_queue_system.security.StaffAuthFilter;
import com.example.sjf_order_queue_system.service.OrderService;
import com.example.sjf_order_queue_system.service.StaffAuthService;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class StaffAuthMockMvcTest {

    @Mock
    private OrderService orderService;

    private MockMvc mockMvc;
    private ObjectMapper objectMapper;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-05T12:00:00Z"), ZoneOffset.UTC);
        StaffAuthService staffAuthService = new StaffAuthService(
                fixedClock,
                "printforge-staff-2026",
                "test-secret-2026",
                12
        );
        StaffAuthFilter staffAuthFilter = new StaffAuthFilter(staffAuthService, objectMapper);
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

        mockMvc = MockMvcBuilders
                .standaloneSetup(new StaffAuthController(staffAuthService), new OrderController(orderService, objectMapper, validator))
                .setControllerAdvice(new GlobalExceptionHandler())
                .addFilters(staffAuthFilter)
                .build();
    }

    @Test
    void login_ReturnsTokenAndStaffIdentity_WhenCredentialsAreValid() throws Exception {
        mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"TECH-01\",\"passcode\":\"printforge-staff-2026\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.staffId").value("TECH-01"))
                .andExpect(jsonPath("$.role").value("STAFF"));
    }

    @Test
    void login_ReturnsUnauthorized_WhenPasscodeIsInvalid() throws Exception {
        mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"TECH-01\",\"passcode\":\"bad-pass\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("Unauthorized"))
                .andExpect(jsonPath("$.message").value("Invalid staff ID or passcode."));
    }

    @Test
    void login_ReturnsBadRequest_WhenStaffIdIsBlank() throws Exception {
        mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"   \",\"passcode\":\"printforge-staff-2026\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void protectedStaffEndpoints_Return401_WhenTokenIsMissingOrInvalid() throws Exception {
        mockMvc.perform(patch("/api/orders/1/start"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.path").value("/api/orders/1/start"));

        mockMvc.perform(patch("/api/orders/1/complete")
                        .header("Authorization", "Bearer invalid.token.here"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(patch("/api/orders/1/cancel"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(patch("/api/orders/1/pickup"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/orders/1/file"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void startOrder_SucceedsAndRecordsStaffId_WhenBearerTokenIsValid() throws Exception {
        MvcResult loginResult = mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"TECH-07\",\"passcode\":\"printforge-staff-2026\"}"))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String token = loginJson.get("token").asText();

        OrderResponse startedResponse = sampleOrder(1L, OrderStatus.IN_PROGRESS, "TECH-07");
        when(orderService.startOrder(1L, "TECH-07")).thenReturn(startedResponse);

        mockMvc.perform(patch("/api/orders/1/start")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.startedBy").value("TECH-07"));

        verify(orderService).startOrder(eq(1L), eq("TECH-07"));
    }

    @Test
    void publicQueueMetricsCreateAndOptionsPreflight_DoNotRequireAuth() throws Exception {
        when(orderService.getSortedQueue()).thenReturn(List.of());
        when(orderService.getMetrics()).thenReturn(
                new QueueMetricsResponse(0, 0, 0, 0, 0.0, 0.0, 0.0, 0.0, BigDecimal.ZERO, BigDecimal.ZERO)
        );
        when(orderService.createOrder(any(OrderRequest.class)))
                .thenReturn(sampleOrder(10L, OrderStatus.PENDING, null));

        mockMvc.perform(get("/api/orders/queue"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/orders/metrics"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customerName\":\"Alex\",\"orderItems\":[\"report.pdf (Document Print)\"],\"estimatedPrepTime\":2}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(10));

        mockMvc.perform(options("/api/orders/1/start"))
                .andExpect(status().isOk());
    }

    private static OrderResponse sampleOrder(Long id, OrderStatus status, String startedBy) {
        LocalDateTime now = LocalDateTime.of(2026, 12, 5, 12, 0);
        return new OrderResponse(
                id,
                "Alex",
                List.of("report.pdf (Document Print)"),
                2,
                status,
                now,
                status == OrderStatus.IN_PROGRESS ? now : null,
                null,
                startedBy,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                false,
                null,
                null,
                null,
                null,
                0L,
                2.0
        );
    }
}
