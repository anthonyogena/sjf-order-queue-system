# Frontend/Backend Contract Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the React frontend speak the backend's real DTO contract, add PENDING-order cancellation and average turnaround metrics to the backend, and close the ten review gaps.

**Architecture:** The backend stays the contract source of truth. Frontend types, API calls, form payload, renderers, and KPI mappings are updated to `orderItems`, `estimatedPrepTime`, `waitingSeconds`, `averageWaitMinutes`, and the new `averageTurnaroundMinutes`. Pure helpers (formatting, item splitting, validation, cache filtering, completed-row selection) make behavior unit-testable. Mutation success removes the affected order from all list caches before refetching, eliminating the post-action double-click window.

**Tech Stack:** React 19 + TypeScript 7 + Vite 8 + TanStack Query 5 + Tailwind 4, tested with Vitest + Testing Library; Spring Boot 4.1.1 + Java 21, tested with JUnit 5 + Mockito.

**Spec:** This session's request (backend DTOs as source of truth; ten gaps) and `README.md`. After Task 10, `README.md` is the living contract.

## Global Constraints

- Backend DTO field names/types are fixed: `orderItems: string[]`, `estimatedPrepTime: number`, `waitingSeconds: number`, `averageWaitMinutes: number`, `averageTurnaroundMinutes: number`.
- Backend additions are limited to: `CANCELLED` status, `PATCH /api/orders/{id}/cancel` (PENDING only), a `CANCELLED` guard in `completeOrder`, and `averageTurnaroundMinutes`. Do not rename existing fields or add other endpoints.
- Frontend sends `{ customerName, orderItems, estimatedPrepTime }` and never the old `items`/`estimatedPrepTimeMinutes` names.
- All API timestamps are server-local `LocalDateTime` values without an offset. Display the wall-clock part verbatim; parse naive timestamps as UTC only when computing deltas.
- All durations render as `mm:ss` (minutes are zero-padded two digits; minutes may exceed 99, e.g. `120:05`).
- Validation limits: prep time 1–240 whole minutes; customer name ≤255 chars; 1–20 items; each item ≤255 chars; items textarea ≤2000 chars; latest 20 completed orders rendered.
- Work on a feature branch off `staging` (for example `feat/contract-alignment`); do not commit to `staging` directly.
- Do not read `.env`; do not modify the pre-existing uncommitted `backend/.gitignore` change.
- Every task is committed after its tests pass.

## Review Focus

- A user double-clicks Start/Cancel/Complete after the server already succeeded: the order must be removed from its lane immediately, so no second request or 409 appears.
- Cancel is attempted on an order that is no longer PENDING (another station started it): backend returns 409 and the UI shows the message without losing the card's data.
- Items input contains only commas/whitespace, more than 20 items, or an item over 255 chars: validation blocks the request with a specific message.
- Prep time is `0`, `241`, `1.5`, `1e2`, or a huge integer: validation blocks it; `1` and `240` pass.
- A completed list of 1,000 rows renders only the latest 20, and rows with a null `completedAt` sort last without crashing.

---

## File Structure

| File | Responsibility |
|---|---|
| `backend/.../entity/enums/OrderStatus.java` | Add `CANCELLED` |
| `backend/.../service/OrderService.java` | Add `cancelOrder(Long)` |
| `backend/.../service/impl/OrderServiceImpl.java` | Cancel transition, CANCELLED completion guard, turnaround average |
| `backend/.../controller/OrderController.java` | `PATCH /{id}/cancel` |
| `backend/.../dto/QueueMetricsResponse.java` | Add `averageTurnaroundMinutes` |
| `backend/.../test/.../OrderServiceImplTest.java` | Backend unit tests |
| `frontend/package.json` | Vitest scripts + dev dependencies |
| `frontend/vitest.config.ts` | jsdom test config |
| `frontend/src/test/setup.ts` | jest-dom matchers + cleanup |
| `frontend/src/test/factories.ts` | `makeOrder` fixture |
| `frontend/src/types/order.ts` | Backend-aligned types |
| `frontend/src/api/orders.ts` | Payload, remove dead `getOrder`, retry policy |
| `frontend/src/api/orders.test.ts` | Payload + retry tests |
| `frontend/src/main.tsx` | 4xx-aware retry |
| `frontend/src/utils/formatters.ts` | `mm:ss`, wall-clock timestamp, turnaround delta |
| `frontend/src/utils/orderForm.ts` | Item splitting + form validation |
| `frontend/src/utils/orders.ts` | Cache filtering + recent completed rows |
| `frontend/src/hooks/useOrders.ts` | Post-success cache surgery |
| `frontend/src/components/PosOrderForm.tsx` | Backend payload + limits |
| `frontend/src/components/OrderTicket.tsx` | Backend fields + inline cancel confirmation |
| `frontend/src/components/PendingQueueLane.tsx` | Confirmation state wiring |
| `frontend/src/components/CompletedLane.tsx` | Turnaround, backend fields, 20-row limit |
| `frontend/src/components/MetricsHeader.tsx` | New metric fields + manual-only spinner |
| `README.md` | Correct API contract and samples |

---

### Task 1: Backend cancellation

**Files:**
- Modify: `backend/src/main/java/com/example/sjf_order_queue_system/entity/enums/OrderStatus.java`
- Modify: `backend/src/main/java/com/example/sjf_order_queue_system/service/OrderService.java`
- Modify: `backend/src/main/java/com/example/sjf_order_queue_system/service/impl/OrderServiceImpl.java`
- Modify: `backend/src/main/java/com/example/sjf_order_queue_system/controller/OrderController.java`
- Test: `backend/src/test/java/com/example/sjf_order_queue_system/service/impl/OrderServiceImplTest.java`

**Interfaces:**
- Consumes: existing `findOrderOrThrow(Long)` and `buildOrderResponse(Order, LocalDateTime)`.
- Produces: `OrderResponse cancelOrder(Long id)`; `PATCH /api/orders/{id}/cancel`; `OrderStatus.CANCELLED`.

- [ ] **Step 1: Write the failing tests**

Add to `OrderServiceImplTest`:

