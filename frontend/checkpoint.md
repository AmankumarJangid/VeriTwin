# VeriTwin Frontend — Build Checkpoint & Resume Guide

> **Current Status:** Milestones F0–F11 Complete ✅ | Production Hardening, `RESOURCE_IN_CIRCULATION` Guard, `X-Request-Id` Tracing, Offline Vault Cache & Permanent E2E Suite Live!
> **Design Language:** Intercom Design Spec ([DESIGN-intercom.md](file:///D:/mini_project/VeriTwin/frontend/DESIGN-intercom.md))
> **API Contract:** Shared Contract ([00_SHARED_CONTRACT.md](file:///D:/mini_project/VeriTwin/frontend/00_SHARED_CONTRACT.md))
> **Roadmap:** Frontend Work Spec ([02_FRONTEND.md](file:///D:/mini_project/VeriTwin/frontend/02_FRONTEND.md))
> **Milestone Docs:** [F3](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F3.md) · [F4](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F4.md) · [F5](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F5.md) · [F6](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F6.md) · [F7](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F7.md) · [F8](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F8.md) · [F9](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F9.md) · [F10](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F10.md) · [F11](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F11.md)
> **Last Updated:** 2026-12-10

---

## 1. Accomplishments to Date

### 1.1 Starter Bloat Stripped & Architecture Set
* Clean, modular architecture organized into `api/`, `app/`, `components/ui/`, `components/navigation/`, `store/`, `theme/`, `types/`, and `utils/`.

### 1.2 Design System Implemented (`DESIGN-intercom.md`)
* Warm cream ground (`#f5f1ec`), floating white cards (`#ffffff`), hairline borders (`#d3cec6`), charcoal ink (`#111111`), Fin Orange accent (`#ff5600`).
* Role Accents: Manufacturer Indigo (`#4338ca`), Retailer Orange (`#ea580c`), Consumer Teal (`#0d9488`).
* UI primitives: `Button`, `Input`, `Card`, `Badge`, `StatusBadge`, `SpecList`, `EmptyState`, `AuthenticatedImage`, `Timeline`, `TwinCard`, `DevLogsModal`.

### 1.3 Live PostgreSQL Authentication & Token Rotation (Milestones F0 & F1)
* Live authentication against Node/Express & PostgreSQL on `http://localhost:4000/api`.
* Cookie-Based Refresh Token Rotation with replay protection verified.

### 1.4 Unified PhonePe Bottom Navigation Across All Roles
* Center elevated 56px floating QR scanner button with role-themed glow ring.
* Smart auto-hide on detail and creation flows (`products/new`, `products/[id]`, `batches/new`, `twins/create`, `twins/[id]`, `sell/[twinId]`, `scan-result`).

### 1.5 Milestone F3: Manufacturer Twin Creation & Assets Flow (Complete & Verified ✅)
* **Resolved Navigation Architecture**: Canonical outer `<Stack>` + nested `(tabs)` navigator pattern.
* **Twin Creation Stepper (`src/app/(manufacturer)/twins/create.tsx`)**: Product ➔ Batch ➔ Quantity ➔ Logo Picker (gallery) ➔ Review & Mint multipart upload.
* **Generation Result View**: Serial numbers, 32-bit watermark hex codes, watermarked logo preview, signed fallback QR codes, Save to Gallery & Share actions.
* **Twins Catalog List & Detail View (`src/app/(manufacturer)/twins/index.tsx` & `[id].tsx`)**: Filter chips, real-time search, integrity chain verification, and event appending.

### 1.6 Milestone F4: Retailer Inventory, Lifecycle Timeline & Event Sheets (Complete & Verified ✅)
* **Retailer Navigation Architecture**:
  * Restructured `src/app/(retailer)` into canonical outer `<Stack>` with nested `(tabs)` (`index`, `pos`, `scan`, `sales`, `profile`) and sub-screens (`twins/[id]`, `sell/[twinId]`).
* **Retailer Inventory View (`src/app/(retailer)/(tabs)/index.tsx`)**:
  * Real-time search by serial number or product name (`q` parameter).
  * Segmented control toggle: `Incoming (IN_TRANSIT)` vs `In Store (IN_RETAIL)` with live count badges.
  * Incoming items: "Mark Received" quick action modal (`POST /retailer/twins/:id/events`).
  * In-store items: "Inspect" quality check modal (`OK`, `DAMAGED`, `SUSPICIOUS`) and "Sell (POS)" action buttons.
* **Retailer Twin Detail & Ledger (`src/app/(retailer)/twins/[id].tsx`)**:
  * Role-filtered digital twin view via `GET /products/twins/:twinId`.
  * Contextual actions (`Mark Received`, `Log Inspection`, `Sell Unit at POS`) and Cryptographic Provenance Timeline.
* **Enhanced Shared Timeline (`src/components/ui/Timeline.tsx`)**:
  * Tap-to-copy SHA-256 event hash pills (`expo-clipboard`) with inline "Copied" feedback.
  * Expandable metadata accordion displaying condition verdicts, tracking numbers, and custom metadata.

### 1.7 Milestone F5: Dual-Mode Scanner & Verdict Screen (Complete & Verified ✅)
* **Dual-Mode Camera Component (`src/components/ScannerView.tsx`)**:
  * Real-time camera viewfinder using `expo-camera` (`CameraView`) with permissions handling.
  * Square alignment guide overlay (corner brackets, dimmed surrounding mask, target icon, alignment hint).
  * **Logo Watermark Mode**:
    * Shutter capture button with haptic feedback.
    * Square crop computation from center of high-res photo.
    * Image manipulation (`expo-image-manipulator`) cropping and resizing to 1024px JPEG without over-compression (quality 0.92).
    * Photo library picker fallback (`expo-image-picker`) for testing with saved photos.
  * **Signed QR Barcode Mode**:
    * Barcode scanning with 2-second debounce lock and haptic feedback.
    * Flash/Torch toggle button (`enableTorch`).
  * **Low-Confidence Fallback Logic**:
    * Intercepts `422 WATERMARK_LOW_CONFIDENCE` (`details.fallback_required === true`).
    * Built-in fallback bottom sheet offering "Retry Logo Scan" or "Switch to QR Scan".
    * Auto-switch to QR scan after 2 consecutive low-confidence watermark reads (`lowConfidenceStreak >= 2`).
* **Scan API & State Store (`src/api/scan.ts`, `src/store/scanStore.ts`, `src/hooks/useScanner.ts`)**:
  * Multipart `POST /products/scan-logo` with image payload and optional `x-mock-twin-code` header.
  * JSON `POST /products/scan-qr` with `{ qr_payload }`.
  * Zustand store managing scan verdicts, busy state, and fallback streak tracking.
* **Shared Verdict Screen (`src/app/scan-result.tsx`)**:
  * Distinct, high-contrast verdict banners:
    * `GENUINE`: Green banner (`#f0fdf4`), product name, brand, MRP, specs list, batch details, and cryptographic provenance chain. "You own this item" vault badge when `is_owner: true`.
    * `ALREADY_CLAIMED`: Amber lock banner (`#fffbeb`), limited unit summary (serial, product, claimed date), and P2P resale transfer guidance.
    * `FAKE`: Red warning banner (`#fef2f2`), technical diagnostic reason (`TWIN_NOT_FOUND`, `INVALID_SIGNATURE`), and "Report Suspected Counterfeit" action.
  * Method & Confidence chip (`Watermark (confidence %)` vs `Signed QR`).
  * Dynamic action buttons driven strictly by backend `allowed_actions`:
    * `RECEIVE`: "Mark Received into Store" modal sheet.
    * `INSPECT`: "Log Store Inspection" modal sheet (`OK`, `DAMAGED`, `SUSPICIOUS`).
    * `SELL`: "Launch Point of Sale (POS)" shortcut prefilling unit info.
    * `APPEND_EVENT`: "Manufacturer Twin Ledger" navigation shortcut.
    * `INITIATE_TRANSFER`: "Initiate P2P Handshake" shortcut.
  * Haptic feedback on verdict mount (`expo-haptics`).
* **Scanner Integration Across All Roles**:
  * Manufacturer: `src/app/(manufacturer)/(tabs)/scan.tsx`
  * Retailer: `src/app/(retailer)/(tabs)/scan.tsx`
  * Consumer: `src/app/(consumer)/scan.tsx`
  * Bottom Tab Bar center scanner button auto-routes directly to the active role's live scanner.

### 1.8 Milestone F6: Retailer POS Handover & Consumer Vault (Complete & Verified ✅)
* **Retailer Point of Sale & Sales Ledger (`src/app/(retailer)/(tabs)/pos.tsx`, `sell/[twinId].tsx`, `sales.tsx`)**:
  * In-store unit picker or pre-selected unit sync from Inventory / Twin Detail / `scan-result` (`SELL` action).
  * Consumer lookup (`GET /retailer/consumers/lookup`) with seeded demo chips (`riya@veritwin.dev`, `arjun@veritwin.dev`).
  * First sale handover (`POST /retailer/twins/:id/sell`) with confirmation prompt, receipt modal, and focus-refreshed Sales Ledger (`GET /retailer/sales`).
* **Consumer Stack Navigation & Vault List (`src/app/(consumer)/_layout.tsx`, `(tabs)/index.tsx`)**:
  * Canonical outer `<Stack>` + nested `(tabs)` (`index`, `transfer`, `scan`, `activity`, `profile`) with automatic tab-bar hiding on `vault/[twinId]`.
  * Tappable vault item cards (`GET /consumer/vault`) with `"Transfer Pending"` badge, `useFocusEffect` refresh, Retry error state, and `"Verify & Claim Product"` empty-state CTA.
* **Consumer Ownership Certificate Detail (`src/app/(consumer)/vault/[twinId].tsx`)**:
  * Fetches `GET /consumer/vault/:twinId` and displays ownership certificate, appraised MRP, `SpecList`, batch origin, read-only masked SHA-256 `Timeline`, and `"Sell / Initiate Transfer"` CTA.
* **Consumer Ownership Activity (`src/app/(consumer)/(tabs)/activity.tsx`)**:
  * Live aggregated provenance feed across owned vault items with tap-to-copy SHA-256 hash pills and certificate navigation.
* **Multipart Scan Fix (`src/api/scan.ts`, `src/api/client.ts`)**:
  * Fixed Web `FormData` `File`/`Blob` handling, `.jpg` -> `image/jpeg` normalization, and multipart `Content-Type` boundary handling for `POST /products/scan-logo`.

### 1.9 Milestone F7: Peer-to-Peer Resale Handshake (Complete & Verified ✅)
* **P2P API & Error Mapping (`src/api/consumer.ts`, `src/types/api.ts`, `src/utils/errors.ts`)**:
  * Typed `createTransfer`, `getTransferStatus`, `cancelTransfer`, and `claimTransfer` with `TRANSFER_INVALID` & `TRANSFER_QR` hint mapping.
* **P2P UI Components (`src/components/ui/CountdownRing.tsx`, `src/components/ui/QRCodeCard.tsx`)**:
  * `CountdownRing` SVG progress ring driven from `expires_at` timestamp (accurate across backgrounding, cleans up interval on expiry).
  * `QRCodeCard` (`260px` vector QR with white quiet zone and tap-to-copy payload pill).
* **Seller Handshake & Hub (`src/app/(consumer)/(tabs)/transfer.tsx`, `src/app/(consumer)/transfer/[twinId].tsx`)**:
  * Interactive P2P Hub listing owned items + buyer claim entry point.
  * Seller flow: `POST /consumer/transfers`, `expo-keep-awake`, 2s status polling, cancel transfer (`DELETE /consumer/transfers/:id`), celebration transition on `CLAIMED`, and `"Generate New QR"` on `EXPIRED`.
* **Buyer QR Claim (`src/app/(consumer)/transfer/claim.tsx`)**:
  * QR-only `CameraView`, `scanFromURLAsync` Gallery QR decode, `"Paste VTX1 Payload"` modal, atomic `POST /consumer/transfers/claim`, and acquired certificate transition.

### 1.10 Milestone F8: Manufacturer Analytics, Audit Feed & Bulk Batch Events (Complete & Verified ✅)
* **Analytics Dashboard (`src/app/(manufacturer)/(tabs)/index.tsx`, `src/api/manufacturer.ts`)**:
  * Live `GET /manufacturer/analytics/overview?days=7|30|90` with time-window toggle (`7d`, `30d`, `90d`).
  * 2×2 KPI cards, twin lifecycle stacked bar (`MANUFACTURED` ➔ `SOLD`), Watermark vs Signed QR split + `QR Fallback %`, verdict breakdown (`GENUINE`, `ALREADY_CLAIMED`, `FAKE`), daily scan bar chart, and tappable Clone Alerts.
* **Global Audit Feed (`src/app/(manufacturer)/audit.tsx`)**:
  * Paginated `GET /manufacturer/audit` trail with `event_type` filter chips, copyable SHA-256 hash pills, and tap-to-twin navigation.
* **Bulk Batch Events (`src/app/(manufacturer)/(tabs)/batches.tsx`)**:
  * Bulk modal for `QA_PASSED` and `DISPATCHED_TO_RETAIL` (with destination retailer selection) displaying `updated` and `skipped` results.

### 1.11 Milestone F9: Accessibility, Polish & Demo Readiness (Complete & Verified ✅)
* **Cross-Role Route Protection (`src/components/auth/RoleGuard.tsx`)**:
  * Wrapped `(manufacturer)/_layout.tsx`, `(retailer)/_layout.tsx`, and `(consumer)/_layout.tsx` to redirect unauthenticated sessions to `/(auth)/login` and cross-role deep links to each user's assigned dashboard.
* **Standardized Error & Focus Refresh (`src/components/ui/ErrorState.tsx`)**:
  * Added reusable `ErrorState` with Retry CTA and `useFocusEffect` refresh across Manufacturer Products, Twins Catalog, Retailer Inventory, and Retailer Sales.
* **Hardware Back & Camera Settings Polish**:
  * Added Android `BackHandler` cleanup on `scan-result.tsx` and `"Open App Settings"` (`Linking.openSettings()`) fallback on `ScannerView.tsx` and `transfer/claim.tsx` when camera permission cannot be re-prompted.
* **Documentation (`README.md`, `docs/MILESTONE_F9.md`)**:
  * Replaced default Expo README with VeriTwin setup, demo credentials, verification commands, and 5-step demo rehearsal checklist.

### 1.12 Milestone F10: Manufacturer Easy Delete & Full Cascade Cleanup (Complete & Verified ✅)
* **Contract & Backend (`00_SHARED_CONTRACT.md` v1.1.0, `backend/api`):** Added `DELETE /api/manufacturer/twins/:twinId`, `DELETE /api/manufacturer/batches/:batchId`, and `DELETE /api/manufacturer/products/:productId` with transactional purge of `scan_logs`, `transfer_tokens`, `lifecycle_events`, `digital_twins`, `batches`, `product_audit`, and orphaned `storage/{watermarked,qr,originals}` PNGs (`cleanup.service.ts`), guarded by transaction-local `veritwin.allow_cascade_purge = 'on'`.
* **Frontend Manufacturer UI (`src/utils/confirm.ts`, `src/api/manufacturer.ts`):** Added cross-platform confirmation dialogs and delete buttons across Twins Catalog, Twin Detail, Batches List, Products List, and Product Detail ([MILESTONE_F10.md](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F10.md)).

### 1.13 Milestone F11: Production Hardening, Correlation, Offline Cache & Governance (Complete & Verified ✅)
* **Contract & Backend (`00_SHARED_CONTRACT.md` v1.2.0):** Added `RESOURCE_IN_CIRCULATION` guard (`?force=true` override), versioned `schema_migrations` (`002_cascade_purge_function.sql`), startup production secret checks, `StorageProvider` interface, and `X-Request-Id` correlation across Express (`errorHandler`, `auth`, `requireRole`, `imageServiceClient`) and FastAPI (`app/main.py`).
* **Frontend & Offline Vault Cache:** Unified two-step force-purge prompt (`runCascadeDeleteWithPrompt`), `[req:<shortId>]` tracing in `DevLogsModal`, and offline per-user Vault/Certificate snapshots (`vaultCache.ts`) ([MILESTONE_F11.md](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F11.md)).

### 1.14 Quality & Build Verification
* **TypeScript & Lint:** Backend `tsc` (`backend/api`), Python `py_compile`, Frontend `tsc`, and `npx expo lint` pass with **0 errors**.
* **Builds & Automated Test Suites:** Backend `npm run build` (`0`), Vitest unit & integration suites (`13` files / `75` tests in `testing/`), and `npx expo export --platform web` (`dist/`, `45` bundles) pass.
* **Tracked Next Steps:** Physical phone camera steganography matrix in [`HOW_TO_RUN.md`](file:///D:/mini_project/VeriTwin/HOW_TO_RUN.md#L150-L158) (requires physical device hardware).

---

## 2. How to Run the App

### Step 1: Ensure Backend is Running
In terminal 1:
```powershell
cd D:\mini_project\VeriTwin\backend\api
npm run dev
```
*(Runs on `http://localhost:4000`)*

### Step 2: Start Expo Dev Server
In terminal 2:
```powershell
cd D:\mini_project\VeriTwin\frontend
npx expo start
```
* Press `w` to open in browser (Web).
* Press `a` for Android emulator or scan QR code with Expo Go on a physical phone.

---

## 3. What to Do Next (Tracked Roadmap)

* **All tracked frontend & post-F9 milestones (F0–F11) and critical TODO fixes are complete.** See [TODO_FIXES.md](file:///D:/mini_project/VeriTwin/frontend/docs/TODO_FIXES.md) and [MILESTONE_F11.md](file:///D:/mini_project/VeriTwin/frontend/docs/MILESTONE_F11.md) for verification details.
