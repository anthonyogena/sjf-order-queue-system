package com.example.sjf_order_queue_system.entity;

import com.example.sjf_order_queue_system.entity.enums.JobCategory;
import com.example.sjf_order_queue_system.entity.enums.OrderStatus;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Setter
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "orders")
@Builder
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "customer_name", nullable = false)
    private String customerName;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "order_items", joinColumns = @JoinColumn(name = "order_id"))
    @Column(name = "item_name", nullable = false)
    @Builder.Default
    private List<String> orderItems = new ArrayList<>();
    @Column(name = "estimated_prep_time", nullable = false)
    private Integer estimatedPrepTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_status")
    private OrderStatus status;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "started_by")
    private String startedBy;

    @Column(name = "completed_by")
    private String completedBy;

    @Column(name = "cancelled_by")
    private String cancelledBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", length = 32)
    private JobCategory category;

    @Column(name = "specs_summary", length = 500)
    private String specsSummary;

    @Column(name = "price", precision = 10, scale = 2)
    private BigDecimal price;

    @Column(name = "batch_code", length = 64)
    private String batchCode;

    @Column(name = "original_file_name", length = 255)
    private String originalFileName;

    @Column(name = "stored_file_path", length = 512)
    private String storedFilePath;

    @Column(name = "picked_up_at")
    private Instant pickedUpAt;

    @Column(name = "picked_up_by")
    private String pickedUpBy;

    @Column(name = "failed_pickup_at")
    private Instant failedPickupAt;

    @Column(name = "failed_pickup_by")
    private String failedPickupBy;

}
