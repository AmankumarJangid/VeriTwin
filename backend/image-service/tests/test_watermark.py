import numpy as np
import cv2
from app.watermark import encode_image, decode_image, compute_crc8
from app.preprocess import multi_variant_decode


def make_test_image(size=600):
    """Create a synthetic test image."""
    img = np.ones((size, size, 3), dtype=np.uint8) * 128
    cv2.putText(img, "VERITWIN", (50, 300), cv2.FONT_HERSHEY_SIMPLEX, 3, (200, 100, 50), 5)
    return img


def make_bw_logo(size=512):
    """Create a pure #000/#FFF binary brand logo."""
    img = np.ones((size, size, 3), dtype=np.uint8) * 255
    cv2.circle(img, (size // 2, size // 2), size // 3, (0, 0, 0), 24)
    cv2.putText(img, "VT", (size // 2 - 90, size // 2 + 30), cv2.FONT_HERSHEY_SIMPLEX, 3, (0, 0, 0), 10)
    return img


def test_crc8():
    code = int("9F3A27C1", 16)
    crc = compute_crc8(code)
    assert 0 <= crc <= 255
    assert compute_crc8(code) == compute_crc8(code)


def test_encode_decode_roundtrip():
    img = make_test_image()
    twin_code = "9F3A27C1"
    encoded = encode_image(img.copy(), twin_code)
    assert encoded.shape == img.shape

    ok, decoded_code, confidence, _ = decode_image(encoded)
    assert ok, "Should decode successfully"
    assert decoded_code == twin_code, f"Expected {twin_code}, got {decoded_code}"
    assert confidence >= 0.75


def test_bw_logo_roundtrip_and_resize_jpeg():
    img = make_bw_logo(512)
    twin_code = "9F3A27C1"
    encoded = encode_image(img.copy(), twin_code)
    assert cv2.PSNR(img, encoded) >= 35.0

    mv_raw = multi_variant_decode(encoded)
    assert mv_raw["decoded"] is True
    assert mv_raw["twin_code"] == twin_code
    assert mv_raw["confidence"] >= 0.75

    resized = cv2.resize(encoded, (1024, 1024))
    _, jpg_buf = cv2.imencode(".jpg", resized, [cv2.IMWRITE_JPEG_QUALITY, 92])
    jpg_img = cv2.imdecode(jpg_buf, cv2.IMREAD_COLOR)
    mv_jpg = multi_variant_decode(jpg_img)
    assert mv_jpg["decoded"] is True
    assert mv_jpg["twin_code"] == twin_code
    assert mv_jpg["confidence"] >= 0.75


def test_screenshot_downscale_crop_border_and_full_ui():
    img = make_bw_logo(512)
    twin_code = "A55DD391"
    encoded = encode_image(img.copy(), twin_code)
    h, w = encoded.shape[:2]

    # 1. Downscaled JPEG screenshot (e.g. 256x256 and 384x384)
    for sz in (256, 384):
        scaled = cv2.resize(encoded, (sz, sz), interpolation=cv2.INTER_AREA)
        _, jpg_buf = cv2.imencode(".jpg", scaled, [cv2.IMWRITE_JPEG_QUALITY, 80])
        mv = multi_variant_decode(cv2.imdecode(jpg_buf, cv2.IMREAD_COLOR))
        assert mv["decoded"] is True and mv["twin_code"] == twin_code

    # 2. Cropped screenshot (missing outer 15px or 45px)
    for crop in (15, 45):
        cropped = encoded[crop:h - crop, crop:w - crop]
        mv = multi_variant_decode(cropped)
        assert mv["decoded"] is True and mv["twin_code"] == twin_code

    # 3. Screenshot with solid UI margin (+80px cream border)
    bordered = cv2.copyMakeBorder(encoded, 80, 80, 80, 80, cv2.BORDER_CONSTANT, value=[245, 241, 236])
    mv_b = multi_variant_decode(bordered)
    assert mv_b["decoded"] is True and mv_b["twin_code"] == twin_code

    # 4. Simulated full phone UI screenshot (1080x2400 with card & badge)
    screen = np.full((2400, 1080, 3), (236, 241, 245), dtype=np.uint8)
    cv2.rectangle(screen, (320, 460), (760, 860), (255, 255, 255), -1)
    cv2.rectangle(screen, (320, 460), (760, 860), (198, 206, 211), 2)
    logo_ui = cv2.resize(encoded, (360, 360), interpolation=cv2.INTER_AREA)
    screen[480:840, 360:720] = logo_ui
    _, jpg_scr = cv2.imencode(".jpg", screen, [cv2.IMWRITE_JPEG_QUALITY, 85])
    mv_scr = multi_variant_decode(cv2.imdecode(jpg_scr, cv2.IMREAD_COLOR))
    assert mv_scr["decoded"] is True and mv_scr["twin_code"] == twin_code

    # 5. Camera 72% square crop resized to 1024x1024 JPEG92
    s = int(min(h, w) * 0.72)
    cy, cx = (h - s) // 2, (w - s) // 2
    cam_sq = cv2.resize(encoded[cy:cy + s, cx:cx + s], (1024, 1024), interpolation=cv2.INTER_AREA)
    _, jpg_cam = cv2.imencode(".jpg", cam_sq, [cv2.IMWRITE_JPEG_QUALITY, 92])
    mv_cam = multi_variant_decode(cv2.imdecode(jpg_cam, cv2.IMREAD_COLOR))
    assert mv_cam["decoded"] is True and mv_cam["twin_code"] == twin_code


def test_widescreen_16_9_screenshot_and_camera():
    # Simulate 16:9 image (1280x720) with rich visual detail
    rng = np.random.RandomState(42)
    img = np.zeros((720, 1280, 3), dtype=np.uint8)
    cv2.rectangle(img, (0, 0), (1280, 720), (220, 210, 200), -1)
    cv2.circle(img, (640, 360), 220, (40, 80, 160), -1)
    cv2.putText(img, "CHRONO", (420, 380), cv2.FONT_HERSHEY_SIMPLEX, 3, (240, 240, 240), 8)
    noise = rng.randint(-12, 13, size=img.shape, dtype=np.int16)
    img = np.clip(img.astype(np.int16) + noise, 0, 255).astype(np.uint8)

    twin_code = "CAFEBABE"
    encoded = encode_image(img, twin_code)
    assert cv2.PSNR(img, encoded) >= 35.0

    # Scaled screenshot (640x360) + border + crop + camera square crop
    scaled = cv2.resize(encoded, (640, 360), interpolation=cv2.INTER_AREA)
    _, jb = cv2.imencode(".jpg", scaled, [cv2.IMWRITE_JPEG_QUALITY, 80])
    mv_sc = multi_variant_decode(cv2.imdecode(jb, cv2.IMREAD_COLOR))
    assert mv_sc["decoded"] is True and mv_sc["twin_code"] == twin_code

    cropped = encoded[30:690, 40:1240]
    mv_cr = multi_variant_decode(cropped)
    assert mv_cr["decoded"] is True and mv_cr["twin_code"] == twin_code

    s = int(720 * 0.72)
    cy, cx = (720 - s) // 2, (1280 - s) // 2
    cam_sq = cv2.resize(encoded[cy:cy + s, cx:cx + s], (1024, 1024), interpolation=cv2.INTER_AREA)
    _, jb_cam = cv2.imencode(".jpg", cam_sq, [cv2.IMWRITE_JPEG_QUALITY, 92])
    mv_cam = multi_variant_decode(cv2.imdecode(jb_cam, cv2.IMREAD_COLOR))
    assert mv_cam["decoded"] is True and mv_cam["twin_code"] == twin_code


def test_psnr():
    img = make_test_image()
    encoded = encode_image(img.copy(), "AABBCCDD")
    psnr = cv2.PSNR(img, encoded)
    assert psnr >= 35.0, f"PSNR too low: {psnr}"


def test_no_watermark_returns_false():
    for img in (make_test_image(), make_bw_logo()):
        mv = multi_variant_decode(img)
        assert mv["decoded"] is False


def test_small_image_does_not_crash():
    tiny = np.ones((120, 120, 3), dtype=np.uint8) * 200
    mv = multi_variant_decode(tiny)
    assert mv["decoded"] is False


def test_different_codes():
    img = make_test_image()
    for code in ["00000001", "FFFFFFFF", "A1B2C3D4"]:
        encoded = encode_image(img.copy(), code)
        ok, decoded, conf, _ = decode_image(encoded)
        assert ok and decoded == code, f"Failed for code {code}"
