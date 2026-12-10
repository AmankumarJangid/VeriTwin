# VeriTwin — TODO & Pending Fixes

> **Created:** 2026-12-10  
> **Scope:** Steganography Watermark Readability Pipeline, Scanner Verification, and Remaining Frontend Milestones (F7–F9)

---

## 1. Priority 1 — Steganography Watermark Readability Fixes (Blocker for `scan-logo`)

Currently, scanning a watermarked logo via `POST /api/products/scan-logo` fails to reliably extract the embedded 32-bit `twin_code` + 8-bit CRC-8 (`422 WATERMARK_LOW_CONFIDENCE`). The root causes span backend config, the Python image service, and frontend gallery preprocessing:

- [x] **Disable Backend Image Service Mock & Re-Mint Test Twins**
  - **File:** [`backend/api/.env`](file:///D:/mini_project/VeriTwin/backend/api/.env), [`backend/api/src/services/imageServiceClient.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/services/imageServiceClient.ts#L5-L39)
  - **Status:** `IMAGE_SERVICE_MOCK=false` confirmed and `http://localhost:4000/api/health` reports `image_service: "ok"` with FastAPI running on port `8000`. *(Note: twins minted prior to this fix must be re-minted so their PNGs embed the updated `dwtDctSvd` watermark.)*

- [x] **Run Direct Raw Decode Before Destructive Preprocessing in Python Image Service**
  - **File:** [`backend/image-service/app/preprocess.py`](file:///D:/mini_project/VeriTwin/backend/image-service/app/preprocess.py#L60-L119)
  - **Fix Applied:** Added fast-paths in `multi_variant_decode()` for unmodified input (`raw_direct`, `confidence: 1.0`) and canonical square dimensions (`512`, `768`, `1024`, `confidence: 0.96`) before running perspective/scale/rotation sweeps; updated `enhance()` to luminance-only CLAHE without destructive color denoising, and calibrated sweep confidence above `0.75`.

- [x] **Preserve Lossless PNG on Gallery Selection in Logo Mode**
  - **File:** [`frontend/src/components/ScannerView.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ScannerView.tsx#L162-L217)
  - **Fix Applied:** Updated `handlePickFromGallery` (`LOGO` mode) to disable forced cropping (`allowsEditing: false`) and pass `512–2048px` PNG/JPEG assets directly without lossy JPEG re-encoding or resizing.

- [x] **Fix Pure Black/White Logo Watermark Clipping & Algorithm Robustness**
  - **File:** [`backend/image-service/app/watermark.py`](file:///D:/mini_project/VeriTwin/backend/image-service/app/watermark.py#L1-L108), [`backend/image-service/tests/test_watermark.py`](file:///D:/mini_project/VeriTwin/backend/image-service/tests/test_watermark.py)
  - **Fix Applied:** Switched to `dwtDctSvd` (`scales=[0, 36, 0]`) with `[4, 251]` pixel headroom so pure `#000`/`#FFF` logos (like `assets-sample/logo.png`) do not clip U-channel watermark bits. Verified via live HTTP roundtrip (`PNG`: `confidence=1.0`, `1024px JPEG 92`: `confidence=0.96`, `PSNR=35.8 dB`). *(Still test against real physical phone camera shots in Priority 2.)*

---

## 2. Priority 2 — Scanner & Verification End-to-End Checks

- [x] **Verify Live `scan-logo` Upload & `scan-qr` Fallback Against Running Backend**
  - **Files:** [`frontend/src/api/scan.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/scan.ts), [`frontend/src/components/ScannerView.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ScannerView.tsx), [`frontend/src/hooks/useScanner.ts`](file:///D:/mini_project/VeriTwin/frontend/src/hooks/useScanner.ts)
  - **Verified Live Checks (`http://127.0.0.1:4000/api` + FastAPI `:8000`):**
    - `POST /api/products/scan-logo` with newly minted PNG (`GENUINE`, `confidence: 1.0`), `1024px` JPEG 92 (`GENUINE`, `confidence: 0.96`), unwatermarked logo (`422 WATERMARK_LOW_CONFIDENCE`), and unknown code (`FAKE`, `TWIN_NOT_FOUND`).
    - `POST /api/products/scan-qr` with valid `VT1.` (`GENUINE`), tampered signature (`FAKE`, `INVALID_SIGNATURE`), invalid format (`422 INVALID_QR_FORMAT`), and `VTX1.` (`422 INVALID_QR_FORMAT` + `TRANSFER_QR` hint).
    - Full lifecycle verdict checks (`SOLD` unit: `GENUINE` + `is_owner: true` for Riya; `ALREADY_CLAIMED` + `role_view: LIMITED` for Arjun).
    - Fixed `useScanner` streak reset on auto-switch to QR (and `503 IMAGE_SERVICE_UNAVAILABLE` auto-switch) so users are not locked out when switching back to `LOGO` mode.
    - *(Device UI check on physical Android/iOS camera remains manual QA.)*

---

## 3. Priority 3 — Remaining Frontend Roadmap (Milestones F7–F9)

### Milestone F7 — Peer-to-Peer Resale Handshake
- [x] Add Consumer transfer APIs (`createTransfer`, `getTransferStatus`, `cancelTransfer`, `claimTransfer`) and DTOs in [`src/api/consumer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/consumer.ts) and [`src/types/api.ts`](file:///D:/mini_project/VeriTwin/frontend/src/types/api.ts).
- [x] Build `QRCodeCard` and `CountdownRing` (driven by `expires_at`, 120s TTL, with `expo-keep-awake`).
- [x] Implement Seller flow (`/(consumer)/transfer/[twinId]` + `/(consumer)/(tabs)/transfer.tsx`): generate `VTX1.` QR, 2s status polling, cancel transfer, auto-transition on `CLAIMED`, regenerate on `EXPIRED`.
- [x] Implement Buyer flow (`/(consumer)/transfer/claim.tsx`): QR-only scanner (`VTX1.`), Gallery/Paste fallback, `POST /consumer/transfers/claim`, friendly handling for `TRANSFER_EXPIRED`, `TRANSFER_ALREADY_USED`, `CANNOT_CLAIM_OWN`, `TRANSFER_INVALID`, `INVALID_QR_FORMAT`.

### Milestone F8 — Manufacturer Analytics, Audit Feed & Bulk Batch Events
- [x] Add `getAnalyticsOverview(days)` and `getAuditFeed(params)` to [`src/api/manufacturer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/manufacturer.ts).
- [x] Upgrade [`src/app/(manufacturer)/(tabs)/index.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/(tabs)/index.tsx) with 7/30/90-day analytics range toggle, status breakdown bar, Watermark vs QR + fallback % split, verdict counts, scans-per-day chart, and tappable clone alerts.
- [x] Build `src/app/(manufacturer)/audit.tsx` (`GET /manufacturer/audit` with `event_type` filter and tap-to-twin navigation).
- [x] Add bulk batch action UI (`QA_PASSED` / `DISPATCHED_TO_RETAIL`) with `updated` / `skipped` summary on [`src/app/(manufacturer)/(tabs)/batches.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/(tabs)/batches.tsx).

### Milestone F9 — Accessibility, Polish & Demo Readiness
- [x] Enforce `RoleGuard` redirects if a logged-in user navigates into another role's route group.
- [x] Standardize network error / Retry states across remaining Manufacturer & Retailer lists and add Android hardware back-button handling on scanner/result screens.
- [x] Update [`frontend/README.md`](file:///D:/mini_project/VeriTwin/frontend/README.md) with VeriTwin setup, `EXPO_PUBLIC_API_URL`, demo accounts, and end-to-end demo rehearsal checklist.

---

## 4. Priority 4 — Milestone F10 (Post-F9): Manufacturer Easy Delete & Database Cleanup

> **Complete & Verified ✅.** [`manufacturer.routes.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/modules/manufacturer/manufacturer.routes.ts) now exposes cascade `DELETE` endpoints protected by manufacturer ownership and transaction-local `veritwin.allow_cascade_purge = 'on'` in [`001_init.sql`](file:///D:/mini_project/VeriTwin/backend/api/src/db/migrations/001_init.sql) / [`pool.ts`](file:///D:/mini_project/VeriTwin/backend/api/src/db/pool.ts), while keeping normal `lifecycle_events` deletes blocked.

### Backend & Contract Prerequisites (`00_SHARED_CONTRACT.md` + `backend/api`)
- [x] Propose and bump [`00_SHARED_CONTRACT.md`](file:///D:/mini_project/VeriTwin/frontend/00_SHARED_CONTRACT.md) (v1.1.0) with Manufacturer delete endpoints:
  - `DELETE /api/manufacturer/twins/:twinId`
  - `DELETE /api/manufacturer/batches/:batchId`
  - `DELETE /api/manufacturer/products/:productId`
- [x] Implement transactional cascade cleanup in `backend/api` (respecting manufacturer ownership, handling `scan_logs`, `transfer_tokens`, `product_audit`, `batches`, `digital_twins`, controlled purge/trigger handling for `lifecycle_events`, and deleting orphaned PNGs in `/storage/originals`, `/storage/watermarked`, and `/storage/qr`).

### Frontend Manufacturer UI (`frontend/src/`)
- [x] Add `deleteTwin`, `deleteBatch`, and `deleteProduct` methods to [`src/api/manufacturer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/manufacturer.ts).
- [x] **Twins Catalog & Detail (`src/app/(manufacturer)/twins/index.tsx`, `[id].tsx`):** Add an easy **Delete Twin** button with confirmation dialog (`src/utils/confirm.ts`) and instant list/cache refresh.
- [x] **Batches List (`src/app/(manufacturer)/(tabs)/batches.tsx`):** Add a **Delete Batch** button (warning how many minted twins will also be removed).
- [x] **Products List & Detail (`src/app/(manufacturer)/(tabs)/products.tsx`, `products/[id].tsx`):** Add a **Delete Product** button with a clear cascade confirmation prompt showing dependent batches and twins to remove the product cleanly from the entire database.

---

## 5. Priority 5 — Milestone F11: Production Hardening, Correlation, Offline Cache & Test Governance

> **Complete & Verified ✅.**

- [x] Protect circulated twins (`IN_TRANSIT`, `IN_RETAIL`, `SOLD`) from accidental hard deletes via `409 RESOURCE_IN_CIRCULATION` unless `?force=true` is passed (`cleanup.service.ts`, shared frontend `runCascadeDeleteWithPrompt`).
- [x] Add versioned `schema_migrations` tracking (`pool.ts`, `002_cascade_purge_function.sql`), startup production secret audit (`env.ts`), and `StorageProvider` interface (`storage.ts`).
- [x] Propagate `X-Request-Id` end-to-end across Express (`errorHandler`, `auth`, `requireRole`, `imageServiceClient`), FastAPI (`app/main.py`), and frontend `DevLogsModal` (`client.ts`, `logger.ts`).
- [x] Cache Consumer Vault & certificates per `user_id` (`src/utils/vaultCache.ts`) with offline snapshot banners on Vault and Certificate Detail screens.
- [x] Sync [`FEATURES.md`](file:///D:/mini_project/VeriTwin/FEATURES.md), [`HOW_TO_RUN.md`](file:///D:/mini_project/VeriTwin/HOW_TO_RUN.md) (Physical Phone Camera QA Matrix), and [`custom-workflow.md`](file:///D:/mini_project/VeriTwin/custom-workflow.md), and promote F10/F11 E2E + RBAC + tracing tests into permanent [`manufacturerDelete.test.ts`](file:///D:/mini_project/VeriTwin/testing/src/integration/manufacturerDelete.test.ts).

