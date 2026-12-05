package com.example.sjf_order_queue_system.controller;

import com.example.sjf_order_queue_system.entity.Order;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.lenient;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class CheckoutAndFileMockMvcTest {

    @TempDir
    Path uploadDir;

    @Mock
    private OrderRepository orderRepository;

    private MockMvc mockMvc;
    private ObjectMapper objectMapper;
    private Map<Long, Order> store;
    private AtomicLong idSeq;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        store = new ConcurrentHashMap<>();
        idSeq = new AtomicLong(1L);

        lenient().when(orderRepository.saveAll(anyList())).thenAnswer(inv -> {
            List<Order> batch = inv.getArgument(0);
            for (Order order : batch) {
                if (order.getId() == null) {
                    order.setId(idSeq.getAndIncrement());
                }
                store.put(order.getId(), order);
            }
            return batch;
        });
        lenient().when(orderRepository.findByStatus(OrderStatus.PENDING)).thenAnswer(inv ->
                store.values().stream().filter(o -> o.getStatus() == OrderStatus.PENDING).toList()
        );
        lenient().when(orderRepository.findById(anyLong())).thenAnswer(inv ->
                Optional.ofNullable(store.get(inv.getArgument(0)))
        );

        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-05T14:00:00Z"), ZoneOffset.UTC);
        FileStorageService fileStorageService = new FileStorageService(uploadDir);
        OrderServiceImpl orderService = new OrderServiceImpl(
                orderRepository,
                new OrderMapper(),
                fileStorageService,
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
    void checkout_SplitsMultiItemBatchStoresFilesAndProtectsDownload() throws Exception {
        String payloadJson = """
                {
                  "customerName": "",
                  "items": [
                    {
                      "title": "gear_housing.stl",
                      "category": "THREE_D_PRINT",
                      "specsSummary": "PLA · 50g · Standard (0.20mm)",
                      "estimatedPrepTime": 50,
                      "price": 450.00,
                      "fileIndex": 0
                    },
                    {
                      "title": "lab_report.pdf",
                      "category": "DOCUMENT_PRINT",
                      "specsSummary": "12 pages × 2 copies · B&W · A4 · Duplex",
                      "estimatedPrepTime": 2,
                      "price": 72.00,
                      "fileIndex": 1
                    },
                    {
                      "title": "walkin_photo_note",
                      "category": "PHOTO_BATCH",
                      "specsSummary": "4x6 · 2 prints · Glossy",
                      "estimatedPrepTime": 2,
                      "price": 30.00,
                      "fileIndex": null
                    }
                  ]
                }
                """;

        MockMultipartFile payloadPart = new MockMultipartFile(
                "payload",
                "",
                MediaType.APPLICATION_JSON_VALUE,
                payloadJson.getBytes(StandardCharsets.UTF_8)
        );
        MockMultipartFile stlFile = new MockMultipartFile(
                "files",
                "gear_housing.stl",
                MediaType.APPLICATION_OCTET_STREAM_VALUE,
                "solid gear_housing".getBytes(StandardCharsets.UTF_8)
        );
        MockMultipartFile pdfFile = new MockMultipartFile(
                "files",
                "lab_report.pdf",
                MediaType.APPLICATION_PDF_VALUE,
                "%PDF-1.4 sample".getBytes(StandardCharsets.UTF_8)
        );

        MvcResult checkoutResult = mockMvc.perform(multipart("/api/orders/checkout")
                        .file(payloadPart)
                        .file(stlFile)
                        .file(pdfFile))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.batchCode").value("BATCH-101"))
                .andExpect(jsonPath("$.customerName").value("Station Guest"))
                .andExpect(jsonPath("$.totalPrice").value(552.00))
                .andExpect(jsonPath("$.totalEstimatedMinutes").value(54))
                .andExpect(jsonPath("$.tickets.length()").value(3))
                // 50-min 3D print comes after the two 2-min jobs
                .andExpect(jsonPath("$.tickets[0].queuePosition").value(3))
                .andExpect(jsonPath("$.tickets[0].order.hasFile").value(true))
                .andExpect(jsonPath("$.tickets[0].order.originalFileName").value("gear_housing.stl"))
                .andExpect(jsonPath("$.tickets[1].queuePosition").value(1))
                .andExpect(jsonPath("$.tickets[2].queuePosition").value(2))
                .andExpect(jsonPath("$.tickets[2].order.hasFile").value(false))
                .andReturn();

        JsonNode checkoutJson = objectMapper.readTree(checkoutResult.getResponse().getContentAsString());
        long firstOrderId = checkoutJson.get("tickets").get(0).get("order").get("id").asLong();
        long noFileOrderId = checkoutJson.get("tickets").get(2).get("order").get("id").asLong();

        // Confirm physical file was written to temp upload directory
        assertTrue(uploadDir.toFile().listFiles() != null && uploadDir.toFile().listFiles().length == 2);

        // Unauthenticated file download must fail with 401
        mockMvc.perform(get("/api/orders/" + firstOrderId + "/file"))
                .andExpect(status().isUnauthorized());

        // Sign in as staff
        MvcResult loginResult = mockMvc.perform(post("/api/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"staffId\":\"TECH-01\",\"passcode\":\"printforge-staff-2026\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String token = objectMapper.readTree(loginResult.getResponse().getContentAsString()).get("token").asText();

        // Authenticated file download succeeds with exact bytes
        mockMvc.perform(get("/api/orders/" + firstOrderId + "/file")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", containsString("attachment")))
                .andExpect(header().string("Content-Disposition", containsString("gear_housing.stl")))
                .andExpect(content().string("solid gear_housing"));

        // Order without file returns 404 when authenticated
        mockMvc.perform(get("/api/orders/" + noFileOrderId + "/file")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNotFound());
    }
}
