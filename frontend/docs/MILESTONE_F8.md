# Milestone F8 — Manufacturer Analytics, Audit Feed & Bulk Batch Events

> **Modules:** Manufacturer Analytics Dashboard (`/(manufacturer)/(tabs)/index`), Global Audit Feed (`/(manufacturer)/audit`), Bulk Batch Operations (`/(manufacturer)/(tabs)/batches`)  
> **Role:** `MANUFACTURER` (`maker@veritwin.dev`)  
> **API Contracts:** `GET /api/manufacturer/analytics/overview?days=7|30|90`, `GET /api/manufacturer/audit`, `POST /api/manufacturer/batches/:batchId/events`

---

## 1. What Milestone F8 Does

Milestone F8 gives manufacturers **fleet-wide visibility, counterfeit monitoring, and batch-scale lifecycle control**:

1. **Manufacturer Analytics Dashboard (`/(manufacturer)/(tabs)/index`)**:
   * **Analytics Window Toggle (`7d` / `30d` / `90d`)**: Dynamically queries `GET /api/manufacturer/analytics/overview?days=` with pull-to-refresh and `useFocusEffect` updates.
   * **2×2 KPI Cards**: Live totals for Products, Batches, Minted Twins, and Verifications (`scans`) with direct shortcuts.
   * **Twin Lifecycle Breakdown**: Proportional stacked horizontal bar across `MANUFACTURED`, `QA_PASSED`, `IN_TRANSIT`, `IN_RETAIL`, and `SOLD` with unit legend counts.
   * **Verification Method Split & Verdicts**: Watermark vs Signed QR split bar, live `QR Fallback %` badge, and verdict count cards (`GENUINE`, `ALREADY_CLAIMED`, `FAKE`).
   * **Scans Per Day Chart**: Daily stacked bar chart distinguishing primary watermark reads from fallback QR reads.
   * **Clone Alerts Monitor**: Surfaces twins flagged with `>= 3` non-owner `ALREADY_CLAIMED` scans in the selected window, tapping straight into `/(manufacturer)/twins/[id]`.

2. **Global Audit Feed (`/(manufacturer)/audit`)**:
   * Fetches immutable SHA-256 lifecycle events across all manufacturer twins via `GET /api/manufacturer/audit` with pagination (`Load More Events`) and pull-to-refresh.
   * Horizontal event-type filter chips (`All Events`, `Minted`, `QA Passed`, `Dispatched`, `Received`, `Inspected`, `First Sale`, `Resold`).
   * Displays serial number, event type, actor role/name, timestamp, notes, tap-to-copy SHA-256 hash pill, and one-tap navigation to the twin ledger.

3. **Bulk Batch Events (`/(manufacturer)/(tabs)/batches`)**:
   * Adds a `"Bulk QA / Dispatch Batch"` action on batches with minted units (`POST /api/manufacturer/batches/:batchId/events`).
   * Supports `QA_PASSED` and `DISPATCHED_TO_RETAIL` (with destination retailer selection via `GET /api/manufacturer/retailers` and notes).
   * Displays an execution summary showing `UPDATED` count alongside `SKIPPED` unit reasons/current statuses.

---

## 2. Key Technical Components

| File / Component | Purpose |
|---|---|
| [`src/app/(manufacturer)/(tabs)/index.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/(tabs)/index.tsx) | Analytics dashboard (`7/30/90d` toggle, KPI grid, lifecycle stacked bar, method split, daily scan chart, clone alerts, and Audit Feed shortcut). |
| [`src/app/(manufacturer)/audit.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/audit.tsx) | Global audit trail with `event_type` filtering, pagination, copyable SHA-256 hashes, and twin navigation. |
| [`src/app/(manufacturer)/(tabs)/batches.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/(tabs)/batches.tsx) | Batch list with focus refresh, Retry error state, and Bulk QA/Dispatch modal (`updated`/`skipped` report). |
| [`src/app/(manufacturer)/_layout.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/_layout.tsx) | Registered `audit` on the Manufacturer `<Stack>`. |
| [`src/api/manufacturer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/manufacturer.ts) | Added `getAnalyticsOverview`, `getAuditFeed` (with existing `bulkBatchEvents`) typed against [`src/types/api.ts`](file:///D:/mini_project/VeriTwin/frontend/src/types/api.ts). |