```java
@Test
void cancelOrder_SetsStatusCancelled_WhenOrderIsPending() {
    Order pending = Order.builder()
            .id(5L).customerName("Ana")
            .orderItems(List.of("1x Tea"))
            .estimatedPrepTime(2)
            .status(OrderStatus.PENDING)
            .createdAt(LocalDateTime.now(fixedClock))
            .build();
    when(orderRepository.findById(5L)).thenReturn(Optional.of(pending));
    when(orderRepository.save(pending)).thenReturn(pending);

    OrderResponse response = orderService.cancelOrder(5L);

    assertEquals(OrderStatus.CANCELLED, response.status());
    assertEquals("Ana", response.customerName());
}

@Test
void cancelOrder_ThrowsConflict_WhenOrderIsNotPending() {
    Order inProgress = Order.builder()
            .id(1L).customerName("Alice")
            .orderItems(List.of("1x Club Sandwich"))
            .estimatedPrepTime(5)
            .status(OrderStatus.IN_PROGRESS)
            .createdAt(LocalDateTime.now(fixedClock))
            .build();
    when(orderRepository.findById(1L)).thenReturn(Optional.of(inProgress));

    assertThrows(IllegalStateException.class, () -> orderService.cancelOrder(1L));
}

@Test
void cancelOrder_ThrowsNotFound_WhenIdDoesNotExist() {
    when(orderRepository.findById(99L)).thenReturn(Optional.empty());

    assertThrows(EntityNotFoundException.class, () -> orderService.cancelOrder(99L));
}

@Test
void completeOrder_ThrowsConflict_WhenOrderIsCancelled() {
    Order cancelled = Order.builder()
            .id(3L).customerName("Ben")
            .orderItems(List.of("1x Soup"))
            .estimatedPrepTime(6)
            .status(OrderStatus.CANCELLED)
            .createdAt(LocalDateTime.now(fixedClock))
            .build();
    when(orderRepository.findById(3L)).thenReturn(Optional.of(cancelled));

    assertThrows(IllegalStateException.class, () -> orderService.completeOrder(3L));
}
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd backend && ./mvnw -Dtest=OrderServiceImplTest test`
Expected: compilation failure — `cancelOrder` and `OrderStatus.CANCELLED` do not exist.

- [ ] **Step 3: Add `CANCELLED`**

`OrderStatus.java` becomes:

```java
public enum OrderStatus {
    PENDING,
    IN_PROGRESS,
    COMPLETED,
    CANCELLED
}
```

- [ ] **Step 4: Add the service method**

Add `OrderResponse cancelOrder(Long id);` to `OrderService`.

Implement in `OrderServiceImpl`:

```java
@Override
@Transactional
public OrderResponse cancelOrder(Long id) {
    Order order = findOrderOrThrow(id);
    if (order.getStatus() != OrderStatus.PENDING) {
        throw new IllegalStateException("Only PENDING orders can be cancelled.");
    }
    LocalDateTime now = LocalDateTime.now(clock);
    order.setStatus(OrderStatus.CANCELLED);
    return buildOrderResponse(orderRepository.save(order), now);
}
```

In `completeOrder`, add this guard before the existing `COMPLETED` check:

```java
if (order.getStatus() == OrderStatus.CANCELLED) {
    throw new IllegalStateException("Cancelled orders cannot be completed.");
}
```

- [ ] **Step 5: Add the controller endpoint**

```java
@PatchMapping("/{id}/cancel")
@Operation(summary = "Cancel a PENDING order")
public ResponseEntity<OrderResponse> cancelOrder(@PathVariable Long id) {
    return ResponseEntity.ok(orderService.cancelOrder(id));
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `cd backend && ./mvnw -Dtest=OrderServiceImplTest test`
Expected: PASS, all tests green.

- [ ] **Step 7: Commit**

```bash
git add backend/src/main/java/com/example/sjf_order_queue_system/entity/enums/OrderStatus.java \
  backend/src/main/java/com/example/sjf_order_queue_system/service/OrderService.java \
  backend/src/main/java/com/example/sjf_order_queue_system/service/impl/OrderServiceImpl.java \
  backend/src/main/java/com/example/sjf_order_queue_system/controller/OrderController.java \
  backend/src/test/java/com/example/sjf_order_queue_system/service/impl/OrderServiceImplTest.java
git commit -m "feat(backend): cancel PENDING orders"
```

---

### Task 2: Backend average turnaround metric

**Files:**
- Modify: `backend/src/main/java/com/example/sjf_order_queue_system/dto/QueueMetricsResponse.java`
- Modify: `backend/src/main/java/com/example/sjf_order_queue_system/service/impl/OrderServiceImpl.java`
- Test: `backend/src/test/java/com/example/sjf_order_queue_system/service/impl/OrderServiceImplTest.java`

**Interfaces:**
- Produces: `QueueMetricsResponse(long pendingCount, long inProgressCount, long completedCount, double averageWaitMinutes, double averageTurnaroundMinutes)`.
- Turnaround is `(completedAt - createdAt)` in minutes, averaged over COMPLETED orders with a non-null `completedAt`, rounded to 2 decimals; `0.0` when none.

Add `import com.example.sjf_order_queue_system.dto.QueueMetricsResponse;` to `OrderServiceImplTest` (it is not imported today).

- [ ] **Step 1: Write the failing test**

```java
@Test
void getMetrics_ComputesAverageWaitAndTurnaroundMinutes() {
    LocalDateTime base = LocalDateTime.now(fixedClock);
    Order first = Order.builder()
            .id(1L).customerName("A").orderItems(List.of("1x A"))
            .estimatedPrepTime(2).status(OrderStatus.COMPLETED)
            .createdAt(base.minusMinutes(10))
            .startedAt(base.minusMinutes(8))
            .completedAt(base)
            .build();
    Order second = Order.builder()
            .id(2L).customerName("B").orderItems(List.of("1x B"))
            .estimatedPrepTime(3).status(OrderStatus.COMPLETED)
            .createdAt(base.minusMinutes(16))
            .startedAt(base.minusMinutes(12))
            .completedAt(base)
            .build();
    when(orderRepository.countByStatus(OrderStatus.PENDING)).thenReturn(4L);
    when(orderRepository.countByStatus(OrderStatus.IN_PROGRESS)).thenReturn(2L);
    when(orderRepository.findByStatus(OrderStatus.COMPLETED)).thenReturn(List.of(first, second));

    QueueMetricsResponse metrics = orderService.getMetrics();

    assertEquals(4L, metrics.pendingCount());
    assertEquals(2L, metrics.inProgressCount());
    assertEquals(2L, metrics.completedCount());
    assertEquals(3.0, metrics.averageWaitMinutes(), 0.001);
    assertEquals(13.0, metrics.averageTurnaroundMinutes(), 0.001);
}

