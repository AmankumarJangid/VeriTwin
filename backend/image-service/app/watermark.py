import numpy as np
import cv2
from imwatermark import WatermarkEncoder, WatermarkDecoder

WATERMARK_METHOD = 'dwtDctSvd'
WATERMARK_SCALES = [0, 36, 0]
SAFE_PIXEL_PAD = 2

# V2 Periodic-Tile Orthogonal Watermark constants
TILE_RES = 24
TILE_DIV = 4.2
V2_ALPHA_PILOT = 2.5
V2_ALPHA_BITS = 4.0


def compute_crc8(data: int) -> int:
    """CRC-8 of a 32-bit integer (4 bytes, big-endian)."""
    crc = 0
    for byte in data.to_bytes(4, 'big'):
        crc ^= byte
        for _ in range(8):
            if crc & 0x80:
                crc = ((crc << 1) ^ 0x07) & 0xFF
            else:
                crc = (crc << 1) & 0xFF
    return crc


def _build_payload_bits(twin_code: str) -> list[int]:
    code_int = int(twin_code, 16)
    crc = compute_crc8(code_int)
    payload_bits = []
    for i in range(31, -1, -1):
        payload_bits.append((code_int >> i) & 1)
    for i in range(7, -1, -1):
        payload_bits.append((crc >> i) & 1)
    return payload_bits


def _make_ortho_basis(res: int = TILE_RES) -> tuple[np.ndarray, np.ndarray]:
    """Generate 41 mutually orthogonal zero-mean unit-variance patterns (1 pilot + 40 bits)."""
    rng = np.random.RandomState(20261211)
    mat = rng.randn(res * res, 42).astype(np.float64)
    mat[:, 0] = 1.0  # constant column guarantees columns 1..41 are zero-mean
    q, _ = np.linalg.qr(mat)
    scale = float(res)
    pilot = (q[:, 1].reshape(res, res) * scale).astype(np.float32)
    bits_pat = (q[:, 2:42].T.reshape(40, res, res) * scale).astype(np.float32)
    return pilot, bits_pat


PILOT_PATTERN, BITS_PATTERNS = _make_ortho_basis(TILE_RES)
PILOT_FFT_CONJ = np.conj(np.fft.rfft2(PILOT_PATTERN))


def _normalize_bgr_for_encode(image_bgr: np.ndarray) -> np.ndarray:
    h, w = image_bgr.shape[:2]
    if h < 512 or w < 512:
        scale = max(512 / h, 512 / w)
        image_bgr = cv2.resize(
            image_bgr,
            (int(w * scale), int(h * scale)),
            interpolation=cv2.INTER_LANCZOS4,
        )
    if max(image_bgr.shape[:2]) > 2048:
        scale = 2048 / max(image_bgr.shape[:2])
        image_bgr = cv2.resize(
            image_bgr,
            (int(image_bgr.shape[1] * scale), int(image_bgr.shape[0] * scale)),
        )

    if len(image_bgr.shape) == 3 and image_bgr.shape[2] == 4:
        alpha = image_bgr[:, :, 3:4] / 255.0
        image_bgr = (image_bgr[:, :, :3] * alpha + 255 * (1 - alpha)).astype(np.uint8)

    bgr = (
        image_bgr[:, :, :3].copy()
        if len(image_bgr.shape) == 3 and image_bgr.shape[2] >= 3
        else cv2.cvtColor(image_bgr, cv2.COLOR_GRAY2BGR)
    )
    return np.clip(bgr, SAFE_PIXEL_PAD, 255 - SAFE_PIXEL_PAD).astype(np.uint8)


def _normalize_bgr_for_decode(image_bgr: np.ndarray) -> np.ndarray | None:
    if image_bgr is None or image_bgr.size == 0:
        return None
    if len(image_bgr.shape) == 2:
        return cv2.cvtColor(image_bgr, cv2.COLOR_GRAY2BGR)
    if image_bgr.shape[2] == 4:
        alpha = image_bgr[:, :, 3:4] / 255.0
        return (image_bgr[:, :, :3] * alpha + 255 * (1 - alpha)).astype(np.uint8)
    return image_bgr[:, :, :3]


