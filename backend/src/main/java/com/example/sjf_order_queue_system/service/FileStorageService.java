package com.example.sjf_order_queue_system.service;

import jakarta.persistence.EntityNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class FileStorageService {

    public record StoredFile(String originalFileName, String storedFileName) {}

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".pdf", ".docx", ".png", ".jpg", ".jpeg", ".stl", ".3mf", ".obj", ".gcode", ".dxf", ".step", ".svg", ".zip"
    );

    private final Path uploadRoot;

    @Autowired
    public FileStorageService(@Value("${app.upload.dir:./uploads}") String uploadDir) {
        this(Path.of(uploadDir));
    }

    public FileStorageService(Path uploadRoot) {
        this.uploadRoot = uploadRoot.toAbsolutePath().normalize();
    }

    public StoredFile store(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded file must not be empty.");
        }

        String rawName = file.getOriginalFilename();
        String baseName = extractBaseName(rawName);
        if (baseName.isBlank()) {
            throw new IllegalArgumentException("Uploaded file must have a valid filename.");
        }

        String extension = extractExtension(baseName);
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new IllegalArgumentException("Unsupported file extension: " + (extension.isEmpty() ? "(none)" : extension));
        }

        String sanitized = sanitizeFileName(baseName);
        String storedFileName = UUID.randomUUID() + "_" + sanitized;

        try {
            Files.createDirectories(uploadRoot);
            Path target = resolveSafePath(storedFileName);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
            return new StoredFile(baseName, storedFileName);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store uploaded file: " + baseName, ex);
        }
    }

    public Resource loadAsResource(String storedFileName) {
        if (storedFileName == null || storedFileName.isBlank()) {
            throw new EntityNotFoundException("No file path recorded for this order.");
        }

        Path target = resolveSafePath(storedFileName);
        if (!Files.exists(target) || !Files.isReadable(target)) {
            throw new EntityNotFoundException("Stored file not found: " + storedFileName);
        }

        try {
            Resource resource = new UrlResource(target.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new EntityNotFoundException("Stored file is not readable: " + storedFileName);
            }
            return resource;
        } catch (MalformedURLException ex) {
            throw new IllegalStateException("Invalid file URI for " + storedFileName, ex);
        }
    }

    public String detectContentType(String storedFileName) {
        try {
            Path target = resolveSafePath(storedFileName);
            String probed = Files.probeContentType(target);
            if (probed != null && !probed.isBlank()) {
                return probed;
            }
        } catch (IOException | IllegalArgumentException ignored) {
            // Fall back to octet-stream when MIME type cannot be probed.
        }
        return "application/octet-stream";
    }

    private Path resolveSafePath(String storedFileName) {
        Path target = uploadRoot.resolve(storedFileName).normalize();
        if (!target.startsWith(uploadRoot)) {
            throw new IllegalArgumentException("Invalid file path.");
        }
        return target;
    }

    private static String extractBaseName(String rawName) {
        if (rawName == null) {
            return "";
        }
        String normalized = rawName.replace('\\', '/');
        int lastSlash = normalized.lastIndexOf('/');
        String base = lastSlash >= 0 ? normalized.substring(lastSlash + 1) : normalized;
        return base.trim();
    }

    private static String extractExtension(String filename) {
        int lastDot = filename.lastIndexOf('.');
        if (lastDot <= 0 || lastDot == filename.length() - 1) {
            return "";
        }
        return filename.substring(lastDot).toLowerCase(Locale.ROOT);
    }

    private static String sanitizeFileName(String filename) {
        String cleaned = filename.replaceAll("[^a-zA-Z0-9._-]", "_");
        return cleaned.isBlank() ? "upload.bin" : cleaned;
    }
}
