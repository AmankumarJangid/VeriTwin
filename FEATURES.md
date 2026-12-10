# VeriTwin — Platform Features Overview

**VeriTwin** is a tamper-evident **Physical-Digital Twin** authentication and lifecycle provenance platform for luxury goods (watches, apparel, footwear, accessories).

---

## 1. Core Security & Cryptographic Architecture

* **Invisible Logo Steganography (Primary Physical Link):**
  * Embeds a **40-bit payload** (32-bit `twin_code` + 8-bit CRC-8 checksum) into brand logos using **DWT-DCT-SVD** (`imwatermark`, `scales=[0, 36, 0]`) with `[4, 251]` pixel headroom so pure black/white logos retain watermark bits without clipping (`PSNR >= 35 dB`).
  * Multi-stage Python/OpenCV decode pipeline (`raw_direct` ➔ `canonical_sizes` 512/768/1024 ➔ `perspective` + `scale_rotation_sweep` + luminance CLAHE).
* **HMAC-SHA256 Signed Fallback QR (`VT1.`):**
  * Deterministic signed payload (`VT1.<twin_id_b64url>.<sig_b64url>`) verified with timing-safe HMAC comparison on the Node.js API.
* **Append-Only SHA-256 Provenance Chain:**
  * Every lifecycle transition (`MANUFACTURED`, `QA_PASSED`, `DISPATCHED_TO_RETAIL`, `RECEIVED_AT_RETAIL`, `INSPECTED`, `FIRST_SALE`, `RESOLD`) appends an immutable, forward-linked `event_hash` row in PostgreSQL.
  * Manufacturers can re-walk and verify any twin's hash chain integrity on demand (`GET /api/manufacturer/twins/:id/integrity`).
* **Role-Based Privacy Masking & Auth:**
  * JWT access tokens (15m) + opaque rotating refresh tokens (7d) with replay protection and silent refresh queueing.
  * Consumer timelines automatically mask personal buyer/seller identities while showing verified organization names.

---

## 2. Implemented Features by Role

### Authentication & Unified Navigation
* **Sign In & Registration:** Quick-fill seeded demo account chips (`maker@veritwin.dev`, `retail@veritwin.dev`, `riya@veritwin.dev`, `arjun@veritwin.dev`) and role-gated registration (`MANUFACTURER` / `RETAILER` invite codes, public `CONSUMER` signup).
* **PhonePe-Style Bottom Navigation:** Role-accented tab bar (`Indigo` for Manufacturer, `Orange` for Retailer, `Teal` for Consumer) with an elevated center **Scan QR / Logo** button and auto-hiding on detail/creation screens.
* **In-App API Diagnostics (`DevLogsModal`):** Live request/response/error inspector and backend health diagnostics on profile screens.

### Manufacturer Workspace (`/(manufacturer)`)
* **Product Master Catalog:** Searchable list, category filter chips (`WATCH`, `APPAREL`, `FOOTWEAR`, `ACCESSORY`, `OTHER`), dynamic key-value technical specifications editor with category presets, product detail stats, and MRP/spec editing (`product_audit` tracked).
* **Production Batches:** Create and view production runs (`batch_no`, `planned_quantity`, `manufactured_on`, `factory_location`) with minted twin counts.
* **5-Step Digital Twin Minting Flow:** Product ➔ Batch ➔ Quantity (1–25) ➔ Base Logo Picker (enforces `>= 512×512px`) ➔ Atomic multipart minting.
* **Asset Hub & Twin Ledger:** Authenticated streaming of watermarked logo PNGs and signed QR codes, one-tap **Save to Gallery** & **Share**, twins catalog filtering/search, SHA-256 chain integrity verification button, lifecycle event appending (`QA_PASSED`, `DISPATCHED_TO_RETAIL` with retailer picker & tracking number), and **bulk batch lifecycle actions** (`POST /api/manufacturer/batches/:id/events` with updated/skipped breakdown).
* **Global Audit & Analytics (`F8`):** Overview KPI dashboard (`7` / `30` / `90` day windows), twin status distribution & scan volume breakdown, clone alert indicators, and filterable global provenance audit feed (`GET /api/manufacturer/audit`).
* **One-Tap Cascade Delete & Circulation Protection (`F10`–`F11`):** Trash/delete controls across Twins Catalog, Twin Detail, Batches, and Products with cross-platform confirmation prompts and full transactional cascade cleanup (`scan_logs`, `transfer_tokens`, `lifecycle_events`, `digital_twins`, `batches`, `product_audit`, and orphaned `storage/` PNGs). Items already dispatched/sold are protected by default (`409 RESOURCE_IN_CIRCULATION`) unless explicitly force-purged (`?force=true`).

