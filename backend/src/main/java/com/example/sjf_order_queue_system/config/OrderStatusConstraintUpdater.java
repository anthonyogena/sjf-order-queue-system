package com.example.sjf_order_queue_system.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.Locale;

@Slf4j
@Component
@RequiredArgsConstructor
public class OrderStatusConstraintUpdater implements ApplicationRunner {

    private static final String UPDATE_CONSTRAINT_SQL = """
            DO $$
            DECLARE
                c RECORD;
            BEGIN
                IF to_regclass('public.orders') IS NOT NULL THEN
                    FOR c IN
                        SELECT conname
                        FROM pg_constraint
                        WHERE conrelid = 'public.orders'::regclass
                          AND contype = 'c'
                          AND pg_get_constraintdef(oid) ILIKE '%order_status%'
                    LOOP
                        EXECUTE format('ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS %I', c.conname);
                    END LOOP;

                    ALTER TABLE public.orders
                        ADD CONSTRAINT orders_order_status_check
                        CHECK (order_status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'PICKED_UP', 'FAILED_PICKUP', 'CANCELLED'));
                END IF;
            END $$;
            """;

    private final DataSource dataSource;
    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(ApplicationArguments args) {
        if (!isPostgreSql()) {
            return;
        }
        try {
            jdbcTemplate.execute(UPDATE_CONSTRAINT_SQL);
        } catch (Exception ex) {
            log.warn("Could not verify orders_order_status_check constraint: {}", ex.getMessage());
        }
    }

    private boolean isPostgreSql() {
        try (Connection connection = dataSource.getConnection()) {
            String productName = connection.getMetaData().getDatabaseProductName();
            return productName != null && productName.toLowerCase(Locale.ROOT).contains("postgresql");
        } catch (Exception ex) {
            return false;
        }
    }
}
