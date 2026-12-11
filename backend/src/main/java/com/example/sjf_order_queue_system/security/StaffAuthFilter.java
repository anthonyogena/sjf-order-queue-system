package com.example.sjf_order_queue_system.security;

import com.example.sjf_order_queue_system.dto.ApiError;
import com.example.sjf_order_queue_system.service.StaffAuthService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.regex.Pattern;

@Component
@RequiredArgsConstructor
public class StaffAuthFilter extends OncePerRequestFilter {

    public static final String STAFF_ID_ATTRIBUTE = "authenticatedStaffId";

    private static final String BEARER_PREFIX = "Bearer ";
    private static final Pattern PROTECTED_PATCH_PATTERN =
            Pattern.compile("^/api/orders/[^/]+/(start|complete|cancel|pickup|failed-pickup|quote)$");
    private static final Pattern PROTECTED_FILE_PATTERN =
            Pattern.compile("^/api/orders/[^/]+/file$");

    private final StaffAuthService staffAuthService;
    private final ObjectMapper objectMapper;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        if (HttpMethod.OPTIONS.matches(request.getMethod()) || !requiresStaffAuth(request)) {
            filterChain.doFilter(request, response);
            return;
        }

        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith(BEARER_PREFIX)) {
            String token = authHeader.substring(BEARER_PREFIX.length()).trim();
            Optional<String> staffId = staffAuthService.verifyToken(token);
            if (staffId.isPresent()) {
                request.setAttribute(STAFF_ID_ATTRIBUTE, staffId.get());
                filterChain.doFilter(request, response);
                return;
            }
        }

        writeUnauthorizedResponse(request, response);
    }

    private boolean requiresStaffAuth(HttpServletRequest request) {
        String path = request.getRequestURI();
        String method = request.getMethod();
        if (HttpMethod.PATCH.matches(method)) {
            return PROTECTED_PATCH_PATTERN.matcher(path).matches();
        }
        if (HttpMethod.GET.matches(method)) {
            return PROTECTED_FILE_PATTERN.matcher(path).matches();
        }
        return false;
    }

    private void writeUnauthorizedResponse(HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        response.setHeader("Access-Control-Allow-Origin", "*");
        response.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);

        ApiError error = new ApiError(
                HttpStatus.UNAUTHORIZED.value(),
                HttpStatus.UNAUTHORIZED.getReasonPhrase(),
                "Valid staff authentication token is required.",
                request.getRequestURI(),
                OffsetDateTime.now()
        );
        response.getWriter().write(objectMapper.writeValueAsString(error));
    }
}
