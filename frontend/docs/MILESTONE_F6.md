# Milestone F6 — Retailer POS Handover & Consumer Digital Vault

> **Modules:** Retailer POS & Sales (`/(retailer)/(tabs)/pos`, `/(retailer)/sell/[twinId]`, `/(retailer)/(tabs)/sales`), Consumer Vault & Activity (`/(consumer)/(tabs)/index`, `/(consumer)/vault/[twinId]`, `/(consumer)/(tabs)/activity`)  
> **Roles:** `RETAILER` (`retail@veritwin.dev`), `CONSUMER` (`riya@veritwin.dev`, `arjun@veritwin.dev`)  
> **API Contracts:** `GET /api/retailer/consumers/lookup`, `POST /api/retailer/twins/:twinId/sell`, `GET /api/retailer/sales`, `GET /api/consumer/vault`, `GET /api/consumer/vault/:twinId`

---

## 1. What Milestone F6 Does

Milestone F6 completes the **first-hand luxury sale and consumer ownership custody loop**. An authorized retailer transfers an `IN_RETAIL` unit to a verified consumer at Point of Sale (`FIRST_SALE`), transitioning the digital twin to `SOLD` and anchoring the item inside the consumer's personal **Digital Vault**:

```
Retailer Floor Unit [IN_RETAIL]
        │
        ▼ (Retailer POS: Lookup Consumer Email → Confirm First Sale)
POST /api/retailer/twins/:twinId/sell
        │
        ├──► Twin Status → SOLD · current_owner_id = Consumer
        ├──► Appends FIRST_SALE event to SHA-256 hash chain
        └──► Appears in Retailer Sales Ledger + Consumer Digital Vault
                  │
                  ├──► Consumer Vault List (/(consumer)/(tabs))
                  ├──► Ownership Certificate Detail (/(consumer)/vault/[twinId])
                  └──► Ownership Activity Feed (/(consumer)/(tabs)/activity)
```

### Key Capabilities Built:

1. **Retailer Point of Sale (POS) Handover (`/(retailer)/(tabs)/pos` & `/sell/[twinId]`)**:
   * Accepts pre-selected units via route parameters (from Inventory, Retailer Twin Detail, or `scan-result` `SELL` action) or via an in-store unit picker modal (`GET /api/retailer/inventory?status=IN_RETAIL`).
   * **Consumer Vault Lookup**: Verifies customer account by email (`GET /api/retailer/consumers/lookup?email=`) with quick-fill chips for seeded demo accounts (`riya@veritwin.dev`, `arjun@veritwin.dev`) and masked email confirmation.
   * **Sale & Invoice Registration**: Editable sale price (prefilled with catalog MRP), auto-generated invoice number, and transaction notes.
   * **Confirmation & Receipt**: Confirmation prompt prior to executing `POST /api/retailer/twins/:twinId/sell`, followed by a Sale Receipt modal displaying buyer, invoice number, serial number, total paid, and `"Scan / Sell Next Unit"` reset.

2. **Retailer Sales Ledger (`/(retailer)/(tabs)/sales`)**:
   * Fetches completed `FIRST_SALE` transactions via `GET /api/retailer/sales` with `useFocusEffect` auto-refresh and pull-to-refresh.
   * Displays total revenue summary card, invoice numbers, serial numbers, buyer names, and sale timestamps.

3. **Consumer Navigation Architecture (`/(consumer)`)**:
   * Restructured `src/app/(consumer)/_layout.tsx` into the canonical outer `<Stack>` navigator with nested `(tabs)` (`index`, `transfer`, `scan`, `activity`, `profile`) and stack detail screen `vault/[twinId]`.
   * Updated `PhonePeTabBar` `hiddenRoutes` to auto-hide the bottom tab bar on `vault/[twinId]`.

4. **Consumer Digital Vault List (`/(consumer)/(tabs)/index`)**:
   * Fetches owned digital twins via `GET /api/consumer/vault` with `useFocusEffect` refresh, pull-to-refresh, and Retry error state.
   * Displays registered items count KPI card and tappable item cards showing serial number, acquisition channel (`Original Owner` vs `Verified P2P`), `"Transfer Pending"` badge when `has_active_transfer` is `true`, acquisition date, and appraised MRP.
   * Empty state includes a `"Verify & Claim Product"` CTA routing to the consumer scanner tab.