@Test
void getMetrics_IgnoresCompletedOrdersWithoutCompletedAt() {
    LocalDateTime base = LocalDateTime.now(fixedClock);
    Order missing = Order.builder()
            .id(3L).customerName("C").orderItems(List.of("1x C"))
            .estimatedPrepTime(2).status(OrderStatus.COMPLETED)
            .createdAt(base.minusMinutes(5))
            .build();
    when(orderRepository.findByStatus(OrderStatus.COMPLETED)).thenReturn(List.of(missing));

    QueueMetricsResponse metrics = orderService.getMetrics();

    assertEquals(0.0, metrics.averageTurnaroundMinutes(), 0.001);
}
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd backend && ./mvnw -Dtest=OrderServiceImplTest test`
Expected: compilation failure — the record has no `averageTurnaroundMinutes`.

- [ ] **Step 3: Extend the record**

```java
public record QueueMetricsResponse(
        long pendingCount,
        long inProgressCount,
        long completedCount,
        double averageWaitMinutes,
        double averageTurnaroundMinutes
) {}
```

- [ ] **Step 4: Compute and return the average**

In `getMetrics`:

```java
double avgTurnaroundMinutes = completedOrders.stream()
        .filter(o -> o.getCompletedAt() != null)
        .mapToDouble(o -> ChronoUnit.SECONDS.between(o.getCreatedAt(), o.getCompletedAt()) / 60.0)
        .average()
        .orElse(0.0);

