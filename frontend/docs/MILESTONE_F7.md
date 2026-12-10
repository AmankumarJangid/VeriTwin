# Milestone F7 — Peer-to-Peer Resale Handshake

> **Modules:** Consumer P2P Resale Hub (`/(consumer)/(tabs)/transfer`), Seller Transfer QR (`/(consumer)/transfer/[twinId]`), Buyer Claim Scanner (`/(consumer)/transfer/claim`), P2P UI (`CountdownRing`, `QRCodeCard`)  
> **Role:** `CONSUMER` (`riya@veritwin.dev` ⇄ `arjun@veritwin.dev`)  
> **API Contracts:** `POST /api/consumer/transfers`, `GET /api/consumer/transfers/:transferId`, `DELETE /api/consumer/transfers/:transferId`, `POST /api/consumer/transfers/claim`

---

## 1. What Milestone F7 Does

Milestone F7 implements **in-person Peer-to-Peer secondary resale custody transfer** between two VeriTwin consumers using single-use, 120-second cryptographic `VTX1.` tokens:

```
Seller (Owner)                                     Buyer
──────────────                                     ─────
Opens Vault / P2P Hub                              Opens P2P Hub → Scan Transfer QR
  │                                                  │
  ▼ POST /api/consumer/transfers { twin_id }         │
Generates VTX1.<token> (120s TTL)                    │
Renders QRCodeCard + CountdownRing + KeepAwake       │
Polls GET /consumer/transfers/:id (every 2s) ───────► Scans QR / Picks Gallery QR / Pastes VTX1
                                                       │
                                                       ▼ POST /api/consumer/transfers/claim
                                                     Atomic DB Swap + RESOLD Hash Event
  ◄──────────────────────────────────────────────────┘
Sees status = CLAIMED → Celebration → Vault Refreshes  Sees "Ownership Claimed!" → Certificate
```

### Key Capabilities Built:

1. **Consumer P2P Resale Hub (`/(consumer)/(tabs)/transfer`)**:
   * **Buyer Entry Card**: Prominent `"Scan Transfer QR (Buyer)"` CTA launching the QR-only claim scanner (`/(consumer)/transfer/claim`).
   * **Seller Item Selector**: Lists all owned Vault items (`GET /api/consumer/vault`, focus-refreshed) with active transfer badges and one-tap `"Generate QR"` navigation to `/(consumer)/transfer/[twinId]`.

2. **Seller Transfer QR & Live Polling (`/(consumer)/transfer/[twinId]`)**:
   * Calls `POST /api/consumer/transfers` to mint a fresh single-use `VTX1.` token (`120s` TTL) while loading item summary via `GET /api/consumer/vault/:twinId`.
   * Keeps the screen awake via `expo-keep-awake` (`activateKeepAwakeAsync` / `deactivateKeepAwake`).
   * Renders `QRCodeCard` (`260px` vector QR with white quiet zone + copyable payload pill) and `CountdownRing` (SVG progress ring driven by server `expires_at` timestamp so backgrounding stays accurate).
   * Polls `GET /api/consumer/transfers/:transferId` every `2000ms` while `PENDING`:
     * **`CLAIMED`**: Stops polling, triggers success haptic, and renders `"Ownership Transferred!"` with `"Back to My Vault"`.
     * **`EXPIRED`**: Stops polling, triggers warning haptic, and offers `"Generate New QR"`.
   * **`Cancel Transfer`**: Calls `DELETE /api/consumer/transfers/:transferId` and returns to the previous screen.

3. **Buyer QR-Only Claim Scanner (`/(consumer)/transfer/claim`)**:
   * `CameraView` locked exclusively to `barcodeTypes: ['qr']` with `2s` scan debounce and torch toggle.
   * Supports **Gallery QR decoding** (`scanFromURLAsync(uri, ['qr'])`) and **Paste VTX1 Payload** modal for desktop/web verification.
   * Calls `POST /api/consumer/transfers/claim` and renders friendly error messages (`TRANSFER_EXPIRED`, `TRANSFER_ALREADY_USED`, `CANNOT_CLAIM_OWN`, `TRANSFER_INVALID`, `INVALID_QR_FORMAT`) with immediate retry.
   * On success, displays `"Ownership Claimed!"` with the acquired `TwinView`, `RESOLD` event hash, and shortcuts to `"View Ownership Certificate"` or `"Go to My Vault"`.

