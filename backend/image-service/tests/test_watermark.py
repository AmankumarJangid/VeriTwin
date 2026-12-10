import pytest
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
    assert confidence >= 0.9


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


def test_psnr():
    img = make_test_image()
    encoded = encode_image(img.copy(), "AABBCCDD")
    psnr = cv2.PSNR(img, encoded)
    assert psnr >= 35.0, f"PSNR too low: {psnr}"


def test_no_watermark_returns_false():
    for img in (make_test_image(), make_bw_logo()):
        mv = multi_variant_decode(img)
        assert mv["decoded"] is False


def test_different_codes():
    img = make_test_image()
    for code in ["00000001", "FFFFFFFF", "A1B2C3D4"]:
        encoded = encode_image(img.copy(), code)
        ok, decoded, conf, _ = decode_image(encoded)
        assert ok and decoded == code, f"Failed for code {code}"