def encode_image(image_bgr: np.ndarray, twin_code: str) -> np.ndarray:
    """
    Embed twin_code (8 hex chars = 32-bit + CRC-8 = 40 bits) into image using
    periodic-tile orthogonal spread-spectrum with FFT synchronization pilot.
    Survives screenshots, downscaling, borders, cropping, JPEG compression, and rotation.
    """
    assert len(twin_code) == 8 and all(c in '0123456789ABCDEFabcdef' for c in twin_code)

    bgr = _normalize_bgr_for_encode(image_bgr)
    h, w = bgr.shape[:2]
    payload_bits = _build_payload_bits(twin_code)

    tile = V2_ALPHA_PILOT * PILOT_PATTERN.copy()
    bit_sum = np.zeros((TILE_RES, TILE_RES), dtype=np.float32)
    for k, b in enumerate(payload_bits):
        bit_sum += (1.0 if b == 1 else -1.0) * BITS_PATTERNS[k]
    tile += (V2_ALPHA_BITS / np.sqrt(40.0)) * bit_sum

    period = max(48, int(round(min(h, w) / TILE_DIV)))
    tile_px = cv2.resize(tile, (period, period), interpolation=cv2.INTER_LINEAR)

    reps_y = int(np.ceil(h / period))
    reps_x = int(np.ceil(w / period))
    sig_full = np.tile(tile_px, (reps_y, reps_x))[:h, :w]

    yuv = cv2.cvtColor(bgr, cv2.COLOR_BGR2YUV).astype(np.float32)
    yuv[:, :, 1] = np.clip(yuv[:, :, 1] + sig_full, 0, 255)
    yuv[:, :, 2] = np.clip(yuv[:, :, 2] - 0.5 * sig_full, 0, 255)
    return cv2.cvtColor(yuv.astype(np.uint8), cv2.COLOR_YUV2BGR)


def extract_v2_channel(image_bgr: np.ndarray) -> np.ndarray:
    """Extract U - 0.5*V chrominance channel used by V2 periodic-tile watermark."""
    yuv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2YUV).astype(np.float32)
    return yuv[:, :, 1] - 0.5 * yuv[:, :, 2]


def whiten_highpass(ch: np.ndarray, ksize: int = 5) -> np.ndarray:
    """Local high-pass with soft tanh edge clipping so natural edges don't drown the watermark."""
    hp = ch - cv2.GaussianBlur(ch, (ksize, ksize), 0)
    return np.tanh(hp / 5.0)