return new QueueMetricsResponse(
        pending,
        inProgress,
        completedOrders.size(),
        roundTwoDecimals(avgWaitMinutes),
        roundTwoDecimals(avgTurnaroundMinutes)
);
```

Replace the two inline `Math.round(...)` expressions with `roundTwoDecimals(...)` and add:

```java
private static double roundTwoDecimals(double value) {
    return Math.round(value * 100.0) / 100.0;
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `cd backend && ./mvnw -Dtest=OrderServiceImplTest test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/src/main/java/com/example/sjf_order_queue_system/dto/QueueMetricsResponse.java \
  backend/src/main/java/com/example/sjf_order_queue_system/service/impl/OrderServiceImpl.java \
  backend/src/test/java/com/example/sjf_order_queue_system/service/impl/OrderServiceImplTest.java
git commit -m "feat(backend): report average turnaround minutes"
```

---

### Task 3: Frontend test harness, types, API client, retry policy

**Files:**
- Modify: `frontend/package.json`
- Create: `frontend/vitest.config.ts`
- Create: `frontend/src/test/setup.ts`
- Create: `frontend/src/test/factories.ts`
- Modify: `frontend/src/types/order.ts`
- Modify: `frontend/src/api/orders.ts`
- Modify: `frontend/src/main.tsx`
- Test: `frontend/src/api/orders.test.ts`

**Interfaces:**
- Produces: `Order` with `orderItems: string[]`, `estimatedPrepTime: number`, `waitingSeconds: number`.
- Produces: `CreateOrderRequest { customerName: string; orderItems: string[]; estimatedPrepTime: number }`.
- Produces: `QueueMetrics { pendingCount; inProgressCount; completedCount; averageWaitMinutes; averageTurnaroundMinutes }`.
- Produces: `shouldRetryQuery(failureCount: number, error: unknown): boolean`.
- Produces: `makeOrder(overrides?: Partial<Order>): Order` test factory.

- [ ] **Step 1: Install the test tooling**

Run:

```bash
cd frontend
npm install -D vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom
```

Add to `package.json` scripts:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 2: Write the test config and setup**

`frontend/vitest.config.ts`:

```ts
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
})
```

`frontend/src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => cleanup())
```

`frontend/src/test/factories.ts`:

```ts
import type { Order } from '../types/order'

export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 1,
    customerName: 'Alex',
    orderItems: ['1x Iced Latte'],
    estimatedPrepTime: 4,
    status: 'PENDING',
    waitingSeconds: 0,
    priorityScore: 4,
    createdAt: '2026-12-03T10:00:00',
    startedAt: null,
    completedAt: null,
    ...overrides,
  }
}
```

- [ ] **Step 3: Write the failing API tests**

`frontend/src/api/orders.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, createOrder, shouldRetryQuery } from './orders'
import { makeOrder } from '../test/factories'

afterEach(() => vi.restoreAllMocks())

describe('createOrder', () => {
  it('posts the backend create-order shape', async () => {
    const created = makeOrder()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 201,
      statusText: 'Created',
      json: async () => created,
    } as Response)

    await createOrder({
      customerName: 'Alex',
      orderItems: ['1x Iced Latte', '1x Croissant'],
      estimatedPrepTime: 4,
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/orders',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          customerName: 'Alex',
          orderItems: ['1x Iced Latte', '1x Croissant'],
          estimatedPrepTime: 4,
        }),
      }),
    )
  })
})

describe('shouldRetryQuery', () => {
  it('does not retry 4xx responses', () => {
    expect(shouldRetryQuery(0, new ApiError('bad', 400))).toBe(false)
    expect(shouldRetryQuery(0, new ApiError('conflict', 409))).toBe(false)
  })

  it('retries server/network failures once', () => {
    expect(shouldRetryQuery(0, new ApiError('boom', 500))).toBe(true)
    expect(shouldRetryQuery(1, new ApiError('boom', 500))).toBe(false)
    expect(shouldRetryQuery(0, new Error('network'))).toBe(true)
  })
})
```

- [ ] **Step 4: Run the tests to verify they fail**

Run: `cd frontend && npm test -- src/api/orders.test.ts`
Expected: FAIL — the current `createOrder` expects `items`/`estimatedPrepTimeMinutes`, and `shouldRetryQuery` does not exist.

- [ ] **Step 5: Update the types**

`frontend/src/types/order.ts`:

```ts
export type OrderStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export interface Order {
  id: number
  customerName: string
  orderItems: string[]
  estimatedPrepTime: number
  status: OrderStatus
  waitingSeconds: number
  priorityScore: number
  createdAt: string
  startedAt: string | null
  completedAt: string | null
}

export interface CreateOrderRequest {
  customerName: string
  orderItems: string[]
  estimatedPrepTime: number
}

export interface QueueMetrics {
  pendingCount: number
  inProgressCount: number
  completedCount: number
  averageWaitMinutes: number
  averageTurnaroundMinutes: number
}
```

Keep `ApiErrorPayload` unchanged.

- [ ] **Step 6: Update the API client**

In `api/orders.ts`:
- Delete `getOrder` (the backend has no `GET /orders/{id}`).
- Add:

```ts
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < 1
}
```

`createOrder` now takes the updated `CreateOrderRequest`; its body already serializes the payload object, so no other change is needed.

- [ ] **Step 7: Use the retry policy**

In `main.tsx`, import `shouldRetryQuery` and replace `retry: 1` with `retry: shouldRetryQuery`.

- [ ] **Step 8: Run the tests to verify they pass**

Run: `cd frontend && npm test -- src/api/orders.test.ts`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add frontend/package.json frontend/package-lock.json frontend/vitest.config.ts \
  frontend/src/test frontend/src/types/order.ts frontend/src/api/orders.ts \
  frontend/src/api/orders.test.ts frontend/src/main.tsx
git commit -m "feat(frontend): align API types and retry policy with backend"
```

---

### Task 4: Duration and timestamp formatters

**Files:**
- Modify: `frontend/src/utils/formatters.ts`
- Test: `frontend/src/utils/formatters.test.ts`

**Interfaces:**
- Produces: `formatDuration(seconds: number): string` → `mm:ss`.
- Produces: `formatMinutes(minutes: number): string` → `formatDuration(minutes * 60)`.
- Produces: `formatTimestamp(iso: string | null | undefined): string` → wall-clock `HH:mm:ss` for naive ISO values, localized time for zoned values, `—` otherwise.
- Produces: `parseServerTimestamp(iso: string | null | undefined): number | null` → epoch ms; naive values are parsed as UTC so deltas are timezone-independent.
- Produces: `calculateTurnaroundSeconds(createdAt: string, completedAt: string | null): number | null`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest'
import {
  calculateTurnaroundSeconds,
  formatDuration,
  formatMinutes,
  formatTimestamp,
  parseServerTimestamp,
} from './formatters'

describe('formatDuration', () => {
  it('formats seconds as zero-padded mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00')
    expect(formatDuration(90)).toBe('01:30')
    expect(formatDuration(3661)).toBe('61:01')
    expect(formatDuration(Number.NaN)).toBe('00:00')
    expect(formatDuration(-5)).toBe('00:00')
  })
})

describe('formatMinutes', () => {
  it('converts minutes to mm:ss', () => {
    expect(formatMinutes(2.38)).toBe('02:23')
    expect(formatMinutes(0)).toBe('00:00')
  })
})

describe('formatTimestamp', () => {
  it('shows the server wall clock for naive timestamps', () => {
    expect(formatTimestamp('2026-12-03T00:15:00.123456')).toBe('00:15:00')
    expect(formatTimestamp(null)).toBe('—')
    expect(formatTimestamp('not-a-date')).toBe('—')
  })
})

describe('parseServerTimestamp', () => {
  it('treats naive local timestamps as UTC', () => {
    expect(parseServerTimestamp('2026-12-03T10:00:00')).toBe(
      Date.UTC(2026, 11, 3, 10, 0, 0),
    )
    expect(parseServerTimestamp(null)).toBeNull()
  })
})

describe('calculateTurnaroundSeconds', () => {
  it('returns the completed-minus-created delta', () => {
    expect(
      calculateTurnaroundSeconds(
        '2026-12-03T10:00:00',
        '2026-12-03T10:12:30',
      ),
    ).toBe(750)
  })

  it('returns null when completion is missing or invalid', () => {
    expect(calculateTurnaroundSeconds('2026-12-03T10:00:00', null)).toBeNull()
    expect(calculateTurnaroundSeconds('bad', '2026-12-03T10:12:30')).toBeNull()
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd frontend && npm test -- src/utils/formatters.test.ts`
Expected: FAIL — `formatDuration` returns `Xm Ys`, and the new helpers are missing.

- [ ] **Step 3: Implement**

Keep `formatPriorityScore`. Replace the duration formatter:

```ts
export function formatDuration(seconds: number): string {
  const totalSeconds = Number.isFinite(seconds)
    ? Math.max(0, Math.round(seconds))
    : 0
  const minutes = Math.floor(totalSeconds / 60)
  const remainingSeconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
}

export function formatMinutes(minutes: number): string {
  return formatDuration(minutes * 60)
}
```

Naive local detection:

```ts
const NAIVE_LOCAL_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2}:\d{2})(?:\.\d+)?$/
const HAS_ZONE = /(?:Z|[+-]\d{2}:?\d{2})$/i

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—'
  const naive = NAIVE_LOCAL_TIMESTAMP.exec(iso)
  if (naive) return naive[1]
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : timestampFormatter.format(date)
}

export function parseServerTimestamp(
  iso: string | null | undefined,
): number | null {
  if (!iso) return null
  const normalized = HAS_ZONE.test(iso) ? iso : `${iso}Z`
  const ms = Date.parse(normalized)
  return Number.isNaN(ms) ? null : ms
}

export function calculateTurnaroundSeconds(
  createdAt: string,
  completedAt: string | null,
): number | null {
  const start = parseServerTimestamp(createdAt)
  const end = parseServerTimestamp(completedAt)
  if (start === null || end === null) return null
  return Math.max(0, Math.round((end - start) / 1000))
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd frontend && npm test -- src/utils/formatters.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/utils/formatters.ts frontend/src/utils/formatters.test.ts
git commit -m "feat(frontend): format durations as mm:ss"
```

---

### Task 5: POS form item splitting and limits

**Files:**
- Create: `frontend/src/utils/orderForm.ts`
- Test: `frontend/src/utils/orderForm.test.ts`
- Modify: `frontend/src/components/PosOrderForm.tsx`
- Test: `frontend/src/components/PosOrderForm.test.tsx`

**Interfaces:**
- Produces: `splitOrderItems(raw: string): string[]` — split on commas or newlines, trim, drop empties.
- Produces: `validatePosOrderFields(customerName, items, estimatedPrepTime)` returning `{ errors: FormErrors; values?: ValidOrderFields }` where `ValidOrderFields = { customerName: string; orderItems: string[]; estimatedPrepTime: number }`.
- Produces constants: `MAX_PREP_TIME_MINUTES = 240`, `MAX_CUSTOMER_NAME_LENGTH = 255`, `MAX_ORDER_ITEMS = 20`, `MAX_ITEM_LENGTH = 255`, `MAX_ITEMS_INPUT_LENGTH = 2000`.
- Exact prep error message: `` `Enter a whole number of minutes between 1 and ${MAX_PREP_TIME_MINUTES}.` ``

- [ ] **Step 1: Write the failing unit tests**

```ts
import { describe, expect, it } from 'vitest'
import {
  MAX_CUSTOMER_NAME_LENGTH,
  MAX_ITEM_LENGTH,
  MAX_ORDER_ITEMS,
  splitOrderItems,
  validatePosOrderFields,
} from './orderForm'

describe('splitOrderItems', () => {
  it('splits on commas and newlines, trimming blanks', () => {
    expect(splitOrderItems(' 1x Latte, 1x Croissant\n\n 1x Tea , ')).toEqual([
      '1x Latte',
      '1x Croissant',
      '1x Tea',
    ])
  })

  it('returns an empty array for whitespace and separators', () => {
    expect(splitOrderItems(' , \n ')).toEqual([])
  })
})

describe('validatePosOrderFields', () => {
  it('returns normalized values for valid input', () => {
    const result = validatePosOrderFields(
      '  Alex  ',
      '1x Latte, 1x Croissant',
      '4',
    )
    expect(result.errors).toEqual({})
    expect(result.values).toEqual({
      customerName: 'Alex',
      orderItems: ['1x Latte', '1x Croissant'],
      estimatedPrepTime: 4,
    })
  })

  it('rejects a blank name and blank items', () => {
    const result = validatePosOrderFields('   ', ' , ', '4')
    expect(result.errors.customerName).toBe('Customer name is required.')
    expect(result.errors.items).toBe('Order items are required.')
    expect(result.values).toBeUndefined()
  })

  it('rejects an overlong name', () => {
    const result = validatePosOrderFields(
      'x'.repeat(MAX_CUSTOMER_NAME_LENGTH + 1),
      '1x Latte',
      '4',
    )
    expect(result.errors.customerName).toBe(
      'Customer name must be 255 characters or fewer.',
    )
  })

  it('rejects more than 20 items', () => {
    const items = Array.from({ length: MAX_ORDER_ITEMS + 1 }, (_, i) => `Item ${i}`)
    const result = validatePosOrderFields('Alex', items.join(','), '4')
    expect(result.errors.items).toBe('Add at most 20 items.')
  })

  it('rejects an item over 255 characters', () => {
    const result = validatePosOrderFields(
      'Alex',
      'x'.repeat(MAX_ITEM_LENGTH + 1),
      '4',
    )
    expect(result.errors.items).toBe(
      'Each item must be 255 characters or fewer.',
    )
  })

  it.each(['0', '241', '1.5', '1e2', 'abc', '-1'])(
    'rejects prep time %s',
    (value) => {
      const result = validatePosOrderFields('Alex', '1x Latte', value)
      expect(result.errors.estimatedPrepTime).toBe(
        'Enter a whole number of minutes between 1 and 240.',
      )
    },
  )

  it.each(['1', '240', '0010'])('accepts prep time %s', (value) => {
    const result = validatePosOrderFields('Alex', '1x Latte', value)
    expect(result.errors.estimatedPrepTime).toBeUndefined()
    expect(result.values?.estimatedPrepTime).toBe(Number(value))
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd frontend && npm test -- src/utils/orderForm.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement `orderForm.ts`**

```ts
export const MAX_PREP_TIME_MINUTES = 240
export const MAX_CUSTOMER_NAME_LENGTH = 255
export const MAX_ORDER_ITEMS = 20
export const MAX_ITEM_LENGTH = 255
export const MAX_ITEMS_INPUT_LENGTH = 2000

export interface FormErrors {
  customerName?: string
  items?: string
  estimatedPrepTime?: string
}

export interface ValidOrderFields {
  customerName: string
  orderItems: string[]
  estimatedPrepTime: number
}

export function splitOrderItems(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

export function validatePosOrderFields(
  customerName: string,
  items: string,
  estimatedPrepTime: string,
): { errors: FormErrors; values?: ValidOrderFields } {
  const errors: FormErrors = {}
  const trimmedName = customerName.trim()
  const orderItems = splitOrderItems(items)
  const trimmedPrep = estimatedPrepTime.trim()
  const parsedPrep = /^\d+$/.test(trimmedPrep) ? Number(trimmedPrep) : Number.NaN

  if (trimmedName.length === 0) {
    errors.customerName = 'Customer name is required.'
  } else if (trimmedName.length > MAX_CUSTOMER_NAME_LENGTH) {
    errors.customerName = `Customer name must be ${MAX_CUSTOMER_NAME_LENGTH} characters or fewer.`
  }

  if (orderItems.length === 0) {
    errors.items = 'Order items are required.'
  } else if (orderItems.length > MAX_ORDER_ITEMS) {
    errors.items = `Add at most ${MAX_ORDER_ITEMS} items.`
  } else if (orderItems.some((item) => item.length > MAX_ITEM_LENGTH)) {
    errors.items = `Each item must be ${MAX_ITEM_LENGTH} characters or fewer.`
  }

  if (
    !Number.isSafeInteger(parsedPrep) ||
    parsedPrep < 1 ||
    parsedPrep > MAX_PREP_TIME_MINUTES
  ) {
    errors.estimatedPrepTime = `Enter a whole number of minutes between 1 and ${MAX_PREP_TIME_MINUTES}.`
  }

  if (
    errors.customerName ||
    errors.items ||
    errors.estimatedPrepTime ||
    !Number.isSafeInteger(parsedPrep)
  ) {
    return { errors }
  }

  return {
    errors,
    values: {
      customerName: trimmedName,
      orderItems,
      estimatedPrepTime: parsedPrep,
    },
  }
}
```

- [ ] **Step 4: Run the unit tests to verify they pass**

Run: `cd frontend && npm test -- src/utils/orderForm.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the failing component test**

`frontend/src/components/PosOrderForm.test.tsx`:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PosOrderForm } from './PosOrderForm'
import { makeOrder } from '../test/factories'

function renderForm() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <PosOrderForm />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.restoreAllMocks())

