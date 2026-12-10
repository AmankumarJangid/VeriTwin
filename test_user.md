 You are completely right! When you ran npm run dev, server.ts
  automatically executed the seed insertion:

  • ✅ 4 Demo Accounts:
      • Manufacturer: maker@veritwin.dev (Maker@123)
      • Retailer: retail@veritwin.dev (Retail@123)
      • Consumer: riya@veritwin.dev (Riya@123)
      • Consumer: arjun@veritwin.dev (Arjun@123)
  • ✅ Product Master: WCH-CHR-001 (Chrono Classic 42 by Aurelia,
  MRP ₹24,999)
  • ✅ Initial Batch: B-2026-11-A (100 units)

  The database is primed and ready. We can now proceed to test
  the endpoints or move directly to the frontend whenever you
  want!

## TESTING

 ### 1. Special Unit Testing Suite (Runs in isolation)

  The unit testing suite executes in under 1.5 seconds without
  needing a running database or server. It verifies the
  cryptographic and architectural core:

  • HMAC-SHA256 QR Signer & Verifier (qrSigner.test.ts): Verifies
  timing-safe verification, rejection of single-character
  tampering, rejection of forged twin IDs, and rejection of wrong
  secrets.
  • State Machine Transitions (stateMachine.test.ts): Tests the
  transition rules from MANUFACTURED -> QA_PASSED -> IN_TRANSIT -
  > IN_RETAIL -> SOLD -> RESOLD, ensuring illegal jumps and
  unauthorized roles are blocked.
  • Twin Code & Serial Formats (serialAndCodes.test.ts):
  Validates 8-character uppercase hex twin codes and exact VT-
  <CAT3>-<YYYY>-<SEQ> formatting for all product categories.
  • Tamper-Evident SHA-256 Hash Chain (hashChain.test.ts):
  Verifies genesis prev_hash (0 × 64), deterministic canonical
  JSON key sorting, and tamper detection when previous events are
  modified.
  • Role-Based Masking (twinViewMasking.test.ts): Tests identity
  protection for consumers, masking of retailer organizations
  from consumers, and computation of the allowed_actions matrix.
  • P2P Transfer Security (transferSecurity.test.ts): Tests 32-
  byte base64url random tokens, storage hashing (raw tokens never
  saved), 120s TTL expiration, and self-claim prevention.

  Result: 29/29 tests passing.
  ──────
  ### 2. How to Run the Tests

  #### Run Unit Tests:

    cd D:\mini_project\VeriTwin\testing
    npm run test:unit

  #### Run Full Integration Tests (Against running backend API):

    # In terminal 1 (start API):
    cd D:\mini_project\VeriTwin\backend\api
    npm run dev
    
    # In terminal 2 (run integration suite):
    cd D:\mini_project\VeriTwin\testing
    npm run test:integration

  #### Run All Tests:

    cd D:\mini_project\VeriTwin\testing
    npm test