### Retailer Workspace (`/(retailer)`)
* **Dual-Segmented Store Inventory:** `Incoming (IN_TRANSIT)` vs `In Store (IN_RETAIL)` tabs with live count badges and real-time search by serial number or product name.
* **Intake & Quality Inspection:** One-tap `Mark Received` (`RECEIVED_AT_RETAIL`) and `Log Inspection` (`INSPECTED` with `OK` / `DAMAGED` / `SUSPICIOUS` condition verdicts and notes).
* **Retailer Twin Ledger:** Role-filtered product specs, batch origin, contextual actions, and copyable SHA-256 provenance timeline.
* **Point of Sale (POS) & Sales Ledger:** Pre-selected or in-store unit picker, consumer vault lookup by email (`GET /retailer/consumers/lookup`), editable sale price & invoice number, confirmation prompt, `FIRST_SALE` handover receipt modal, and live-refreshing Sales Ledger.

### Dual-Mode Verification Scanner & Verdict (`/scan-result` — All Roles)
* **Logo Watermark Mode:** Full-screen `CameraView` with square alignment guide (`72%`), haptic shutter, center crop + `1024px` JPEG upload, plus lossless PNG gallery pick (`512–2048px`).
* **Signed QR Mode:** Live barcode scanning with `2s` debounce lock, torch toggle, **Gallery QR Image Decoding** (`scanFromURLAsync`), and a **Paste QR Payload** modal (`VT1.`) for desktop/web testing.
* **Smart Fallback:** Intercepts `422 WATERMARK_LOW_CONFIDENCE`, opens a fallback bottom sheet (`Retry Logo Scan` / `Switch to QR Scan`), and auto-switches to QR after 2 consecutive failures.
* **Shared Verdict Modal:** High-contrast `GENUINE`, `ALREADY_CLAIMED` (locked summary without leaking owner identity), and `FAKE` (`TWIN_NOT_FOUND` / `INVALID_SIGNATURE`) banners with haptics and dynamic action buttons driven strictly by backend `allowed_actions` (`RECEIVE`, `INSPECT`, `SELL`, `APPEND_EVENT`, `INITIATE_TRANSFER`).

### Consumer Workspace (`/(consumer)`)
* **Digital Vault:** Lists all owned luxury items with acquisition badge (`Original Owner` / `Verified P2P`), `"Transfer Pending"` indicator, appraised MRP, pull-to-refresh, Retry error handling, and empty-state scan CTA.
* **Ownership Certificate Detail (`/vault/[twinId]`):** Verified ownership header, product specifications, manufacturing batch origin, read-only privacy-masked SHA-256 `Timeline` with copyable hashes, and `"Sell / Initiate Transfer"` entry point.
* **Live Ownership Activity:** Chronological feed of SHA-256 provenance events aggregated across the consumer's owned vault items with tap-to-copy hashes and certificate links.
* **Peer-to-Peer Resale Handshake (`F7`):** Seller timed transfer QR generator (`VTX1.`, `120s` TTL `CountdownRing`, 2s status polling, cancel) and Buyer QR-only transfer claim scanner (`POST /api/consumer/transfers/claim`) transferring verified ownership cleanly.
* **Offline Vault & Certificate Cache (`F11`):** Per-user cached Vault summary and individual ownership certificates persisted via `storage` so consumers retain read-only certificate access when offline, clearly marked with an Offline Snapshot banner.

### Platform Hardening, Observability & Security (`F9`–`F11`)
* **Strict Route Guards & Hardware Polish (`F9`):** `RoleGuard` blocks unauthenticated/cross-role route access across `(manufacturer)`, `(retailer)`, and `(consumer)`; standardized `ErrorState` Retry UI, Android `BackHandler` scan cleanup, and `Linking.openSettings()` permission fallbacks.
* **Cross-Service Request Correlation (`F11`):** `X-Request-Id` correlation headers propagated from Node/Express (`:4000`) through `imageServiceClient` to FastAPI (`:8000`) and surfaced in error envelopes (`error.request_id`) plus [`DevLogsModal`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/DevLogsModal.tsx).
* **Versioned DB Migrations & Storage Abstraction:** Transactional `schema_migrations` runner in [`pool.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/db/pool.ts) and pluggable `StorageProvider` interface in [`storage.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/services/storage.ts).

---

## 3. Production Readiness & Physical Hardware QA

All tracked frontend & backend milestones (`F0`–`F11`) are complete. Before deploying beyond local/LAN demos:
* Replace dev secrets (`JWT_ACCESS_SECRET`, `QR_HMAC_SECRET`, `IMAGE_SERVICE_KEY`) and invite codes (`MAKER-2026`, `RETAIL-2026`) in production `.env`.
* Complete the physical phone-camera steganography matrix (printed & screen-displayed logos under angled glare and studio lighting) documented in [`HOW_TO_RUN.md`](file:///D:/mini_project/VeriTwin/HOW_TO_RUN.md).
