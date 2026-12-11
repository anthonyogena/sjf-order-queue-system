package com.example.sjf_order_queue_system.controller;

import com.example.sjf_order_queue_system.dto.CheckoutRequest;
import com.example.sjf_order_queue_system.dto.CheckoutResponse;
import com.example.sjf_order_queue_system.dto.OrderFileDownload;
import com.example.sjf_order_queue_system.dto.OrderQuoteRequest;
import com.example.sjf_order_queue_system.dto.OrderRequest;
import com.example.sjf_order_queue_system.dto.OrderResponse;
import com.example.sjf_order_queue_system.dto.QueueMetricsResponse;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;
import com.example.sjf_order_queue_system.security.StaffAuthFilter;
import com.example.sjf_order_queue_system.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Valid;
import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/orders")
@CrossOrigin(origins = "*")
@RequiredArgsConstructor
@Tag(name = "Order Queue", description = "Pure non-preemptive SJF PrintForge Queue")
public class OrderController {

    private final OrderService orderService;
    private final ObjectMapper objectMapper;
    private final Validator validator;

    @PostMapping
    @Operation(summary = "Create a new customer order")
    public ResponseEntity<OrderResponse> createOrder(@Valid @RequestBody OrderRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.createOrder(request));
    }

    @PostMapping(value = "/checkout", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Submit a multi-job checkout with optional uploaded files, splitting into independent SJF tickets")
    public ResponseEntity<CheckoutResponse> checkout(
            @RequestPart("payload") String payloadJson,
            @RequestPart(value = "files", required = false) List<MultipartFile> files) {
        CheckoutRequest request;
        try {
            request = objectMapper.readValue(payloadJson, CheckoutRequest.class);
        } catch (Exception ex) {
            throw new IllegalArgumentException("Invalid checkout payload JSON: " + ex.getMessage());
        }

        Set<ConstraintViolation<CheckoutRequest>> violations = validator.validate(request);
        if (!violations.isEmpty()) {
            String message = violations.stream()
                    .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                    .collect(Collectors.joining(" | "));
            throw new IllegalArgumentException(message);
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.checkout(request, files));
    }

    @GetMapping("/queue")
    @Operation(summary = "Get active PENDING queue sorted by pure non-preemptive SJF (shortest burst first, FIFO tie-break)")
    public ResponseEntity<List<OrderResponse>> getSortedQueue() {
        return ResponseEntity.ok(orderService.getSortedQueue());
    }

    @GetMapping
    @Operation(summary = "Get orders filtered by status (defaults to PENDING)")
    public ResponseEntity<List<OrderResponse>> getOrdersByStatus(
            @RequestParam(defaultValue = "PENDING") OrderStatus status) {
        return ResponseEntity.ok(orderService.getOrdersByStatus(status));
    }

    @PatchMapping("/{id}/start")
    @Operation(summary = "Move a PENDING order to IN_PROGRESS")
    public ResponseEntity<OrderResponse> startOrder(
            @PathVariable Long id,
            @RequestAttribute(name = StaffAuthFilter.STAFF_ID_ATTRIBUTE, required = false) String staffId) {
        return ResponseEntity.ok(orderService.startOrder(id, staffId));
    }

    @PatchMapping("/{id}/complete")
    @Operation(summary = "Mark an order as COMPLETED")
    public ResponseEntity<OrderResponse> completeOrder(
            @PathVariable Long id,
            @RequestAttribute(name = StaffAuthFilter.STAFF_ID_ATTRIBUTE, required = false) String staffId) {
        return ResponseEntity.ok(orderService.completeOrder(id, staffId));
    }

    @PatchMapping("/{id}/cancel")
    @Operation(summary = "Cancel a PENDING or IN_PROGRESS order")
    public ResponseEntity<OrderResponse> cancelOrder(
            @PathVariable Long id,
            @RequestAttribute(name = StaffAuthFilter.STAFF_ID_ATTRIBUTE, required = false) String staffId) {
        return ResponseEntity.ok(orderService.cancelOrder(id, staffId));
    }

    @PatchMapping("/{id}/pickup")
    @Operation(summary = "Confirm counter pickup for a COMPLETED order (Staff Bearer auth required)")
    public ResponseEntity<OrderResponse> pickupOrder(
            @PathVariable Long id,
            @RequestAttribute(name = StaffAuthFilter.STAFF_ID_ATTRIBUTE, required = false) String staffId) {
        return ResponseEntity.ok(orderService.pickupOrder(id, staffId));
    }

    @PatchMapping("/{id}/failed-pickup")
    @Operation(summary = "Mark a COMPLETED order as FAILED_PICKUP when it is not collected (Staff Bearer auth required)")
    public ResponseEntity<OrderResponse> markFailedPickup(
            @PathVariable Long id,
            @RequestAttribute(name = StaffAuthFilter.STAFF_ID_ATTRIBUTE, required = false) String staffId) {
        return ResponseEntity.ok(orderService.markFailedPickup(id, staffId));
    }

    @PatchMapping("/{id}/quote")
    @Operation(summary = "Set a custom quoted price and optional PENDING burst time (Staff Bearer auth required)")
    public ResponseEntity<OrderResponse> updateQuote(
            @PathVariable Long id,
            @Valid @RequestBody OrderQuoteRequest request) {
        return ResponseEntity.ok(orderService.updateQuote(id, request));
    }

    @GetMapping("/archive")
    @Operation(summary = "List PICKED_UP, FAILED_PICKUP, and CANCELLED orders sorted by most recent activity")
    public ResponseEntity<List<OrderResponse>> getArchivedOrders() {
        return ResponseEntity.ok(orderService.getArchivedOrders());
    }

    @GetMapping("/metrics")
    @Operation(summary = "Get queue counts and average wait time metrics")
    public ResponseEntity<QueueMetricsResponse> getMetrics() {
        return ResponseEntity.ok(orderService.getMetrics());
    }

    @GetMapping("/{id}/file")
    @Operation(summary = "Download the uploaded file attached to an order (Staff Bearer auth required)")
    public ResponseEntity<Resource> downloadOrderFile(@PathVariable Long id) {
        OrderFileDownload download = orderService.getOrderFile(id);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(download.originalFileName(), StandardCharsets.UTF_8)
                .build();

        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(download.contentType());
        } catch (IllegalArgumentException ex) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentType(mediaType)
                .body(download.resource());
    }
}