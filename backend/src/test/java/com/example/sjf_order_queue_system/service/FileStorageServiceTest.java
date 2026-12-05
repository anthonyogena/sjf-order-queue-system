package com.example.sjf_order_queue_system.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FileStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void storeAndLoad_SavesWithUuidPrefixAndLoadsExactContent() throws Exception {
        FileStorageService storage = new FileStorageService(tempDir);
        MockMultipartFile file = new MockMultipartFile(
                "files",
                "folder/../gear mount v2.stl",
                "application/octet-stream",
                "solid gear".getBytes(StandardCharsets.UTF_8)
        );

        FileStorageService.StoredFile stored = storage.store(file);

        assertEquals("gear mount v2.stl", stored.originalFileName());
        assertTrue(stored.storedFileName().endsWith("_gear_mount_v2.stl"));

        Resource loaded = storage.loadAsResource(stored.storedFileName());
        assertEquals("solid gear", new String(loaded.getInputStream().readAllBytes(), StandardCharsets.UTF_8));
    }

    @Test
    void store_RejectsDisallowedExtension() {
        FileStorageService storage = new FileStorageService(tempDir);
        MockMultipartFile exe = new MockMultipartFile(
                "files",
                "payload.exe",
                "application/octet-stream",
                "MZ".getBytes(StandardCharsets.UTF_8)
        );

        assertThrows(IllegalArgumentException.class, () -> storage.store(exe));
    }
}
