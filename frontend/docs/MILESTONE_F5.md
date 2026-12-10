# Milestone F5 — Dual-Mode Scanner & Shared Verdict Screen

> **Modules:** Shared Scanner (`src/components/ScannerView.tsx`), Verdict Modal (`/scan-result`), Role Scanner Tabs (`/(manufacturer)/(tabs)/scan`, `/(retailer)/(tabs)/scan`, `/(consumer)/(tabs)/scan`)  
> **Roles:** `MANUFACTURER`, `RETAILER`, `CONSUMER`  
> **API Contracts:** `POST /api/products/scan-logo`, `POST /api/products/scan-qr`, `GET /api/products/twins/:twinId`

---

## 1. What Milestone F5 Does

Milestone F5 delivers the **dual-mode physical-to-digital verification pipeline** across all three VeriTwin roles. Users verify luxury goods primarily via the **imperceptible watermark embedded in the brand logo**, with automatic fallback to **HMAC-SHA256 signed QR codes** when lighting or blur prevents reliable watermark decoding:

```
Camera / Gallery Capture
        │
        ├──► [LOGO MODE] Center Square Crop (72%) → 1024px JPEG (q=0.92)
        │         └── POST /api/products/scan-logo (multipart "image")
        │               ├── 422 WATERMARK_LOW_CONFIDENCE → Fallback Sheet
        │               │      └── 2 consecutive failures → Auto-switch to QR
        │               └── 200 Verdict (GENUINE | ALREADY_CLAIMED | FAKE)
        │
        └──► [QR MODE] Debounced Barcode Read (2s lock) + Torch Toggle
                  └── POST /api/products/scan-qr ({ qr_payload })
                        └── 200 Verdict (GENUINE | ALREADY_CLAIMED | FAKE)
                                  │
                                  ▼
                         /scan-result (Shared Modal)
                   Dynamic Actions from allowed_actions
```

### Key Capabilities Built:

1. **Dual-Mode Camera Viewfinder (`ScannerView`)**:
   * Full-screen `expo-camera` (`CameraView`) with permission check and camera access prompt.
   * Square alignment guide overlay (`72%` screen width, capped at `320px`) with corner brackets and mode-specific guidance.
   * **Logo Watermark Mode (`LOGO`)**:
     * Shutter capture with haptic impact feedback (`expo-haptics`).
     * Center square crop (`72%` of minimum dimension) and resize to `1024px` JPEG (`compress: 0.92`) via `expo-image-manipulator` to preserve subtle watermark frequencies.
     * Gallery image picker (`expo-image-picker`, `1:1` crop + `1024px` JPEG resize) for testing saved or printed logos.
     * Cross-platform multipart upload (`FormData` with Web `File`/`Blob` conversion and normalized `image/jpeg` / `image/png` MIME types in `scanApi.scanLogo`).
   * **Signed QR Barcode Mode (`QR`)**:
     * Continuous QR scanning with a 2-second debounce lock (`qrLocked` + `lastScannedTimeRef`) and haptic feedback.
     * Flashlight/torch toggle (`enableTorch`).
     * Friendly error handling for `422 INVALID_QR_FORMAT` (including `TRANSFER_QR` hint when scanning a `VTX1.` P2P transfer code in verify mode).

2. **Low-Confidence Fallback & Streak Escalation**:
   * Intercepts `422 WATERMARK_LOW_CONFIDENCE` responses in `useScanner` and triggers `useScanStore.recordLowConfidence`.
   * Displays a fallback modal offering **Retry Logo Scan** or **Switch to QR Scan**.
   * Automatically switches `ScannerView` to `QR` mode after 2 consecutive low-confidence watermark reads (`lowConfidenceStreak >= 2`).

3. **Shared Verdict Screen (`/scan-result`)**:
   * Triggers success, warning, or error haptic feedback (`Haptics.notificationAsync`) on mount.
   * Displays verification method and confidence (`Invisible Watermark (XX% match)` vs `HMAC-SHA256 Signed QR Code`).
   * Renders distinct verdict banners:
     * **GENUINE**: Green banner, product specs (`SpecList`), batch metadata, cryptographic provenance `Timeline`, and `"You own this item in your Vault"` badge when `is_owner: true`.
     * **ALREADY_CLAIMED**: Amber lock banner with `LimitedTwinView` summary (serial, product, claimed date) and P2P transfer guidance (no owner identity or timeline exposed).
     * **FAKE**: Red counterfeit warning banner with diagnostic `reason` (`TWIN_NOT_FOUND`, `INVALID_SIGNATURE`) and `"Report Suspected Counterfeit"` action.
   * **Backend-Driven Contextual Actions (`allowed_actions`)**:
     * `RECEIVE` ➔ Opens `"Mark Received into Store"` modal (`POST /retailer/twins/:id/events`).
     * `INSPECT` ➔ Opens `"Log Store Inspection"` modal (`OK`, `DAMAGED`, `SUSPICIOUS`).
     * `SELL` ➔ Navigates to Retailer POS (`/(retailer)/(tabs)/pos`) prefilled with the unit.
     * `APPEND_EVENT` ➔ Navigates to Manufacturer Twin Ledger (`/(manufacturer)/twins/[id]`).
     * `INITIATE_TRANSFER` ➔ Navigates to Consumer Transfer flow (`/(consumer)/(tabs)/transfer`).

