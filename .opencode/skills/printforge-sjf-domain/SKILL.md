---
name: printforge-sjf-domain
description: Enforce PrintForge pure non-preemptive SJF scheduling rules, batch splitting, file storage/download contracts, staff authentication, PHP pricing formulas, and OS rubric telemetry.
---

# PrintForge SJF Domain & Architecture Rules

## 1. Pure Non-Preemptive Shortest Job First (SJF)
- Active `PENDING` queue (`GET /api/orders/queue`) MUST sort strictly by:
  1. `estimatedPrepTime` ASC (upfront Burst Time `BT` in minutes)
  2. `createdAt` ASC (Arrival Time `AT` FIFO tie-break)
  3. `id` ASC (deterministic tie-break)
- **Zero dynamic aging:** Waiting time never alters a job's rank.
- **Non-preemptive:** Once a job transitions to `IN_PROGRESS`, it runs to completion without preemption.

## 2. Multi-Item Checkout Splitting & Lifecycle
- **Batch Splitting (`1 checkout → N orders`):** Submitting a multi-item checkout via `POST /api/orders/batch` (`multipart/form-data`) generates one shared `batchCode` (e.g., `PF-2026-0042`) and persists **one independent `PENDING` `Order` per machine job** so short jobs execute immediately without head-of-line blocking.
- **Process State Lifecycle:** `PENDING` → `IN_PROGRESS` → `COMPLETED` → `PICKED_UP` (plus `PENDING` → `CANCELLED`).
- **Pickup Archive:** `PICKED_UP` and `CANCELLED` orders move out of active lanes into the Pickup Archive (`GET /api/orders/archive`).

## 3. Direct Backend File Storage & Staff Authentication
- **File Storage:** Uploaded files from `POST /api/orders/batch` are stored under `app.storage.upload-dir` (`./uploads/`, gitignored) with `originalFileName` and `storedFilePath` persisted on `Order`. Public DTOs expose only `hasFile` and `originalFileName`, never internal filesystem paths.
- **Staff Authentication:**
  - `POST /api/auth/staff/login` accepts `{ "staffId": "...", "passcode": "..." }` and returns `{ "token": "...", "staffId": "...", "role": "STAFF" }` on valid credentials or `401 Unauthorized` (`ApiError`).
  - Protected endpoints requiring `Authorization: Bearer <token>`: `PATCH /api/orders/*/start`, `/complete`, `/cancel`, `/pickup`, and `GET /api/orders/*/file`.
  - Authenticated actions extract `staffId` from the verified token and persist audit attribution (`startedBy`, `completedBy`, `cancelledBy`, `pickedUpBy`).
  - Public endpoints: `POST /api/orders`, `POST /api/orders/batch`, `GET /api/orders/queue`, `GET /api/orders`, `GET /api/orders/metrics`, and `POST /api/auth/staff/login`.

## 4. Pricing (`₱`) & Burst Time (`BT`) Formulas
- **Document Print** (`.pdf`, `.docx`): `BT = max(1, ceil((pages * copies) / (duplex ? 16 : 10)))` min; `Price = (colorMode === 'COLOR' ? 10 : 3) * pages * copies`
- **Photo Batch** (`.png`, `.jpg`, `.jpeg`): `BT = max(1, ceil(quantity * (photoSize === 'A4' ? 1.5 : 0.75)))` min; `Price = quantity * (photoSize === '4x6' ? 15 : photoSize === '5x7' ? 25 : 45)`
- **3D Print** (`.stl`, `.3mf`, `.obj`): `BT = max(5, ceil(filamentGrams * (quality === 'FINE' ? 1.4 : quality === 'DRAFT' ? 0.7 : 1.0)))` min; `Price = 50 + filamentGrams * (material === 'PLA' ? 8 : material === 'PETG' ? 10 : 12)`
- **CNC Milling** (`.gcode`, `.dxf`, `.step`): `BT = stockMaterial === 'ALUMINUM' ? (complexity === '3D_RELIEF' ? 90 : 45) : (complexity === '3D_RELIEF' ? 50 : 25)` min; `Price = (stockMaterial === 'ACRYLIC' ? 120 : stockMaterial === 'PLYWOOD' ? 150 : 280) * (complexity === '3D_RELIEF' ? 1.5 : 1.0)`

## 5. OS Rubric Telemetry
- **Arrival Time (`AT`):** `createdAt`
- **Burst Time (`BT`):** `estimatedPrepTime` (minutes)
- **Waiting Time (`WT`):** `startedAt - createdAt` (frozen on start; live elapsed while `PENDING`)
- **Turnaround Time (`TAT`):** `completedAt - createdAt`
- Surface explicit `#1 NEXT` / `#2` / `#3` queue badges, the Live SJF Execution Gantt Strip, per-job `AT · BT · WT · TAT`, and `Avg Wait` / `Avg Turnaround` / `Revenue (₱)`.
