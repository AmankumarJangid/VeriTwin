# VeriTwin — Mobile & Web Frontend (Expo / React Native)

Expo SDK 58 + TypeScript + Expo Router client for **VeriTwin** — a tamper-evident Digital Twin authentication and provenance platform across three role-based workspaces (`MANUFACTURER`, `RETAILER`, `CONSUMER`).

---

## 1. Prerequisites & Setup

1. Ensure the backend API (`:4000`) and Python watermark service (`:8000`) are running (see [HOW_TO_RUN.md](../HOW_TO_RUN.md)).
2. Install dependencies:
   ```powershell
   cd D:\mini_project\VeriTwin\frontend
   npm install
   ```
3. Configure `.env`:
   ```env
   EXPO_PUBLIC_API_URL=http://localhost:4000/api
   ```
   - Android emulator automatically maps `localhost` to `10.0.2.2` in [client.ts](src/api/client.ts).
   - For a **physical phone on Wi-Fi**, set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:4000/api`.

4. Start Expo:
   ```powershell
   npx expo start
   ```
   - Press `w` for Desktop Web (`http://localhost:8081`).
   - Press `a` for Android emulator.
   - Scan the QR code with **Expo Go** on a physical device.

---

## 2. Demo Accounts & Invite Codes

| Role | Email | Password | Organization / Notes |
|---|---|---|---|
| **MANUFACTURER** | `maker@veritwin.dev` | `Maker@123` | Aurelia Watches |
| **RETAILER** | `retail@veritwin.dev` | `Retail@123` | TimeHouse Retail |
| **CONSUMER** | `riya@veritwin.dev` | `Riya@123` | Riya Sharma |
| **CONSUMER** | `arjun@veritwin.dev` | `Arjun@123` | Arjun Verma (P2P Resale buyer) |

Registration Invite Codes (configured in `backend/api/.env`):
- Manufacturer: `MAKER-2026`
- Retailer: `RETAIL-2026`

---

## 3. Verification Commands

```powershell
npx tsc --noEmit                  # TypeScript check
npx expo lint                     # ESLint check
npx expo-doctor                   # Expo dependency & config diagnostics
npx expo export --platform web    # Production web & SSR bundle check
```

---

## 4. End-to-End Demo Rehearsal Checklist

1. **Manufacturer (`maker@veritwin.dev`):**
   - Create/pick product & batch ➔ Mint Digital Twins with a `>= 512×512` logo (`twins/create`).
   - Save or share the watermarked logo PNG and signed QR code.
   - Bulk-mark batch `QA_PASSED` and `DISPATCHED_TO_RETAIL` to TimeHouse Retail.
2. **Retailer (`retail@veritwin.dev`):**
   - Open Store Inventory (`Incoming`), mark unit received (`RECEIVED_AT_RETAIL`), and log store inspection (`INSPECTED: OK`).
   - Launch POS, look up `riya@veritwin.dev`, and complete `FIRST_SALE`.
3. **Dual-Mode Verification (`/scan-result`):**
   - Scan Riya's watermarked logo as Riya ➔ `GENUINE` (`is_owner: true`, `INITIATE_TRANSFER`).
   - Scan the same logo as Arjun (`arjun@veritwin.dev`) ➔ `ALREADY_CLAIMED` (limited view, owner masked).
   - Scan an unwatermarked logo ➔ `422 WATERMARK_LOW_CONFIDENCE` fallback sheet ➔ auto-switches to **Signed QR** on 2nd failure.
   - Scan a tampered QR / unknown code ➔ `FAKE` (`INVALID_SIGNATURE` / `TWIN_NOT_FOUND`).
4. **Consumer P2P Resale (`riya@veritwin.dev` ⇄ `arjun@veritwin.dev`):**
   - Riya opens Vault item ➔ `Sell / Initiate Transfer` (`120s` `VTX1.` QR + `CountdownRing`).
   - Arjun opens `P2P Resale` ➔ `Scan Transfer QR (Buyer)` ➔ claims item atomically (`RESOLD` block appended).
5. **Manufacturer Analytics & Integrity:**
   - Open Manufacturer Dashboard (`7d/30d/90d` KPIs, lifecycle bar, method split, daily chart, clone alerts), inspect Global Audit Feed, and run `Verify Chain` on any twin.
