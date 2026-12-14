Here is a simple breakdown of how watermarking, QR generation, and the
  differences between the two work in VeriTwin.
  ──────
  1. How the Image is Watermarked (Invisible Brand Mark)

  When a manufacturer creates Digital Twins in
  backend/api/src/modules/manufacturer/twins.controller.ts, each unit gets
  a unique 8-character hex code (twin_code, which is 32 bits — for example
  A55DD391).

  The Node backend sends your uploaded logo (minimum 512×512) and that
  twin_code to the Python service (backend/image-service/app/watermark.py),
  which hides the code inside the image pixels like this:

  1. Add an error-checking tag (40 bits total):
  It takes the 32-bit twin_code and computes an 8-bit CRC-8 checksum
  (compute_crc8), making 40 bits total. The CRC acts like a mini sanity
  check so random noise never pretends to be a valid code.
  2. Turn bits into tiny invisible patterns:
  Instead of writing text on the image, encode_image mixes 41
  mathematically orthogonal (non-interfering) 24×24 patterns:
      • 1 Sync Pilot pattern (acts like a hidden anchor so the scanner can
      find exact alignment even after cropping or screenshots).
      • 40 Bit patterns (one for each of the 40 bits — +pattern for 1, -
      pattern for 0).
  3. Repeat the tile across the image:
  That 24×24 pattern tile is resized to fit about 4.2 times across the
  shorter side of the logo and tiled across the whole image. Because it
  repeats everywhere, the code can still be read even if the edges are
  cropped or covered by a badge.
  4. Hide it in color channels (YUV), not brightness:
  Human eyes are very sensitive to brightness (Y), but much less sensitive
  to slight color shifts (U and V chrominance). So the watermark adds tiny
  (±2.5 to ±4) adjustments to U and V (keeping PSNR ≥ 35 dB, so the logo
  looks unchanged to the eye) and saves it as a .png.

  How scanning reads it back (backend/image-service/app/preprocess.py):
  When a user scans or uploads a photo/screenshot, multi_variant_decode
  strips any solid UI borders (trim_uniform_border), searches for the
  repeating tile spacing using 2D FFT autocorrelation
  (_find_period_autocorr), aligns with the Sync Pilot, averages all tiles
  together to boost the signal, extracts the 40 bits, and verifies the CRC-
  8 checksum.
  ──────
  2. How the QR Code is Generated (Signed Fallback QR)

  At the exact same time in
  backend/api/src/modules/manufacturer/twins.controller.ts:147-157, each
  unit also gets a Signed QR Code:

  1. Take the Twin's UUID (twin_id):
  Unlike the watermark (which holds the short 8-char twin_code), the QR
  holds the unit's full UUID.
  2. Cryptographically sign it (backend/api/src/services/qrSigner.ts):
  qrSigner.sign(twinId) builds a 3-part string:
    VT1.<base64url(twinId)>.<base64url(HMAC_SHA256(QR_HMAC_SECRET, "VT1." +
    twinId))>

      • VT1 tells the scanner this is a VeriTwin product QR (as opposed to
      VTX1. for consumer P2P resale transfers).
      • The HMAC-SHA256 signature uses the server's secret (QR_HMAC_SECRET).
      Nobody can forge or alter a twin_id without knowing that secret.
  3. Render the PNG:
  QRCode.toBuffer turns that VT1... string into a 512×512 black-and-white
  QR PNG (error correction level M, margin 2) stored in storage/qr/.

  How scanning reads it back
  (backend/api/src/modules/scan/scan.controller.ts:87-130):
  The phone reads the VT1... text, sends it to POST /api/products/scan-qr,
  and the backend re-computes the HMAC with crypto.timingSafeEqual. If the
  signature doesn't match, it immediately returns FAKE (INVALID_SIGNATURE).
  ──────
  3. How They Differ (In Simple Terms)

   Feature              │ Watermarked Brand  │ Signed Fallback QR
                        │ Mark               │
  ──────────────────────┼────────────────────┼─────────────────────────────
   Visibility           │ Invisible — hidden │ Visible — a standard black-
                        │ inside the logo    │ and-white square barcode.
                        │ itself; the brand  │
                        │ logo still looks   │
                        │ normal.            │
   What's stored inside │ Short 32-bit       │ Full twin_id UUID + HMAC-
                        │ twin_code + 8-bit  │ SHA256 signature
                        │ CRC-8 (40 bits     │ (VT1.<id>.<sig>).
                        │ total).            │
   Security mechanism   │ Subtle pixel-      │ Cryptographic signature
                        │ domain signal (U/V │ (HMAC-SHA256) that detects
                        │ chrominance tiles) │ tampering even before
                        │ verified against   │ checking the DB.
                        │ the database.      │
   Role in VeriTwin     │ Primary check      │ Fallback check (POST
                        │ (POST              │ /products/scan-qr) — used
                        │ /products/scan-    │ if lighting, glare, or
                        │ logo) — lets       │ damage causes 422
                        │ customers scan the │ WATERMARK_LOW_CONFIDENCE.
                        │ product's actual   │
                        │ logo directly.     │
   Sensitivity          │ Sensitive to heavy │ High contrast and easy for
                        │ glare, extreme     │ cameras to lock onto
                        │ distortion, or     │ quickly, even at low
                        │ tiny thumbnails    │ resolution.
                        │ because the signal │
                        │ must stay          │
                        │ invisible (~1%     │
                        │ color shift).      │
   Packaging look       │ Preserves luxury   │ Usually placed on the box,
                        │ aesthetic (no      │ hangtag, or warranty card
                        │ barcode clutter on │ as backup.
                        │ the product        │
                        │ face/dial/tag).    │

  Simple analogy:

  • The Watermarked Logo is like an invisible UV ink serial number printed
  right inside the brand's artwork — shoppers don't see it, and the logo
  stays clean.
  • The Signed QR Code is like a tamper-proof wax-sealed barcode on the
  warranty card — visibly obvious, super reliable under bad lighting, and
  impossible to forge without the manufacturer's secret key.