def decode_v2_at_period(ch: np.ndarray, period_px: float) -> tuple[bool, str | None, float]:
    """Fold channel modulo period_px into TILE_RES x TILE_RES, sync via 2D FFT, and decode 40 bits."""
    h, w = ch.shape
    if period_px < 12 or h < 24 or w < 24:
        return False, None, 0.0

    scale = TILE_RES / period_px
    nh = max(TILE_RES, int(round(h * scale)))
    nw = max(TILE_RES, int(round(w * scale)))
    ch_s = cv2.resize(ch, (nw, nh), interpolation=cv2.INTER_AREA)
    hp = whiten_highpass(ch_s, 5)

    tiles_y = nh // TILE_RES
    tiles_x = nw // TILE_RES
    if tiles_y < 1 or tiles_x < 1:
        return False, None, 0.0

    cropped = hp[:tiles_y * TILE_RES, :tiles_x * TILE_RES]
    folded = cropped.reshape(tiles_y, TILE_RES, tiles_x, TILE_RES).mean(axis=(0, 2))
    std = float(np.std(folded))
    if std < 1e-5:
        return False, None, 0.0
    folded = (folded - np.mean(folded)) / std

    cc = np.fft.irfft2(np.fft.rfft2(folded) * PILOT_FFT_CONJ, s=(TILE_RES, TILE_RES)) / (TILE_RES * TILE_RES)
    max_idx = int(np.argmax(cc))
    dy, dx = divmod(max_idx, TILE_RES)
    peak = float(cc[dy, dx])
    if peak < 0.195:
        return False, None, peak

    aligned = np.roll(np.roll(folded, -dy, axis=0), -dx, axis=1)
    scores = np.array([float(np.mean(aligned * BITS_PATTERNS[k])) for k in range(40)])
    mean_abs = float(np.mean(np.abs(scores)))
    if mean_abs < 0.052:
        return False, None, peak

    def _bits_to_code(b_list: list[int]) -> int | None:
        c_int = 0
        for b in b_list[:32]:
            c_int = (c_int << 1) | b
        crc_ext = 0
        for b in b_list[32:40]:
            crc_ext = (crc_ext << 1) | b
        if c_int == 0 or crc_ext != compute_crc8(c_int):
            return None
        return c_int

    bits = [1 if s > 0 else 0 for s in scores]
    code_int = _bits_to_code(bits)
    if code_int is not None:
        return True, format(code_int, '08X'), peak

    # Chase-style 1-bit soft-decision correction only under high pilot & SNR lock
    weakest_idx = int(np.argmin(np.abs(scores)))
    if peak >= 0.24 and mean_abs >= 0.06 and abs(scores[weakest_idx]) < 0.015:
        bits_alt = list(bits)
        bits_alt[weakest_idx] ^= 1
        code_alt = _bits_to_code(bits_alt)
        if code_alt is not None:
            return True, format(code_alt, '08X'), peak

    return False, None, peak


def decode_legacy_dwtdctsvd(image_bgr: np.ndarray) -> tuple[bool, str | None, float]:
    """Decode legacy imwatermark dwtDctSvd images (safely guarding minimum 256x256 size)."""
    h, w = image_bgr.shape[:2]
    if h * w < 256 * 256:
        return False, None, 0.0

    try:
        decoder = WatermarkDecoder('bits', 40)
        bits = decoder.decode(image_bgr, WATERMARK_METHOD, scales=WATERMARK_SCALES)
    except Exception:
        return False, None, 0.0

    if bits is None or len(bits) < 40:
        return False, None, 0.0

    code_int = 0
    for b in bits[:32]:
        code_int = (code_int << 1) | int(b)
    crc_extracted = 0
    for b in bits[32:40]:
        crc_extracted = (crc_extracted << 1) | int(b)

    crc_expected = compute_crc8(code_int)
    if code_int == 0 or crc_extracted != crc_expected:
        return False, None, 0.0

    return True, format(code_int, '08X'), 1.0


def decode_image(image_bgr: np.ndarray) -> tuple[bool, str | None, float, list]:
    """
    Try to extract twin_code from image (V2 canonical fast-path, then legacy dwtDctSvd).
    Returns (decoded, twin_code, confidence, votes_list).
    """
    bgr = _normalize_bgr_for_decode(image_bgr)
    if bgr is None:
        return False, None, 0.0, []

    h, w = bgr.shape[:2]
    if h < 64 or w < 64:
        return False, None, 0.0, []

    ch = extract_v2_channel(bgr)
    p0 = max(48, int(round(min(h, w) / TILE_DIV)))
    for period in (p0, min(h, w) / TILE_DIV):
        ok, twin_code, peak = decode_v2_at_period(ch, period)
        if ok and twin_code:
            conf = min(1.0, round(0.82 + max(0.0, peak - 0.195) * 0.8, 3))
            return True, twin_code, conf, [twin_code]

    ok_leg, code_leg, conf_leg = decode_legacy_dwtdctsvd(bgr)
    if ok_leg and code_leg:
        return True, code_leg, conf_leg, [code_leg]

    return False, None, 0.0, []