5. **Consumer Vault Item Detail / Ownership Certificate (`/(consumer)/vault/[twinId]`)**:
   * Fetches full role-masked twin details via `GET /api/consumer/vault/:twinId`.
   * Renders an **Ownership Certificate** banner (`GENUINE`, `StatusBadge`, appraised MRP, current owner, claimed date), product `SpecList`, batch origin details, and read-only privacy-masked SHA-256 `Timeline`.
   * Includes `"Sell / Initiate Transfer"` CTA linking to the P2P transfer screen with `twinId` context, plus error/retry handling (e.g. `403 NOT_OWNER`).

6. **Consumer Ownership Activity (`/(consumer)/(tabs)/activity`)**:
   * Aggregates real `TimelineEvent` records across the consumer's owned vault items (`getVault` + `getVaultItem`) sorted newest-first.
   * Displays event type, product name and serial number, masked actor role/name, notes, tap-to-copy SHA-256 hash pills (`expo-clipboard`), and one-tap navigation to each item's ownership certificate.

---

## 2. How It Is Done (Technical & Implementation Architecture)

```mermaid
sequenceDiagram
    autonumber
    actor Store as Retailer Staff
    participant POS as Retailer POS Screen
    participant API as Node/Express API
    participant DB as PostgreSQL
    actor Buyer as Consumer (Riya)
    participant Vault as Consumer Vault App

    Store->>POS: Selects IN_RETAIL unit & looks up riya@veritwin.dev
    POS->>API: GET /api/retailer/consumers/lookup?email=riya@veritwin.dev
    API-->>POS: 200 { consumer: { user_id, full_name, email_masked } }
    Store->>POS: Confirms First Sale (invoice_no, sale_price)
    POS->>API: POST /api/retailer/twins/:twinId/sell
    API->>DB: Lock twin, verify IN_RETAIL & store match
    API->>DB: SET status = 'SOLD', current_owner_id = Riya
    API->>DB: Append FIRST_SALE event + SHA-256 hash
    API-->>POS: 200 { twin_id, status: "SOLD", owner, event }
    POS-->>Store: Displays Official Sale Receipt modal

    Buyer->>Vault: Opens "My Vault" tab
    Vault->>API: GET /api/consumer/vault
    API-->>Vault: 200 { items: [{ twin_id, serial_number, product, ... }] }
    Buyer->>Vault: Taps item card
    Vault->>API: GET /api/consumer/vault/:twinId
    API-->>Vault: 200 { twin: TwinView (consumer-masked timeline) }
    Vault-->>Buyer: Renders Ownership Certificate & Provenance Timeline
```

### Key Technical Components:

| File / Component | Purpose |
|---|---|
| [`src/app/(retailer)/(tabs)/pos.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(retailer)/(tabs)/pos.tsx) | Point of Sale checkout terminal: in-store unit picker, consumer email lookup, invoice/price form, sale confirmation, and receipt modal. |
| [`src/app/(retailer)/sell/[twinId].tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(retailer)/sell/[twinId].tsx) | Deep-link wrapper resolving a `twinId` and redirecting into `/(retailer)/(tabs)/pos` with prefilled unit params. |
| [`src/app/(retailer)/(tabs)/sales.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(retailer)/(tabs)/sales.tsx) | Retailer sales ledger with focus refresh, pull-to-refresh, and revenue summary. |
| [`src/app/(consumer)/_layout.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/_layout.tsx) | Canonical outer `<Stack>` navigator for Consumer `(tabs)` and `vault/[twinId]`. |
| [`src/app/(consumer)/(tabs)/_layout.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/(tabs)/_layout.tsx) | Consumer bottom tabs (`index`, `transfer`, `scan`, `activity`, `profile`) using `PhonePeTabBar`. |
| [`src/app/(consumer)/(tabs)/index.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/(tabs)/index.tsx) | Consumer Digital Vault list with tappable cards, `"Transfer Pending"` status, Retry error state, and empty-state scan CTA. |
| [`src/app/(consumer)/vault/[twinId].tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/vault/[twinId].tsx) | Consumer Ownership Certificate detail view, `SpecList`, batch origin, masked `Timeline`, and `"Sell / Initiate Transfer"` CTA. |
| [`src/app/(consumer)/(tabs)/activity.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/(tabs)/activity.tsx) | Live aggregated SHA-256 provenance activity feed across owned vault items. |
| [`src/api/consumer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/consumer.ts) | Typed Consumer API client (`getVault`, `getVaultItem`) backed by DTOs in [`src/types/api.ts`](file:///D:/mini_project/VeriTwin/frontend/src/types/api.ts). |
| [`src/api/retailer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/retailer.ts) | Retailer API client (`lookupConsumer`, `sellTwin`, `getSales`). |
