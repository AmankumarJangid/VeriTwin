# VeriTwin — Setup, Run & Testing Guide

This guide covers how to start all three VeriTwin services (Python Watermark Service, Node.js Core API, and Expo Frontend) and run the test suites.

---

## 1. Prerequisites

| Tool | Version | Purpose |
|---|---|---|
| **Node.js** | 20+ | Backend Core API (`backend/api`), Frontend (`frontend`), and Test Suite (`testing`) |
| **PostgreSQL** | 15+ | Primary relational database (`veritwin`) |
| **Python** | 3.11 / 3.12 | Steganography & watermark microservice (`backend/image-service`) |

---

## 2. Database Configuration

PostgreSQL runs on `localhost:5432` with database `veritwin`:
- **Database:** `veritwin`
- **User:** `veritwin`
- **Password:** `veritwin`

Configured in `backend/api/.env`:
```env
DATABASE_URL=postgresql://veritwin:veritwin@localhost:5432/veritwin
```
*(On first startup, the backend automatically runs migrations and seeds the 4 demo accounts.)*

---

## 3. Running the Full Stack (3 Terminals)

### Terminal 1: Python Watermark Microservice (Port `8000`)
Required for real DWT-DCT-SVD steganographic logo encoding and decoding:
```powershell
cd D:\mini_project\VeriTwin\backend\image-service
.\run.ps1
```
*(Or double-click `backend\image-service\run.bat`.)*

Verify health:
```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
# Expected: { "status": "ok" }
```

> **Optional Mock Mode:** If you do not want to run Python, set `IMAGE_SERVICE_MOCK=true` in `backend/api/.env` and restart the Node API. Watermark logo decoding will return `422 WATERMARK_LOW_CONFIDENCE` and trigger the Signed QR fallback.

---

### Terminal 2: Node.js Core API (Port `4000`)
```powershell
cd D:\mini_project\VeriTwin\backend\api
npm install
npm run dev
```

Verify health:
```powershell
Invoke-RestMethod http://127.0.0.1:4000/api/health
```
Expected JSON:
```json
{
  "success": true,
  "data": {
    "api": "ok",
    "db": "ok",
    "image_service": "ok"
  }
}
```

---

### Terminal 3: Expo Mobile & Web Frontend (Port `8081`)
Check `frontend/.env`:
```env
EXPO_PUBLIC_API_URL=http://localhost:4000/api
```
*(Note: On Android emulators, `src/api/client.ts` automatically maps `localhost` to `10.0.2.2`. For a **physical phone on Wi-Fi**, set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:4000/api`.)*

Start Expo:
```powershell
cd D:\mini_project\VeriTwin\frontend
npm install
npx expo start
```

Target shortcuts:
- Press **`w`** (or run `npx expo start --web`) to open in browser at `http://localhost:8081`.
- Press **`a`** (or run `npx expo start --android`) for Android emulator.
- Scan the terminal QR code with **Expo Go** on a physical device.

---

## 4. Pre-Seeded Demo Accounts & Invite Codes

| Role | Email | Password | Organization / Notes |
|---|---|---|---|
| **MANUFACTURER** | `maker@veritwin.dev` | `Maker@123` | Aurelia Watches |
| **RETAILER** | `retail@veritwin.dev` | `Retail@123` | TimeHouse Retail |
| **CONSUMER** | `riya@veritwin.dev` | `Riya@123` | Primary Consumer (Riya Sharma) |
| **CONSUMER** | `arjun@veritwin.dev` | `Arjun@123` | Second Consumer for P2P Resale |

Registration Invite Codes (for new `MANUFACTURER` / `RETAILER` signups):
- Manufacturer: `MAKER-2026`
- Retailer: `RETAIL-2026`

---

## 5. Verification & Testing Commands

### Frontend Checks (`D:\mini_project\VeriTwin\frontend`)
```powershell
npx tsc --noEmit          # TypeScript check
npx expo lint             # ESLint check
npx expo export --platform web  # Production web bundle check
```

### Backend Unit & Integration Tests (`D:\mini_project\VeriTwin\testing`)
```powershell
npm run test:unit         # 29 fast unit tests (no DB/server needed)
npm run test:integration  # Live API integration tests (requires Terminal 2 running)
npm test                  # Both suites
```

### Backend API Build (`D:\mini_project\VeriTwin\backend\api`)
```powershell
npx tsc --noEmit
npm run build
npm test
```

---

## 6. Quick Troubleshooting

- **Watermark scan returns `422 WATERMARK_LOW_CONFIDENCE`:**
  1. Ensure `backend/image-service` is running on port `8000` and `IMAGE_SERVICE_MOCK=false` in `backend/api/.env`.
  2. Mint a **fresh** Digital Twin after starting the image service (twins minted while `IMAGE_SERVICE_MOCK=true` do not contain embedded watermark bits).
- **Testing Signed QR on Desktop Web without a webcam:**
  - Switch the scanner to **Signed QR** and use either **Gallery** (select the saved QR PNG) or tap **Scanning QR · Paste Payload** to paste the `VT1....` payload.

---

## 7. Physical Phone Camera QA Matrix (Hardware Verification)

Before production field rollout, run these manual checks on a real iOS/Android Expo Go or development build (pointed at your LAN IP):

| Test Case | Setup | Expected Result |
|---|---|---|
| Clean Digital Display Scan | Display watermarked logo PNG at 100% brightness, scan centered inside 72% frame | `GENUINE` verdict via `WATERMARK` (`confidence >= 0.75`) |
| Matte Printed Label Scan | Print watermarked logo (`>= 4cm × 4cm`) on matte paper under warm overhead light | `GENUINE` verdict without glare failure |
| Angled / Tilted Capture | Tilt phone `15°–20°` off-axis while keeping all logo edges inside frame | Perspective recovery decodes `twin_code` cleanly |
| Low Light / Glare Fallback | Obscure mark or reflect spotlight glare across logo | `422 WATERMARK_LOW_CONFIDENCE` triggers non-blocking fallback sheet → `Switch to QR Scan` |
| Tampered / Unwatermarked Logo | Scan brand logo that was never minted | Rejects with `422 WATERMARK_LOW_CONFIDENCE` (0% false positive) |