### Image service Running  

 Thought for 6s

  ### Why You Saw "image_service": "error"
  When you visited /api/health, the health check tried to send a
  request to http://localhost:8000/health (the Python watermark
  microservice).

  Because the Python service on port 8000 was not running yet, it
  reported "image_service": "error".
  ──────
  ### How It's Resolved
  #### 1. Instant Fix in Mock Mode (Already Applied)

  In backend/api/.env, IMAGE_SERVICE_MOCK=true is enabled so you
  can develop and test the API and frontend without needing
  Python running.

  I updated healthCheck() so that when mock mode is on, it
  recognizes this and returns "ok". Refresh your
  http://localhost:4000/api/health page and you will see:

    {
      "success": true,
      "data": {
        "api": "ok",
        "db": "ok",
        "image_service": "ok",
        "time": "..."
      }
    }
  ──────
  #### 2. Want to Run the Real Python Watermark Service (Port    
  8000)?
  If you want the real Python DWT-DCT watermark service running
  alongside Node:

  In a new terminal:

    cd D:\mini_project\VeriTwin\backend\image-service
    .\run.ps1

  (Or simply double-click run.bat in that folder).

  This automatically creates a Python virtual environment (venv),
  installs opencv, fastapi, and invisible-watermark, and boots
  the service on port 8000.


 Your screenshot confirms the 400 Image file is required error is resolved—the backend is now receiving the uploaded file and returning 422 WATERMARK_LOW_CONFIDENCE.
  There were three separate causes behind what you saw:
  1. Why the Gallery QR upload still hit /products/scan-logo

  • In src/components/ScannerView.tsx, handlePickFromGallery ignored mode === 'QR' and always called onLogoCaptured (POST /api/products/scan-logo).
  • Fixed:
      • In QR mode, Gallery now runs scanFromURLAsync(asset.uri, ['qr']) (without square-cropping off the QR border) and passes the decoded payload to onQrScanned (POST
      /api/products/scan-qr).
      • Added a clickable Scanning QR · Paste Payload button in QR mode so you can also paste a VT1.... payload directly on desktop web when no webcam barcode is
      available.

  2. Why the full-screen "Console Error" overlay blocked the Fallback Sheet

  • In src/utils/logger.ts:44-49, API_ERR logged with console.error(...), which triggers Expo's blocking RedBox overlay on expected 422 WATERMARK_LOW_CONFIDENCE
  responses and hides the "Switch to QR Scan" bottom sheet.
  • Fixed: API_ERR now outputs console.warn(...) to the terminal/browser console while still recording level: 'error' entries in DevLogsModal.

  3. Why POST /api/products/scan-logo returned confidence: 0

  • In backend/api/.env, IMAGE_SERVICE_MOCK=true is currently set. Per D:/mini_project/VeriTwin/backend/api/src/services/imageServiceClient.ts:32-39, when
  IMAGE_SERVICE_MOCK is enabled without an x-mock-twin-code header, decode() always returns { decoded: false, confidence: 0 }.
  • To test real watermark logo decoding:
      1. Start the Python service in backend/image-service (e.g., .\run.ps1).
      2. Set IMAGE_SERVICE_MOCK=false in backend/api/.env and restart the Node API (npm run dev).
  • To test Signed QR right now (no Python service needed):
      • Switch the scanner to Signed QR, then either scan the QR on camera, pick the saved QR PNG via Gallery, or tap Scanning QR · Paste Payload and paste the VT1....
      string.


  Verification

  • npx tsc --noEmit passed (TSC_EXIT=0, 0 errors).
  • npx expo lint passed (LINT_EXIT=0, 0 errors, 0 warnings).




   Priority 1 watermark fixes are verified against the live Python service on port 8000; running npx tsc --noEmit and npx expo lint on the frontend now.

  Priority 1 fixes are complete and verified across both the Python watermark service and the Expo frontend.
  Root Cause Found

  Benchmarking on the sample brand logo (D:/mini_project/VeriTwin/backend/api/assets-sample/logo.png) revealed why scan-logo returned confidence: 0:
  1. Pure #000 / #FFF brand logos had 100% of their pixels at 0 or 255, causing YUV -> BGR conversion in imwatermark (dwtDct) to clip the chrominance watermark signal
  back to 0 / 255 (45% bit accuracy — random noise — even in memory with zero compression).
  2. dwtDct also collapsed under JPEG 0.92 compression (0.45 accuracy), and D:/mini_project/VeriTwin/backend/image-service/app/preprocess.py ran perspective_correct()
  (512×512 warp) and fastNlMeansDenoisingColored before attempting a clean direct decode.
  3. src/components/ScannerView.tsx forced allowsEditing: true and resized/re-encoded gallery PNG picks to 1024px JPEG.
  ──────
  Changes Implemented
  • Watermark Encoder & Decoder (D:/mini_project/VeriTwin/backend/image-service/app/watermark.py):
      • Switched from dwtDct to dwtDctSvd (scales=[0, 36, 0]) with [4, 251] safe pixel headroom so pure black/white logos retain U-channel watermark coefficients (PSNR =
      35.8 dB on B&W logo.png, 36.6 dB on synthetic color images).
      • Added input dimension/channel guards in decode_image().
  • Multi-Stage Decode Pipeline (D:/mini_project/VeriTwin/backend/image-service/app/preprocess.py):
      • Stage 1 (raw_direct): Tries decode_image directly on the unmodified image first (confidence: 1.0).
      • Stage 2 (canonical_sizes): Checks 512×512, 768×768, and 1024×1024 so 1024px JPEG camera captures of 512px logos decode reliably (confidence: 0.96).
      • Stage 3 (perspective + scale_rotation_sweep): Runs light scale/rotation sweep before luminance-only CLAHE (enhance()), removing destructive color denoising and
      calibrating sweep confidence above 0.75.
  • Lossless Gallery Path (src/components/ScannerView.tsx:162-217):
      • In LOGO mode, handlePickFromGallery sets allowsEditing: false and passes 512–2048px PNG/JPEG files directly without lossy JPEG re-encoding.
  • Tests & Checklist:
      • Updated D:/mini_project/VeriTwin/backend/image-service/tests/test_watermark.py and checked off Priority 1 in docs/TODO_FIXES.md.

  ──────
  Verification Results
  • Live FastAPI HTTP Roundtrip (http://localhost:8000):
      • Unmodified encoded PNG (9F3A27C1): decoded: true, confidence: 1.0 (257.9 ms).
      • Resized 1024×1024 + JPEG 92 (9F3A27C1): decoded: true, confidence: 0.96 (1513.3 ms).
      • Unwatermarked B&W & synthetic images: decoded: false (0 false positives).
  • Backend Health (http://127.0.0.1:4000/api/health): api: "ok", db: "ok", image_service: "ok" (IMAGE_SERVICE_MOCK=false confirmed in backend/api/.env).
  • Frontend Checks: npx tsc --noEmit (TSC_EXIT=0) and npx expo lint (LINT_EXIT=0) passed with 0 errors.
  │ Important: Twins minted before this update do not contain the dwtDctSvd headroom watermark—mint a new twin first, download its watermarked logo, and test scanning it
  │ via scan-logo.


 Implemented Milestone F7 — Peer-to-Peer Resale Handshake across Consumer APIs, reusable P2P components, Seller/Buyer flows, and documentation.
  1. APIs, Types & Reusable Components
  • Transfer DTOs & APIs (src/types/api.ts:336-364, src/api/consumer.ts:39-66): Added createTransfer, getTransferStatus, cancelTransfer, and claimTransfer.
  • Error Mapping (src/utils/errors.ts:20-33): Added TRANSFER_INVALID and TRANSFER_QR hint messaging.
  • CountdownRing (src/components/ui/CountdownRing.tsx): react-native-svg circular TTL indicator driven by expiresAt with automatic interval cleanup on expiry.
  • QRCodeCard (src/components/ui/QRCodeCard.tsx): react-native-qrcode-svg quiet-zone card (260px) with tap-to-copy VTX1. payload pill.
  2. Seller & Buyer P2P Screens
  • Navigation Wiring (_layout.tsx/_layout.tsx), src/components/navigation/PhonePeTabBar.tsx:153-164): Registered transfer/[twinId] and transfer/claim on the Consumer
  <Stack> with automatic tab-bar hiding; updated vault/[twinId].tsx file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/vault/[twinId].tsx#L210-L216 and
  src/app/scan-result.tsx:307-317 to push directly to /(consumer)/transfer/${twinId}.
  • P2P Resale Hub (transfer.tsx/(tabs)/transfer.tsx)): Buyer "Scan Transfer QR" CTA plus owned Vault item list for launching seller handshakes.
  • Seller Handshake (transfer/[twinId].tsx file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/transfer/[twinId].tsx): Creates single-use VTX1. transfer token
  (120s TTL), keeps screen awake (expo-keep-awake), polls GET /consumer/transfers/:id every 2s, handles CLAIMED (celebration + vault return), EXPIRED ("Generate New QR"),
  and DELETE /consumer/transfers/:id cancel.
  • Buyer Claim Scanner (transfer/claim.tsx/transfer/claim.tsx)): QR-only CameraView (2s debounce + torch), Gallery QR decode (scanFromURLAsync), "Paste VTX1 Payload"
  modal, POST /consumer/transfers/claim, friendly error feedback, and acquired ownership confirmation with RESOLD hash.

  3. Documentation & Verification

  • Created docs/MILESTONE_F7.md and updated CHECKPOINT.md and docs/TODO_FIXES.md.
  • Live P2P E2E API Checks (http://127.0.0.1:4000/api): Verified POST /consumer/transfers (201, VTX1.), PENDING poll, 400 CANNOT_CLAIM_OWN, POST
  /consumer/transfers/claim (200 RESOLD), CLAIMED poll, 409 TRANSFER_ALREADY_USED replay guard, DELETE cancel (CANCELLED), and 422 INVALID_QR_FORMAT.
  • Frontend Checks: npx tsc --noEmit (TSC_EXIT=0), npx expo lint (LINT_EXIT=0), and npx expo export --platform web (EXPORT_EXIT=0, 1186 web modules + SSR bundle) all
  passed.


   Fixed the ListFooterComponent type in audit.tsx, wrote docs/MILESTONE_F8.md, and updated CHECKPOINT.md and TODO_FIXES.md. Waiting for npx tsc --noEmit, npx expo lint,
  and npx expo export --platform web to finish.

  Implemented Milestone F8 — Manufacturer Analytics, Audit Feed & Bulk Batch Events.

  1. APIs & Navigation

  • Types & Endpoints (src/types/api.ts:365-407, src/api/manufacturer.ts:148-173): Added AnalyticsOverviewData, AuditEventItem, getAnalyticsOverview(days), and
  getAuditFeed(params) (alongside existing bulkBatchEvents).
  • Stack & Tab Bar Wiring (_layout.tsx/_layout.tsx#L16-L19), src/components/navigation/PhonePeTabBar.tsx:160-165): Registered audit on the Manufacturer <Stack> and hid
  the bottom tab bar on the audit screen.

  2. Manufacturer Screens Built / Upgraded

  • Analytics Dashboard (index.tsx/(tabs)/index.tsx)):
      • 7d / 30d / 90d analytics window selector with useFocusEffect refresh and Retry error handling.
      • 2×2 KPI cards (Products, Batches, Twins, Scans), Twin Lifecycle stacked status bar (MANUFACTURED ➔ SOLD), Watermark vs Signed QR split + QR Fallback %, verdict
      counts (GENUINE, ALREADY_CLAIMED, FAKE), Scans Per Day chart, tappable Clone Alerts linking to /(manufacturer)/twins/[id], and Audit Feed quick action.
  • Global Audit Feed (audit.tsx/audit.tsx)):
      • Paginated GET /manufacturer/audit feed with event-type filter chips (All Events through Resold), copyable SHA-256 hash pills, pull-to-refresh, and tap-to-twin
      navigation.
  • Bulk Batch Events (batches.tsx/(tabs)/batches.tsx)):
      • Added "Bulk QA / Dispatch Batch" modal supporting QA_PASSED and DISPATCHED_TO_RETAIL (with destination retailer selection) and live UPDATED / SKIPPED summary
      feedback.


  3. Documentation & Verification

  • Created docs/MILESTONE_F8.md and updated CHECKPOINT.md and docs/TODO_FIXES.md.
  • Live API Checks (http://127.0.0.1:4000/api): Verified GET /manufacturer/analytics/overview across 7d, 30d, and 90d, GET /manufacturer/audit (unfiltered +
  event_type=RESOLD), and POST /manufacturer/batches/:batchId/events (updated/skipped).
  • Build & Lint: npx tsc --noEmit (TSC_EXIT=0), npx expo lint (LINT_EXIT=0), and npx expo export --platform web (EXPORT_EXIT=0, 1187 web modules + SSR bundle) all
  passed.