4. **Role-Wide Scanner Integration**:
   * Elevated center QR button in `PhonePeTabBar` routes directly to each role's scanner tab:
     * Manufacturer: [`src/app/(manufacturer)/(tabs)/scan.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/(tabs)/scan.tsx)
     * Retailer: [`src/app/(retailer)/(tabs)/scan.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(retailer)/(tabs)/scan.tsx)
     * Consumer: [`src/app/(consumer)/(tabs)/scan.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/(tabs)/scan.tsx)

---

## 2. How It Is Done (Technical & Implementation Architecture)

```mermaid
sequenceDiagram
    autonumber
    actor User as Authenticated User (Any Role)
    participant View as ScannerView (Expo Camera)
    participant Hook as useScanner + scanStore
    participant API as Node/Express API
    participant Py as FastAPI Watermark Service

    User->>View: Aligns logo & taps Shutter (or picks from gallery)
    View->>View: Center square crop + 1024px JPEG (q=0.92)
    View->>Hook: onLogoCaptured(uri)
    Hook->>API: POST /api/products/scan-logo (multipart "image")
    API->>Py: POST /internal/watermark/decode
    Py-->>API: { decoded, twin_code, confidence }

    alt confidence < threshold or !decoded
        API-->>Hook: 422 WATERMARK_LOW_CONFIDENCE
        Hook->>Hook: recordLowConfidence() (streak + 1)
        Hook-->>User: Show fallback sheet (or auto-switch to QR at streak >= 2)
    else valid decode
        API-->>Hook: 200 { verdict, verification_method, allowed_actions, twin }
        Hook->>Hook: setResult(data) + Haptics
        Hook-->>User: Navigate to /scan-result modal
    end
```

### Key Technical Components:

| File / Component | Purpose |
|---|---|
| [`src/components/ScannerView.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ScannerView.tsx) | Dual-mode `CameraView` with alignment overlay, 1024px square crop/resize, gallery picker, 2s QR debounce, torch toggle, and low-confidence fallback modal. |
| [`src/hooks/useScanner.ts`](file:///D:/mini_project/VeriTwin/frontend/src/hooks/useScanner.ts) | Orchestrates logo/QR API calls, haptic feedback, `WATERMARK_LOW_CONFIDENCE` and `INVALID_QR_FORMAT` handling, and navigation to `/scan-result`. |
| [`src/store/scanStore.ts`](file:///D:/mini_project/VeriTwin/frontend/src/store/scanStore.ts) | Zustand store managing `currentResult`, `lowConfidenceStreak`, `fallbackModalVisible`, `fallbackDetails`, and `busy` state. |
| [`src/api/scan.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/scan.ts) | Cross-platform multipart `scanLogo` (Web `File`/`Blob` + Native `{ uri, name, type }`, `image/jpeg` / `image/png` normalization), `scanQr`, and `getTwin`. |
| [`src/api/client.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/client.ts) | Axios client & request interceptor stripping `Content-Type` on Web `FormData` so multipart boundaries generate cleanly. |
| [`src/app/scan-result.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/scan-result.tsx) | Shared verdict modal rendering `GENUINE`, `ALREADY_CLAIMED`, and `FAKE` views, `Timeline`, and `allowed_actions` sheets/shortcuts. |
| [`src/app/(manufacturer)/(tabs)/scan.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(manufacturer)/(tabs)/scan.tsx) | Manufacturer scanner tab entry point. |
| [`src/app/(retailer)/(tabs)/scan.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(retailer)/(tabs)/scan.tsx) | Retailer scanner tab entry point. |
| [`src/app/(consumer)/(tabs)/scan.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/(tabs)/scan.tsx) | Consumer anti-counterfeit scanner tab entry point. |
