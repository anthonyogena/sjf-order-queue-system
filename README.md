# PrintForge — Print, 3D Printing & CNC Lab Queue

A campus lab job queue for **document printing, photo batches, 3D printing, and CNC milling**, powered by **pure non-preemptive Shortest Job First (SJF)** scheduling. Short jobs such as a two-page handout clear the queue immediately, while longer 3D prints or thesis bindings wait for an off-peak gap instead of being artificially aged forward.

The application exposes three routes:

- `/` — **PrintForge Self-Service Kiosk**: choose lab presets, build a batch, submit jobs, and track your tickets.
- `/how-it-works` — **How Queue Order Works**: visual guide to PrintForge's pure SJF ordering, category burst formulas, and OS metrics.
- `/staff` — **PrintForge Staff Console** (`/operator` redirects to `/staff`): Staff ID + Passcode sign-in gate to monitor the SJF queue, start/complete/cancel jobs, and view queue KPIs.

---

## Architecture & Tech Stack

```text
sjf-order-queue-system/
├── backend/          # Java 21 + Spring Boot 4.1.1 REST API + PostgreSQL
├── frontend/         # React 19 + TypeScript + Vite + TanStack Query
└── README.md
```

### Scheduling Rules

`GET /api/orders/queue` returns only `PENDING` jobs in strict SJF order:

1. **Shortest upfront burst first** — ascending `estimatedPrepTime` (the job's estimated duration in minutes).
2. **FIFO tie-break** — equal burst times fall back to ascending `createdAt`, then ascending `id`.
3. **No aging** — waiting time never changes a job's rank. A 90-minute 3D print does not jump ahead of a fresh 1-minute print.
4. **Non-preemptive** — once a technician starts a job, it runs to completion without interruption.

The legacy `priorityScore` field remains in the response for client compatibility, but it is now simply the fixed upfront burst time and never drifts over time.

---

## Local Setup

### 1. Prerequisites
- **Java 21** (JDK 21+)
- **PostgreSQL 15+** running locally on port `5432`
- **Node.js 20+** (for `frontend/`)

### 2. Database & Backend (`backend/`)
1. Create a PostgreSQL database (default configuration expects `sjf_queue`).
2. Copy the environment template inside `backend/`:
   ```bash
   cd backend
   cp .env.example .env
   ```
3. Fill in your local PostgreSQL credentials in `backend/.env`:
   ```env
   DB_URL=jdbc:postgresql://localhost:5432/sjf_queue
   DB_USERNAME=postgres
   DB_PASSWORD=your_postgres_password
   ```
4. Start the Spring Boot server (runs on `http://localhost:8080`):
   ```bash
   ./mvnw spring-boot:run
   ```

### 3. Frontend (`frontend/`)
1. Install dependencies and start the dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
2. The frontend calls `http://localhost:8080/api` by default. Override it with `VITE_API_BASE_URL` if needed.

---

## REST API Reference

Base URL: `http://localhost:8080/api`

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/auth/staff/login` | Authenticate with Staff ID + Passcode to obtain a Bearer token |
| `POST` | `/orders` | Create a new `PENDING` lab job |
| `POST` | `/orders/checkout` | Submit multi-job `multipart/form-data` checkout with optional file uploads |
| `GET` | `/orders` | List orders by `?status=` (defaults to `PENDING`) |
| `GET` | `/orders/queue` | Fetch `PENDING` jobs sorted by pure non-preemptive SJF |
| `GET` | `/orders/{id}/file` | Download uploaded job file (Staff Bearer auth required) |
| `PATCH` | `/orders/{id}/start` | Transition `PENDING` → `IN_PROGRESS` (Staff Bearer auth required) |
| `PATCH` | `/orders/{id}/complete` | Transition `IN_PROGRESS` → `COMPLETED` (Staff Bearer auth required) |
| `PATCH` | `/orders/{id}/pickup` | Confirm counter pickup (`COMPLETED` → `PICKED_UP`, Staff Bearer auth required) |
| `PATCH` | `/orders/{id}/cancel` | Cancel a `PENDING` job (`CANCELLED`, Staff Bearer auth required) |
| `GET` | `/orders/archive` | List `PICKED_UP` and `CANCELLED` orders sorted by most recent activity |
| `GET` | `/orders/metrics` | Queue counts, OS wait/turnaround averages, and collected PHP (`₱`) revenue |

### Sample Payloads

#### `POST /api/orders` — Request
```json
{
  "customerName": "Alex",
  "orderItems": ["lab_report_2p.pdf (Document Print)"],
  "estimatedPrepTime": 4
}
```

A blank requester name is serialized by the UI as `"Station Guest"`.

#### `GET /api/orders/queue` — Response (`200 OK`)
```json
[
  {
    "id": 12,
    "customerName": "Alex",
    "orderItems": ["lab_report_2p.pdf (Document Print)"],
    "estimatedPrepTime": 4,
    "status": "PENDING",
    "createdAt": "2026-11-14T13:30:00",
    "startedAt": null,
    "completedAt": null,
    "waitingSeconds": 90,
    "priorityScore": 4.0
  }
]
```

#### `GET /api/orders/metrics` — Response (`200 OK`)
```json
{
  "pendingCount": 4,
  "inProgressCount": 2,
  "completedCount": 19,
  "averageWaitMinutes": 2.38,
  "averageTurnaroundMinutes": 6.42
}
```

`createdAt`, `startedAt`, and `completedAt` are server-local `LocalDateTime` values without an offset; the UI displays the wall-clock time verbatim. `waitingSeconds` is in seconds. `averageWaitMinutes` is the mean `startedAt - createdAt` over `COMPLETED` orders; `averageTurnaroundMinutes` is the mean `completedAt - createdAt` over `COMPLETED` orders. Both averages are in minutes and render as `mm:ss` in the dashboard. `CANCELLED` is a terminal status, and cancelled jobs are excluded from the PENDING queue.

#### Error Response Format (`400` / `404` / `409`)
```json
{
  "timestamp": "2026-11-14T13:35:00Z",
  "status": 409,
  "error": "Conflict",
  "message": "Only PENDING orders can be cancelled.",
  "path": "/api/orders/12/cancel"
}
```

---

## Verification

### Backend
```bash
cd backend
./mvnw test
```

### Frontend
```bash
cd frontend
npm test
npm run build
npm run lint
```

---

## Git Workflow for Contributors

1. **Never initialize a nested Git repo** inside `frontend/` (if a scaffolding tool creates `frontend/.git`, delete it immediately).
2. Branch off `main` using descriptive names:
   ```bash
   git checkout -b feat/pos-order-entry
   ```
3. Push your branch and open a **Pull Request** into `main` referencing your GitHub Issue (e.g., `Closes #2`).