describe('PosOrderForm', () => {
  it('submits the backend payload with split items', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 201,
      statusText: 'Created',
      json: async () => makeOrder(),
    } as Response)

    renderForm()
    await user.type(screen.getByLabelText(/Customer Name/i), 'Alex')
    await user.type(
      screen.getByLabelText(/Items/i),
      '1x Latte, 1x Croissant',
    )
    await user.type(screen.getByLabelText(/Estimated Prep Time/i), '4')
    await user.click(screen.getByRole('button', { name: /Add to Queue/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/orders',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          customerName: 'Alex',
          orderItems: ['1x Latte', '1x Croissant'],
          estimatedPrepTime: 4,
        }),
      }),
    )
    expect(await screen.findByText(/added for Alex/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 6: Run it to verify it fails**

Run: `cd frontend && npm test -- src/components/PosOrderForm.test.tsx`
Expected: FAIL — the request body still uses `items`/`estimatedPrepTimeMinutes`.

- [ ] **Step 7: Update `PosOrderForm`**

- Import `MAX_CUSTOMER_NAME_LENGTH`, `MAX_ITEMS_INPUT_LENGTH`, `MAX_PREP_TIME_MINUTES`, `validatePosOrderFields`, and the `FormErrors` type from `../utils/orderForm`; delete the local `FormErrors` interface and local `validatePosOrderFields`. Do not import `splitOrderItems` in the component — the validator already returns the split array.
- Destructure `{ errors: nextErrors, values }` from the validator; submit `values` when present.
- Payload:

```tsx
createOrderMutation.mutate(
  {
    customerName: values.customerName,
    orderItems: values.orderItems,
    estimatedPrepTime: values.estimatedPrepTime,
  },
  { onSuccess: (created) => { /* existing reset + confirmation */ } },
)
```

- Add `maxLength={MAX_CUSTOMER_NAME_LENGTH}` to the name input.
- Add `maxLength={MAX_ITEMS_INPUT_LENGTH}` and helper text `Separate items with commas or new lines.` to the textarea.
- Add `max={MAX_PREP_TIME_MINUTES}` to the number input.
- Keep the existing focus-on-first-error and error copy behavior.

- [ ] **Step 8: Run the tests to verify they pass**

Run: `cd frontend && npm test -- src/utils/orderForm.test.ts src/components/PosOrderForm.test.tsx`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add frontend/src/utils/orderForm.ts frontend/src/utils/orderForm.test.ts \
  frontend/src/components/PosOrderForm.tsx frontend/src/components/PosOrderForm.test.tsx
git commit -m "feat(frontend): submit and validate backend order items"
```

---

### Task 6: Order ticket contract and cancel confirmation

**Files:**
- Modify: `frontend/src/components/OrderTicket.tsx`
- Test: `frontend/src/components/OrderTicket.test.tsx`

**Interfaces:**
- `OrderTicketProps` adds `isConfirmingCancel?: boolean`, `onConfirmCancel?: (orderId: number) => void`, `onDismissCancel?: () => void`.
- Renders `order.orderItems.join(', ')`, `order.estimatedPrepTime` with `m` suffix, `formatDuration(order.waitingSeconds)`.
- When `isConfirmingCancel`, replaces the normal action row with a group labelled `Confirm cancellation of order #<id>` containing `Cancel this order?`, a `Yes, cancel` button, and a `Keep order` button.

- [ ] **Step 1: Write the failing tests**

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { OrderTicket } from './OrderTicket'
import { makeOrder } from '../test/factories'

describe('OrderTicket', () => {
  it('renders backend order fields', () => {
    render(
      <OrderTicket
        order={makeOrder({
          orderItems: ['1x Iced Latte', '1x Croissant'],
          estimatedPrepTime: 4,
          waitingSeconds: 90,
        })}
        onStart={vi.fn()}
        onCancel={vi.fn()}
      />,
    )

    expect(screen.getByText('1x Iced Latte, 1x Croissant')).toBeInTheDocument()
    expect(screen.getByText('4m')).toBeInTheDocument()
    expect(screen.getByText('01:30')).toBeInTheDocument()
  })

  it('asks for confirmation before cancelling', async () => {
    const user = userEvent.setup()
    const onConfirmCancel = vi.fn()
    const onDismissCancel = vi.fn()

    render(
      <OrderTicket
        order={makeOrder({ id: 12 })}
        isConfirmingCancel
        onStart={vi.fn()}
        onCancel={vi.fn()}
        onConfirmCancel={onConfirmCancel}
        onDismissCancel={onDismissCancel}
      />,
    )

    expect(screen.getByText('Cancel this order?')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Start order/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /Cancel order #12/i })).toBeNull()

    await user.click(screen.getByRole('button', { name: /Yes, cancel/i }))
    expect(onConfirmCancel).toHaveBeenCalledWith(12)

    await user.click(screen.getByRole('button', { name: /Keep order/i }))
    expect(onDismissCancel).toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd frontend && npm test -- src/components/OrderTicket.test.tsx`
Expected: FAIL — items/prep/wait use the old fields and confirmation does not exist.

- [ ] **Step 3: Update the component**

- Change the items paragraph to `{order.orderItems.join(', ')}`.
- Change both prep values to `{order.estimatedPrepTime}m`.
- Change wait to `{formatDuration(order.waitingSeconds)}`.
- Add the new props with `isConfirmingCancel = false` and the callbacks optional.
- Render the confirmation block before the normal action row:

```tsx
{isConfirmingCancel ? (
  <div
    role="group"
    aria-label={`Confirm cancellation of order #${order.id}`}
    className="mt-2.5 flex flex-col gap-2 border-t border-[var(--border-hairline)] pt-2.5"
  >
    <p className="text-xs font-medium text-[var(--ink-primary)]">
      Cancel this order?
    </p>
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onConfirmCancel?.(order.id)}
        className="inline-flex min-h-8 flex-1 items-center justify-center rounded bg-[var(--status-cancel-ink)] px-2.5 py-1 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        Yes, cancel
      </button>
      <button
        type="button"
        disabled={isBusy}
        onClick={onDismissCancel}
        className="inline-flex min-h-8 flex-1 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        Keep order
      </button>
    </div>
  </div>
) : (
  /* existing action row unchanged */
)}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd frontend && npm test -- src/components/OrderTicket.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/OrderTicket.tsx frontend/src/components/OrderTicket.test.tsx
git commit -m "feat(frontend): show backend order fields and confirm cancels"
```

---

### Task 7: Post-success cache surgery and cancel confirmation wiring

**Files:**
- Create: `frontend/src/utils/orders.ts`
- Test: `frontend/src/utils/orders.test.ts`
- Modify: `frontend/src/hooks/useOrders.ts`
- Modify: `frontend/src/components/PendingQueueLane.tsx`

**Interfaces:**
- Produces: `withoutOrder(orders: Order[] | undefined, orderId: number): Order[] | undefined`.
- Produces: `removeOrderFromListCaches(queryClient: QueryClient, orderId: number): void` (exported from `hooks/useOrders.ts` for tests).
- `useOrderAction` calls `removeOrderFromListCaches` on success, then invalidates `orderKeys.all`.

- [ ] **Step 1: Write the failing tests**

`frontend/src/utils/orders.test.ts`:

```ts
import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { withoutOrder } from './orders'
import { orderKeys, removeOrderFromListCaches } from '../hooks/useOrders'
import { makeOrder } from '../test/factories'

describe('withoutOrder', () => {
  it('filters a matching id and preserves undefined', () => {
    const first = makeOrder({ id: 1 })
    const second = makeOrder({ id: 2 })
    expect(withoutOrder([first, second], 1)).toEqual([second])
    expect(withoutOrder(undefined, 1)).toBeUndefined()
  })
})

describe('removeOrderFromListCaches', () => {
  it('removes the order from queue and status lists', () => {
    const client = new QueryClient()
    const order = makeOrder({ id: 7 })
    client.setQueryData(orderKeys.queue(), [order])
    client.setQueryData(orderKeys.list('IN_PROGRESS'), [order, makeOrder({ id: 8 })])

    removeOrderFromListCaches(client, 7)

    expect(client.getQueryData(orderKeys.queue())).toEqual([])
    expect(client.getQueryData(orderKeys.list('IN_PROGRESS'))).toEqual([
      expect.objectContaining({ id: 8 }),
    ])
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd frontend && npm test -- src/utils/orders.test.ts`
Expected: FAIL — modules/functions do not exist.

- [ ] **Step 3: Implement the helpers**

`frontend/src/utils/orders.ts` (the completed-list helper is added in Task 8):

```ts
import type { Order } from '../types/order'

export function withoutOrder(
  orders: Order[] | undefined,
  orderId: number,
): Order[] | undefined {
  return orders?.filter((order) => order.id !== orderId)
}
```

In `hooks/useOrders.ts`:

```ts
export function removeOrderFromListCaches(
  queryClient: QueryClient,
  orderId: number,
): void {
  queryClient.setQueryData<Order[]>(orderKeys.queue(), (orders) =>
    withoutOrder(orders, orderId),
  )
  queryClient.setQueriesData<Order[]>({ queryKey: orderKeys.lists() }, (orders) =>
    withoutOrder(orders, orderId),
  )
}
```

Import `QueryClient` as a type and `withoutOrder` from `../utils/orders`.

Update `useOrderAction`:

```ts
onSuccess: (order) => {
  removeOrderFromListCaches(queryClient, order.id)
  return queryClient.invalidateQueries({ queryKey: orderKeys.all })
},
```

- [ ] **Step 4: Run the cache tests to verify they pass**

Run: `cd frontend && npm test -- src/utils/orders.test.ts`
Expected: PASS.

- [ ] **Step 5: Wire the confirmation into the pending lane**

In `PendingQueueLane`:
- Add `const [confirmingCancelId, setConfirmingCancelId] = useState<number | null>(null)`.
- Rename the mutation callback to `handleConfirmCancel` and clear the confirmation first:

```ts
const handleConfirmCancel = useCallback(
  (orderId: number) => {
    setConfirmingCancelId(null)
    runOrderAction(orderId, 'cancel', cancelMutate)
  },
  [runOrderAction, cancelMutate],
)

const handleCancelRequest = useCallback((orderId: number) => {
  setConfirmingCancelId(orderId)
}, [])

const handleDismissCancel = useCallback(() => {
  setConfirmingCancelId(null)
}, [])
```

- Pass to each ticket:

```tsx
onCancel={handleCancelRequest}
isConfirmingCancel={confirmingCancelId === order.id}
onConfirmCancel={handleConfirmCancel}
onDismissCancel={handleDismissCancel}
```

- [ ] **Step 6: Run all frontend tests**

Run: `cd frontend && npm test`
Expected: PASS (existing + new).

- [ ] **Step 7: Commit**

```bash
git add frontend/src/utils/orders.ts frontend/src/utils/orders.test.ts \
  frontend/src/hooks/useOrders.ts frontend/src/components/PendingQueueLane.tsx
git commit -m "fix(frontend): remove acted orders from lane caches immediately"
```

---

### Task 8: Completed lane fields, turnaround, and row limit

**Files:**
- Modify: `frontend/src/utils/orders.ts`
- Modify: `frontend/src/utils/orders.test.ts`
- Modify: `frontend/src/components/CompletedLane.tsx`

**Interfaces:**
- Produces: `getRecentCompletedOrders(orders: Order[], limit = 20): Order[]` — sort by `completedAt` descending, break ties by `id` descending, null/invalid timestamps last, then slice.
- Completed rows show `order.orderItems.join(', ')`, `order.estimatedPrepTime`, and `Turnaround <mm:ss>` computed with `calculateTurnaroundSeconds(order.createdAt, order.completedAt)`; show `—` when null.
- When `orders.length > 20`, render `Showing the latest 20 completed orders.` above the list.

- [ ] **Step 1: Write the failing tests**

Append to `frontend/src/utils/orders.test.ts`:

```ts
import { getRecentCompletedOrders } from './orders'

describe('getRecentCompletedOrders', () => {
  it('sorts newest first and limits to 20', () => {
    const orders = Array.from({ length: 25 }, (_, index) =>
      makeOrder({
        id: index + 1,
        status: 'COMPLETED',
        completedAt: `2026-12-03T10:${String(index).padStart(2, '0')}:00`,
      }),
    )

    const visible = getRecentCompletedOrders(orders)

    expect(visible).toHaveLength(20)
    expect(visible[0].id).toBe(25)
    expect(visible[19].id).toBe(6)
  })

  it('puts missing completion timestamps last and tie-breaks by id', () => {
    const orders = [
      makeOrder({ id: 1, completedAt: null }),
      makeOrder({ id: 2, completedAt: '2026-12-03T10:00:00' }),
      makeOrder({ id: 3, completedAt: '2026-12-03T10:00:00' }),
    ]

    expect(getRecentCompletedOrders(orders).map((order) => order.id)).toEqual([
      3, 2, 1,
    ])
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd frontend && npm test -- src/utils/orders.test.ts`
Expected: FAIL — `getRecentCompletedOrders` does not exist.

- [ ] **Step 3: Implement the helper**

```ts
import { parseServerTimestamp } from './formatters'

export const COMPLETED_ORDER_LIMIT = 20

export function getRecentCompletedOrders(
  orders: Order[],
  limit = COMPLETED_ORDER_LIMIT,
): Order[] {
  return [...orders]
    .sort((a, b) => {
      const aTime = parseServerTimestamp(a.completedAt)
      const bTime = parseServerTimestamp(b.completedAt)
      const aValue = aTime ?? Number.NEGATIVE_INFINITY
      const bValue = bTime ?? Number.NEGATIVE_INFINITY
      if (aValue !== bValue) return bValue - aValue
      return b.id - a.id
    })
    .slice(0, limit)
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd frontend && npm test -- src/utils/orders.test.ts`
Expected: PASS.

- [ ] **Step 5: Update `CompletedLane`**

- Replace the inline `parseTimestamp` and `useMemo` sort with:

```ts
const sortedOrders = useMemo(
  () => getRecentCompletedOrders(orders ?? []),
  [orders],
)
```

- Render `order.orderItems.join(', ')`, `order.estimatedPrepTime`, and the turnaround line:

```tsx
<div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--ink-muted)]">
  <span>Prep {order.estimatedPrepTime}m</span>
  <span>
    Turnaround{' '}
    {turnaroundSeconds === null ? '—' : formatDuration(turnaroundSeconds)}
  </span>
</div>
```

Compute per row:

```ts
const turnaroundSeconds = calculateTurnaroundSeconds(
  order.createdAt,
  order.completedAt,
)
```

- If `(orders?.length ?? 0) > COMPLETED_ORDER_LIMIT`, render the truncation note before the `<ol>`.
- Keep skeletons, error banner, and empty state unchanged.

- [ ] **Step 6: Run the frontend tests**

Run: `cd frontend && npm test`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/utils/orders.ts frontend/src/utils/orders.test.ts \
  frontend/src/components/CompletedLane.tsx
git commit -m "feat(frontend): show completed turnaround and cap rows"
```

---

### Task 9: Metrics header mapping and manual-only spinner

**Files:**
- Modify: `frontend/src/components/MetricsHeader.tsx`
- Test: `frontend/src/components/MetricsHeader.test.tsx`

**Interfaces:**
- `Avg Wait` uses `formatMinutes(m.averageWaitMinutes)`.
- `Turnaround` uses `formatMinutes(m.averageTurnaroundMinutes)`.
- `isSpinning` is `isManualRefreshing` only; background `isFetching` must not animate the refresh icon.

- [ ] **Step 1: Write the failing test**

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MetricsHeader } from './MetricsHeader'

vi.mock('../hooks/useOrders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../hooks/useOrders')>()
  return {
    ...actual,
    useQueueMetrics: () => ({
      data: {
        pendingCount: 1,
        inProgressCount: 2,
        completedCount: 3,
        averageWaitMinutes: 2.38,
        averageTurnaroundMinutes: 6.5,
      },
      isPending: false,
      isError: false,
      error: null,
      isFetching: true,
    }),
  }
})

describe('MetricsHeader', () => {
  it('renders minute metrics as mm:ss and does not spin on background fetches', () => {
    const client = new QueryClient()
    const { container } = render(
      <QueryClientProvider client={client}>
        <MetricsHeader />
      </QueryClientProvider>,
    )

    expect(screen.getByText('02:23')).toBeInTheDocument()
    expect(screen.getByText('06:30')).toBeInTheDocument()
    expect(container.querySelector('.animate-spin')).toBeNull()
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd frontend && npm test -- src/components/MetricsHeader.test.tsx`
Expected: FAIL — the old fields render `00:00`, and `isFetching` adds `animate-spin`.

- [ ] **Step 3: Update `MetricsHeader`**

- Import `formatMinutes` instead of `formatDuration`.
- KPI formatters:

```ts
{ label: 'Avg Wait', formatValue: (m) => formatMinutes(m.averageWaitMinutes) },
{ label: 'Turnaround', formatValue: (m) => formatMinutes(m.averageTurnaroundMinutes) },
```

- Destructure `{ data, error, isPending, isError }` (remove `isFetching`).
- `const isSpinning = isManualRefreshing`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd frontend && npm test -- src/components/MetricsHeader.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/MetricsHeader.tsx frontend/src/components/MetricsHeader.test.tsx
git commit -m "fix(frontend): map minute metrics and spin only on manual refresh"
```

---

### Task 10: README contract and full verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update the REST API table**

Replace the table rows with:

```md
| `POST` | `/orders` | Create a new order (`PENDING`) |
| `GET` | `/orders` | List orders by `?status=` (defaults to `PENDING`) |
| `GET` | `/orders/queue` | Fetch `PENDING` orders sorted by SJF + Aging priority |
| `PATCH` | `/orders/{id}/start` | Transition `PENDING` → `IN_PROGRESS` |
| `PATCH` | `/orders/{id}/complete` | Transition `IN_PROGRESS` → `COMPLETED` |
| `PATCH` | `/orders/{id}/cancel` | Cancel a `PENDING` order (`CANCELLED`) |
| `GET` | `/orders/metrics` | Queue KPIs and average wait/turnaround minutes |
```

Remove the `GET /orders/{id}` row (no such backend endpoint).

- [ ] **Step 2: Update the sample payloads**

Create request:

```json
{
  "customerName": "Alex",
  "orderItems": ["1x Iced Latte", "1x Croissant"],
  "estimatedPrepTime": 4
}
```

Queue response:

```json
[
  {
    "id": 12,
    "customerName": "Alex",
    "orderItems": ["1x Iced Latte", "1x Croissant"],
    "estimatedPrepTime": 4,
    "status": "PENDING",
    "waitingSeconds": 90,
    "priorityScore": 3.25,
    "createdAt": "2026-11-14T13:30:00",
    "startedAt": null,
    "completedAt": null
  }
]
```

Metrics response:

```json
{
  "pendingCount": 4,
  "inProgressCount": 2,
  "completedCount": 19,
  "averageWaitMinutes": 2.38,
  "averageTurnaroundMinutes": 6.42
}
```

Add a note under the samples:

```md
`createdAt`, `startedAt`, and `completedAt` are server-local `LocalDateTime`
values without an offset; the UI displays them verbatim. `waitingSeconds` is in
seconds. `averageWaitMinutes` is the mean `startedAt - createdAt` over
`COMPLETED` orders; `averageTurnaroundMinutes` is the mean
`completedAt - createdAt` over `COMPLETED` orders. Both averages are in minutes.
`CANCELLED` is a terminal status and cancelled orders are excluded from the
PENDING queue.
```

- [ ] **Step 3: Run backend focused tests**

Run: `cd backend && ./mvnw -Dtest=OrderServiceImplTest test`
Expected: PASS.

- [ ] **Step 4: Run the full backend suite (PostgreSQL available)**

Run: `cd backend && ./mvnw test`
Expected: PASS. If the local PostgreSQL from the README is not running, report that the `@SpringBootTest` context test could not run and keep the focused test result.

- [ ] **Step 5: Run frontend verification**

```bash
cd frontend
npm ci
npm run lint
npm run build
npm test
```

Expected: all pass. `npm run build` type-checks tests too.

- [ ] **Step 6: Smoke-test the real flow**

With the backend running and the frontend dev server up:
1. Create `Alex` with `1x Iced Latte, 1x Croissant` and prep `4`; card shows both items, `4m`, wait `00:00`–`00:03`.
2. Click Start; card moves to In Progress and wait stops updating.
3. Cancel a different PENDING order; confirmation appears, `Yes, cancel` removes it with no error.
4. Complete an In Progress order; it appears in Completed with a `Turnaround mm:ss` value.
5. Header shows counts and non-zero average minutes once data exists; the refresh icon does not spin on the 3-second poll.
6. Stop the backend; error banners appear and the 4xx/no-retry behavior does not spam requests.

- [ ] **Step 7: Check the diff**

Run: `git status --short && git diff --stat`
Expected: only intended frontend/backend/README files are changed; the pre-existing `backend/.gitignore` modification remains untouched.

- [ ] **Step 8: Commit**

```bash
git add README.md
git commit -m "docs: document backend order and metrics contract"
```

---

## Self-Review Notes

- Spec coverage: backend cancellation (Task 1), backend turnaround (Task 2), all ten frontend gaps (Tasks 3–9), README (Task 10).
- Ten gaps mapped: cancel confirmation (Task 6/7), completed turnaround (Task 8), completed row limit (Task 8), input max/maxLength (Task 5), click-race (Task 7), `mm:ss` (Task 4), manual-only spinner (Task 9), timezone-safe timestamps (Task 4), skip 4xx retries (Task 3), frontend tests (Tasks 3–9).
- Type consistency: `orderItems`/`estimatedPrepTime`/`waitingSeconds`/`averageWaitMinutes`/`averageTurnaroundMinutes` are used identically across tasks.
- Out of scope by request: renaming backend fields, adding `GET /orders/{id}`, cancelled-order history UI, and changing `completeOrder`'s PENDING behavior.