---

## 2. How It Is Done (Technical & Implementation Architecture)

### Key Technical Components:

| File / Component | Purpose |
|---|---|
| [`src/app/(consumer)/(tabs)/transfer.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/(tabs)/transfer.tsx) | Interactive P2P Resale Hub with buyer claim CTA and owned-item seller launcher. |
| [`src/app/(consumer)/transfer/[twinId].tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/transfer/[twinId].tsx) | Seller handshake screen: `POST /consumer/transfers`, `CountdownRing`, `QRCodeCard`, `expo-keep-awake`, 2s polling, and cancel/regenerate controls. |
| [`src/app/(consumer)/transfer/claim.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/app/(consumer)/transfer/claim.tsx) | Buyer QR-only claim scanner (`CameraView` + `scanFromURLAsync` + manual paste modal), `POST /consumer/transfers/claim`, and success certificate view. |
| [`src/components/ui/CountdownRing.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/CountdownRing.tsx) | `react-native-svg` circular TTL ring computed from `expiresAt` with safe interval cleanup on expiry. |
| [`src/components/ui/QRCodeCard.tsx`](file:///D:/mini_project/VeriTwin/frontend/src/components/ui/QRCodeCard.tsx) | `react-native-qrcode-svg` card with quiet-zone framing and tap-to-copy payload pill. |
| [`src/api/consumer.ts`](file:///D:/mini_project/VeriTwin/frontend/src/api/consumer.ts) | Added `createTransfer`, `getTransferStatus`, `cancelTransfer`, and `claimTransfer` typed against [`src/types/api.ts`](file:///D:/mini_project/VeriTwin/frontend/src/types/api.ts). |
| [`src/utils/errors.ts`](file:///D:/mini_project/VeriTwin/frontend/src/utils/errors.ts) | Added `TRANSFER_INVALID` and `TRANSFER_QR` hint mapping. |


 Here is how to test the Milestone F7 P2P Resale Handshake right now (both on Desktop Web using two browser windows and on physical phones).
  ──────
  Prerequisites
  Ensure the stack from D:/mini_project/VeriTwin/HOW_TO_RUN.md is running:
  1. Backend API (backend/api: npm run dev on :4000)
  2. Frontend (frontend: npx expo start ➔ press w for Web at http://localhost:8081, or scan QR in Expo Go)
  ──────
  Option A: Fastest Test on Desktop Web (Two Browser Windows)

  Use Window 1 (Normal) for the Seller and Window 2 (Incognito/Private) for the Buyer so their login sessions stay separate:
  1. Log in to both accounts:
      • Window 1: Open http://localhost:8081 ➔ tap Riya Sharma (riya@veritwin.dev / Riya@123) or Arjun Verma (arjun@veritwin.dev / Arjun@123) — whichever currently has
      an item in My Vault. (If neither has an item, log in as retail@veritwin.dev and complete a POS sale to Riya first.)
      • Window 2 (Incognito): Open http://localhost:8081 ➔ log in as the other consumer account.
  2. Seller generates the Transfer QR (Window 1):
      • Open My Vault ➔ tap any item card to open its Ownership Certificate (/(consumer)/vault/[twinId]), then tap Sell / Initiate Transfer (or open the P2P Resale tab
      and tap Generate QR on the item).
      • You will see:
          • The 260px VTX1. QR code (QRCodeCard).
          • The 02:00 Countdown Ring ticking down from 120s.
          • Waiting for buyer to scan & claim… live polling status.
      • Click the VTX1.... copy pill right below the QR code to copy the transfer payload.
  3. Buyer claims ownership (Window 2):
      • Open the P2P Resale tab ➔ tap Scan Transfer QR (Buyer).
      • Tap Paste VTX1 Payload (or pick a screenshot of the QR via Gallery), paste the copied VTX1.... string, and tap Claim Ownership.
      • Expected Result in Window 2 (Buyer):
          • Shows Ownership Claimed! with a RESOLD badge and SHA-256 hash.
          • Tap View Ownership Certificate ➔ confirms the new owner and full masked provenance timeline ending in P2P Ownership Transfer.
      • Expected Result in Window 1 (Seller):
          • Within 2 seconds, the polling screen automatically switches to Ownership Transferred! ➔ tap Back to My Vault and confirm the item is no longer in the
          Seller's vault.
  ──────
  Option B: Two Physical Phones (Live Camera QR Scan)
  1. Point frontend/.env EXPO_PUBLIC_API_URL to your PC's LAN IP (http://<YOUR_LAN_IP>:4000/api) and run npx expo start.
  2. Open Expo Go on Phone 1 (Seller) and Phone 2 (Buyer) logged into Riya and Arjun.
  3. On Phone 1, tap Sell / Initiate Transfer to display the VTX1. QR (screen stays awake automatically).
  4. On Phone 2, go to P2P Resale ➔ Scan Transfer QR (Buyer) and point the camera at Phone 1's QR code.
  5. Phone 2 claims immediately and Phone 1 auto-transitions to Ownership Transferred! within 2 seconds.
  ──────
  Extra Edge Cases You Can Verify

  • Self-Claim Protection: Copy your own VTX1. payload and paste it in Scan Transfer QR (Buyer) on the same account ➔ shows "You can't claim your own item."
  (CANNOT_CLAIM_OWN).
  • Cancel Transfer: Generate a transfer QR and tap Cancel Transfer ➔ returns to vault, and trying to claim that old VTX1. payload returns "This transfer was already
  claimed or cancelled." (TRANSFER_ALREADY_USED).
  • Expiry & Regeneration: Wait for the 120s CountdownRing to hit 00:00 ➔ switches to Transfer QR Expired with a Generate New QR button (and claiming the expired payload
  shows "This transfer QR has expired...").
  • Wrong QR Type Guard: Scanning/pasting a VTX1. transfer QR inside the main Scan QR anti-counterfeit tab shows "That's a transfer QR — open P2P Resale → Claim Transfer
  to scan it." (INVALID_QR_FORMAT with TRANSFER_QR hint).

  ○ Thought for 14.5s (React Native SVG component usage triggers a DOM property error for 'transform-origin' during web rendering. Initial assumption targets standard SV...)
● Ran (Get-ChildItem -Path src -Recurse -Include *.ts,*.tsx | Select-String -Pattern "rotation=|origin=|transform-origin")
● Edited 1 file (CountdownRing.tsx)
● Ran (npx tsc --noEmit ; echo "TSC_EXIT=$LASTEXITCODE" ; npx expo lint ; echo "LINT_EXIT=$LASTEXITCODE") (ctrl+o to expand)
  Fixed the React 19 Web DOM property warning (transform-origin on <circle>) in CountdownRing.tsx by rotating the parent <Svg> via style={{ transform: [{ rotate: '-
  90deg' }] }} instead of rotation/origin props on <Circle>. Running npx tsc --noEmit and npx expo lint to verify.
  That error came from react-native-svg on Web: passing rotation="-90" and origin={...} to <Circle> inside src/components/ui/CountdownRing.tsx caused react-native-svg to
  emit a kebab-case transform-origin attribute onto the DOM <circle> element, which React 19 flags as Invalid DOM property 'transform-origin'.

  Fix Applied

  • Updated src/components/ui/CountdownRing.tsx:84-128 to remove rotation and origin from <Circle> and rotate the parent <Svg> via standard React Native style
  (transform: [{ rotate: '-90deg' }]), which renders cleanly across iOS, Android, and Web.
  • Searched the codebase and confirmed no other components use rotation= or origin= SVG props.

  Verification

  • npx tsc --noEmit: passed (TSC_EXIT=0, 0 errors).
  • npx expo lint: passed (LINT_EXIT=0, 0 errors, 0 warnings).

  Reload the Web app (r or browser refresh) on the Seller Transfer QR screen to confirm the RedBox error is gone.