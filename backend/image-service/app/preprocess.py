import cv2
import numpy as np
import time
from collections import Counter
from app.watermark import decode_image


def normalize_size(img: np.ndarray, long_side: int = 1024) -> np.ndarray:
    h, w = img.shape[:2]
    if max(h, w) > long_side:
        scale = long_side / max(h, w)
        img = cv2.resize(img, (int(w * scale), int(h * scale)))
    return img


def perspective_correct(img: np.ndarray) -> np.ndarray:
    """Try to find largest quadrilateral and warp to 512x512; else center square crop."""
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blur, 50, 150)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    img_area = img.shape[0] * img.shape[1]
    best = None
    best_area = 0

    for cnt in contours:
        peri = cv2.arcLength(cnt, True)
        approx = cv2.approxPolyDP(cnt, 0.02 * peri, True)
        area = cv2.contourArea(cnt)
        if len(approx) == 4 and area > 0.4 * img_area and area > best_area:
            best = approx
            best_area = area

    if best is not None:
        pts = best.reshape(4, 2).astype(np.float32)
        dst = np.array([[0, 0], [511, 0], [511, 511], [0, 511]], dtype=np.float32)
        M = cv2.getPerspectiveTransform(pts, dst)
        return cv2.warpPerspective(img, M, (512, 512))

    # Fallback: center square crop resized to 512x512
    h, w = img.shape[:2]
    s = min(h, w)
    y, x = (h - s) // 2, (w - s) // 2
    return cv2.resize(img[y:y + s, x:x + s], (512, 512))


def enhance(img: np.ndarray) -> np.ndarray:
    """CLAHE luminance normalization (preserves chrominance watermark coefficients)."""
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    l = clahe.apply(l)
    lab = cv2.merge([l, a, b])
    return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)


def sharpen(img: np.ndarray) -> np.ndarray:
    kernel = np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]])
    return cv2.filter2D(img, -1, kernel)


def _try_candidate(frame: np.ndarray, votes: Counter) -> int:
    """Try raw and lightly sharpened variants on a candidate frame."""
    attempts = 0
    for variant in (frame, sharpen(frame)):
        attempts += 1
        ok, code, _, _ = decode_image(variant)
        if ok and code:
            votes[code] += 1
    return attempts


def multi_variant_decode(image_bgr: np.ndarray) -> dict:
    """
    Run direct & canonical fast-paths first, then multi-variant sweep for camera photos.
    Returns DecodeResponse dict.
    """
    start = time.time()
    votes: Counter = Counter()
    attempts = 0
    valid_attempts = 0
    preprocessing_steps: list[str] = []

    h, w = image_bgr.shape[:2]

    # 1. Fast-path: unmodified input (exact PNG or pre-aligned upload)
    preprocessing_steps.append('raw_direct')
    attempts += _try_candidate(image_bgr, votes)

    # Confirm fast-path hit if >= 2 votes (raw + sharp agree, or double-check)
    if votes and max(votes.values()) >= 2:
        winner = votes.most_common(1)[0][0]
        ms = (time.time() - start) * 1000
        return {
            "decoded": True,
            "twin_code": winner,
            "confidence": 1.0,
            "attempts": attempts,
            "valid_attempts": sum(votes.values()),
            "votes": dict(votes),
            "preprocessing": preprocessing_steps,
            "processing_ms": ms,
        }

    # 2. Canonical square sizes (handles ScannerView 1024px resize of 512px/768px logos)
    preprocessing_steps.append('canonical_sizes')
    for target_dim in (512, 768, 1024):
        if (h, w) == (target_dim, target_dim):
            continue
        resized = cv2.resize(image_bgr, (target_dim, target_dim), interpolation=cv2.INTER_AREA)
        attempts += _try_candidate(resized, votes)
        if votes and max(votes.values()) >= 2:
            winner = votes.most_common(1)[0][0]
            ms = (time.time() - start) * 1000
            return {
                "decoded": True,
                "twin_code": winner,
                "confidence": 0.96,
                "attempts": attempts,
                "valid_attempts": sum(votes.values()),
                "votes": dict(votes),
                "preprocessing": preprocessing_steps,
                "processing_ms": ms,
            }

    # 3. Camera photo fallback: perspective correction + scale/rotation sweep
    preprocessing_steps.extend(['perspective', 'scale_rotation_sweep'])
    base = perspective_correct(normalize_size(image_bgr, 1024))
    bh, bw = base.shape[:2]

    scales = [0.95, 1.0, 1.05]
    rotations = [-2, 0, 2]

    for candidate in (base, enhance(base)):
        for scale in scales:
            scaled = (
                cv2.resize(candidate, (int(bw * scale), int(bh * scale)))
                if scale != 1.0
                else candidate
            )
            for angle in rotations:
                if angle != 0:
                    M = cv2.getRotationMatrix2D(
                        (scaled.shape[1] // 2, scaled.shape[0] // 2),
                        angle,
                        1.0,
                    )
                    rotated = cv2.warpAffine(
                        scaled, M, (scaled.shape[1], scaled.shape[0])
                    )
                else:
                    rotated = scaled

                attempts += _try_candidate(rotated, votes)
                if votes and max(votes.values()) >= 4:
                    break
            if votes and max(votes.values()) >= 4:
                break
        if votes and max(votes.values()) >= 4:
            break

    ms = (time.time() - start) * 1000
    valid_attempts = sum(votes.values())

    if not votes or max(votes.values()) < 2:
        return {
            "decoded": False,
            "twin_code": None,
            "confidence": 0.0,
            "attempts": attempts,
            "valid_attempts": valid_attempts,
            "votes": dict(votes),
            "preprocessing": preprocessing_steps,
            "processing_ms": ms,
        }

    winner, win_votes = votes.most_common(1)[0]
    confidence = min(1.0, 0.78 + 0.04 * (win_votes - 2))

    return {
        "decoded": True,
        "twin_code": winner,
        "confidence": round(confidence, 3),
        "attempts": attempts,
        "valid_attempts": valid_attempts,
        "votes": dict(votes),
        "preprocessing": preprocessing_steps,
        "processing_ms": ms,
    }
