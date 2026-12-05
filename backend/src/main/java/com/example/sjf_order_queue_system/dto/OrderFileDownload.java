package com.example.sjf_order_queue_system.dto;

import org.springframework.core.io.Resource;

public record OrderFileDownload(
        String originalFileName,
        Resource resource,
        String contentType
) {}
