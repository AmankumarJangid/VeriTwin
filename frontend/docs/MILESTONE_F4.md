# Milestone F4 — Lifecycle Timeline & Retailer Inventory Operations

> **Module:** Retailer (`/(retailer)`)  
> **Role:** `RETAILER` (TimeHouse Retail — `retail@veritwin.dev`)  
> **API Contracts:** `GET /api/retailer/inventory?status=IN_TRANSIT|IN_RETAIL`, `POST /api/retailer/twins/:twinId/events`, `GET /api/retailer/consumers/lookup`, `POST /api/retailer/twins/:twinId/sell`

---

## 1. What Milestone F4 Does

Milestone F4 manages the **retail intake and verification lifecycle** after products leave the factory. It bridges the critical transition between factory dispatch and consumer handover:

```
Factory (Manufacturer)
        │
        │ DISPATCHED_TO_RETAIL
        ▼
   [IN_TRANSIT] ────► Retailer: "Mark Received" (RECEIVED_AT_RETAIL)
                             │
                             ▼
                        [IN_RETAIL]
                             │
            ┌────────────────┴────────────────┐
            ▼                                 ▼
   "Log Inspection"                  "Point of Sale Handover"
     (INSPECTED)                           (FIRST_SALE)
   Condition: OK / Damaged / Suspicious    To Consumer (Riya / Arjun)
```

### Key Capabilities:

1. **Dual-Segmented Store Inventory Hub (`/retailer`)**:
   * **Incoming Tab (`IN_TRANSIT`)**: Displays pending shipments dispatched by manufacturers to this specific store.
     * Shows factory dispatch date, product info, SKU, and serial number.
     * **"Mark Received" Action**: One-tap intake confirmation that transitions the twin state from `IN_TRANSIT` to `IN_RETAIL`.
   * **In Store Tab (`IN_RETAIL`)**: Displays live floor inventory ready for customer inspection and sale.
     * Shows reception date, MRP, condition status, and quick actions.
     * **"Log Inspection" Action**: Opens the condition appraisal modal.
     * **"Sell (POS)" Action**: Direct jump to Point of Sale handover terminal.

2. **Store Intake Inspection Flow (`INSPECTED`)**:
   * Retailers inspect physical goods on arrival to certify authenticity and physical condition.
   * Condition selector pills:
     * 🟢 **OK** — Item in pristine condition, authentic mark verified, packaging sealed.
     * 🟡 **DAMAGED** — Box, strap, or crystal defect detected during intake.
     * 🔴 **SUSPICIOUS** — Inconsistent engraving, suspected grey-market diversion, or watermark mismatch.
   * Free-text notes input (e.g. *"Checked serial laser engraving, movement ticks verified, packaging seals intact"*).
   * Appends an immutable `INSPECTED` block to the twin's SHA-256 provenance chain without changing ownership status.

3. **Retailer Twin Detail & Role-Masked Provenance View**:
   * Retailer-scoped twin master view showing product specs and arrival history.
   * **Masked Lifecycle Timeline**: Renders the complete vertical timeline from genesis (`MANUFACTURED` ➔ `QA_PASSED` ➔ `DISPATCHED_TO_RETAIL` ➔ `RECEIVED_AT_RETAIL` ➔ `INSPECTED`).
   * Privacy masking: Internal factory worker IDs are masked to role titles (`Manufacturer Staff`), while retailer staff actions are clearly displayed.
   * Expandable SHA-256 cryptographic hashes for full chain auditability.

4. **Live Inventory Counts & Badge Synchronization**:
   * Segmented control displays live count badges: `Incoming (X)` vs `In Store (Y)`.
   * Real-time list updates and badge decrements/increments upon receiving or inspecting units.

---

## 2. How It Is Done (Technical & Implementation Architecture)

```mermaid
sequenceDiagram
    autonumber
    actor Store as Retailer Staff (App)
    participant Expo as React Native (Expo)
    participant API as Node/Express API
    participant DB as PostgreSQL

    Note over Store,DB: INTAKE STEP: Receiving Shipment
    Store->>Expo: Opens "Incoming" tab in Inventory
    Expo->>API: GET /api/retailer/inventory?status=IN_TRANSIT
    API->>DB: Query twins WHERE current_retailer_id = store AND status = 'IN_TRANSIT'
    DB-->>API: Return twins list + counts
    API-->>Expo: 200 OK { twins: [...], counts: { IN_TRANSIT: 3, IN_RETAIL: 12 } }

    Store->>Expo: Taps "Mark Received" on Twin
    Expo->>API: POST /api/retailer/twins/:id/events { event_type: "RECEIVED_AT_RETAIL", notes: "Received at store" }
    API->>DB: Verify twin assigned to caller's retailer organization
    API->>DB: Validate state transition (IN_TRANSIT -> IN_RETAIL)
    API->>DB: UPDATE digital_twins SET status = 'IN_RETAIL'
    API->>DB: Append RECEIVED_AT_RETAIL event + compute next SHA-256 hash
    DB-->>API: OK
    API-->>Expo: 201 Created { event, twin_status: "IN_RETAIL" }
    Expo-->>Store: Toast: "Unit marked received", moves item to "In Store" tab

    Note over Store,DB: INSPECTION STEP: Condition Appraisal
    Store->>Expo: Taps "Log Inspection" on In-Store Twin
    Expo->>Store: Opens Inspection Bottom Sheet (Condition: OK / DAMAGED / SUSPICIOUS, Notes)
    Store->>Expo: Selects "OK", enters notes, taps "Submit Inspection"
    Expo->>API: POST /api/retailer/twins/:id/events { event_type: "INSPECTED", metadata: { condition: "OK" }, notes: "..." }
    API->>DB: Append INSPECTED event + forward-link SHA-256 hash
    DB-->>API: OK
    API-->>Expo: 201 Created
    Expo-->>Store: Timeline updated with verified block
```

### Key Technical Components:

| File / Component | Purpose |
|---|---|
| [`src/app/(retailer)/index.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(retailer)/index.tsx) | Dual-tab inventory screen (`IN_TRANSIT` vs `IN_RETAIL`), counter badges, "Mark Received" trigger, and "Log Inspection" modal. |
| [`src/api/retailer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/retailer.ts) | Retailer API client methods: `getInventory`, `createEvent`, `lookupConsumer`, `sellTwin`, `getSales`. |
| [`src/components/ui/Timeline.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/Timeline.tsx) | Vertical timeline component displaying event types, actor roles, notes, and expandable SHA-256 hashes. |
| [`src/components/ui/StatusBadge.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/StatusBadge.tsx) | Theme-consistent badge mapping `IN_TRANSIT` (purple) and `IN_RETAIL` (orange). |
| [`backend/api/src/services/twinStateMachine.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/services/twinStateMachine.ts) | Backend state machine validating allowed transitions and rejecting invalid jumps with `409 INVALID_STATE_TRANSITION`. |
| [`backend/api/src/modules/retailer/retailer.controller.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/modules/retailer/retailer.controller.ts) | Express controller enforcing store assignment check and appending verified blockchain events. |
