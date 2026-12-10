# Milestone F3 — Manufacturer Digital Twin Creation Flow & Asset Generation

> **Module:** Manufacturer (`/(manufacturer)`)  
> **Role:** `MANUFACTURER` (Aurelia Maker — `maker@veritwin.dev`)  
> **API Contracts:** `POST /api/manufacturer/twins`, `GET /api/manufacturer/twins`, `GET /api/manufacturer/twins/:id`, `GET /api/manufacturer/twins/:id/integrity`, `POST /api/manufacturer/twins/:id/events`, `GET /api/assets/:kind/:filename`

---

## 1. What Milestone F3 Does

Milestone F3 solves the root problem of physical luxury goods authentication: **establishing an unbreakable cryptographic bond between a physical luxury item and its digital counterpart at the exact moment of manufacture.**

### Key Capabilities Built:

1. **5-Step Twin Creation Stepper (`/twins/create`)**:
   * **Step 1: Product Selection** — Browse and search luxury master catalog items by name, SKU, brand, or category.
   * **Step 2: Production Batch Association** — Links minted units to an active, registered production lot (`B-YYYY-MM-XXXX`) containing manufacturing date and factory facility location.
   * **Step 3: Unit Quantity Selector** — Configures minting batch size (1 to 25 units per transaction) with stepper increment/decrement buttons and quick preset chips (`[1 unit]`, `[5 units]`, `[10 units]`, `[25 units]`).
   * **Step 4: Base Brand Logo Picker** — Integrates with device photo library (`expo-image-picker`) to pick high-resolution brand marks. Enforces a real-time resolution validation gate (minimum **512×512px**) required by the steganography engine.
   * **Step 5: Review & Cryptographic Minting** — Review summary card showing SKU, batch number, unit count, and logo thumbnail; triggers multipart upload with progress indicator.

2. **Generation Result & Asset Download Hub**:
   * Displays all minted units with:
     * **Serial Number** (e.g. `VT-WCH-2026-000123`).
     * **32-Bit Hex Watermark Code** (e.g. `CODE: 9F3A27C1`).
     * **Watermarked Brand Mark** loaded via authenticated image streaming (`/api/assets/watermarked/:id.png`).
     * **HMAC-SHA256 Signed Fallback QR Code** rendered vectorially.
   * **One-Tap Actions**:
     * **"Save to Gallery"**: Uses `expo-media-library` (`Asset.create`) and Expo SDK 58 `File` API to save high-res assets directly to the device photo library.
     * **"Share Asset"**: Uses `expo-sharing` to share marks via AirDrop, WhatsApp, email, or Slack.

3. **Digital Twins Catalog List (`/twins`)**:
   * Real-time search by serial number prefix or full ID.
   * Horizontal status filter chips: `All`, `Manufactured`, `QA Passed`, `In Transit`, `In Retail`, `Sold`.
   * Pull-to-refresh and empty states with direct shortcut to mint new twins.

4. **Digital Twin Detail & Provenance Ledger (`/twins/[id]`)**:
   * Full master view with product specifications (`SpecList`), manufacturing facility, and distribution custody.
   * Asset inspection switcher with high-resolution view and save/share options.
   * **"Verify Chain" Integrity Check**: Triggers live cryptographic re-computation of the SHA-256 forward hash chain, displaying a green verified badge or red breach alert.
   * **Append Lifecycle Event Modal**: Allows the manufacturer to advance unit status (`QA_PASSED` or `DISPATCHED_TO_RETAIL` with destination retailer picker).
   * **Lifecycle Timeline Component**: Chronological vertical node list with event types, actors, roles, timestamps, notes, and expandable SHA-256 hash pills.

---

## 2. How It Is Done (Technical & Cryptographic Architecture)

```mermaid
sequenceDiagram
    autonumber
    actor Maker as Manufacturer (App)
    participant Expo as React Native (Expo)
    participant API as Node/Express API
    participant Py as Steganography Service
    participant DB as PostgreSQL

    Maker->>Expo: Fills Stepper (Product, Batch, Qty, Logo Image)
    Maker->>Expo: Taps "Mint Twins"
    Expo->>API: POST /api/manufacturer/twins (multipart: product_id, batch_id, quantity, logo)
    API->>DB: Validate product & batch ownership
    loop For Each Unit (1..quantity) in Transaction
        API->>DB: Generate Serial (e.g. VT-WCH-2026-000123) & 32-bit hex code (e.g. 9F3A27C1)
        API->>Py: POST /internal/watermark/encode (image, twin_code)
        Py-->>API: PNG with imperceptible pixel watermark
        API->>API: Save watermarked asset & generate HMAC-SHA256 signed QR
        API->>DB: INSERT INTO digital_twins
        API->>DB: Append Genesis Lifecycle Event (MANUFACTURED) with SHA-256 hash
    end
    DB-->>API: Commit Transaction
    API-->>Expo: 201 Created { count, twins: [...] }
    Expo-->>Maker: Renders Result Cards with Watermark & QR previews + Save/Share actions
```

### Key Technical Components:

| File / Component | Purpose |
|---|---|
| [`src/app/(manufacturer)/twins/create.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/twins/create.tsx) | 5-step stepper form, image picker resolution gate, multipart upload, and result cards. |
| [`src/app/(manufacturer)/twins/index.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/twins/index.tsx) | Catalog view with status filters, serial search, and pull-to-refresh. |
| [`src/app/(manufacturer)/twins/[id].tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/twins/[id].tsx) | Twin detail view, asset switcher, SHA-256 integrity verification, and event append modal. |
| [`src/components/ui/AuthenticatedImage.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/AuthenticatedImage.tsx) | Streams protected `/api/assets/*` images passing `Authorization: Bearer <token>` headers. |
| [`src/components/ui/Timeline.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/Timeline.tsx) | Vertical lifecycle node chain with expandable SHA-256 hash inspection. |
| [`src/components/ui/TwinCard.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/TwinCard.tsx) | Reusable list card displaying serial, product, batch, and status badge. |
| [`src/utils/assets.ts`](file:///D:/mini_project/VeriTwin/frontend/src/utils/assets.ts) | Cross-platform asset downloader, `expo-media-library` save, and `expo-sharing` share helper. |
| [`src/api/manufacturer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/manufacturer.ts) | API client methods for twins, assets, integrity, and event appending. |
