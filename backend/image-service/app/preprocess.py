import cv2
import numpy as np
import time
from collections import Counter
from app.watermark import (
    TILE_DIV,
    decode_legacy_dwtdctsvd,
    decode_v2_at_period,
    extract_v2_channel,
    whiten_highpass,
)


def normalize_size(img: np.ndarray, long_side: int = 1024) -> np.ndarray:
    h, w = img.shape[:2]
    if max(h, w) > long_side:
        scale = long_side / max(h, w)
        img = cv2.resize(img, (int(w * scale), int(h * scale)))
    return img


def _order_quad_points(pts: np.ndarray) -> np.ndarray:
    """Order 4 corner points consistently as [top-left, top-right, bottom-right, bottom-left]."""
    rect = np.zeros((4, 2), dtype=np.float32)
    s = pts.sum(axis=1)
    rect[0] = pts[np.argmin(s)]
    rect[2] = pts[np.argmax(s)]
    diff = np.diff(pts, axis=1)
    rect[1] = pts[np.argmin(diff)]
    rect[3] = pts[np.argmax(diff)]
    return rect


def perspective_correct(img: np.ndarray) -> np.ndarray:
    """Try to find largest quadrilateral and warp preserving aspect; else center square crop."""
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
        pts = _order_quad_points(best.reshape(4, 2).astype(np.float32))
        w_top = np.linalg.norm(pts[1] - pts[0])
        w_bot = np.linalg.norm(pts[2] - pts[3])
        h_left = np.linalg.norm(pts[3] - pts[0])
        h_right = np.linalg.norm(pts[2] - pts[1])
        out_w = max(512, int(round(max(w_top, w_bot))))
        out_h = max(512, int(round(max(h_left, h_right))))
        # Normalize short side to 512 if rectangular, or 512x512 if near-square
        if abs(out_w - out_h) < 0.1 * max(out_w, out_h):
            out_w, out_h = 512, 512
        else:
            scale = 512.0 / min(out_w, out_h)
            out_w = int(round(out_w * scale))
            out_h = int(round(out_h * scale))
        dst = np.array(
            [[0, 0], [out_w - 1, 0], [out_w - 1, out_h - 1], [0, out_h - 1]],
            dtype=np.float32,
        )
        mat = cv2.getPerspectiveTransform(pts, dst)
        return cv2.warpPerspective(img, mat, (out_w, out_h))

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


def trim_uniform_border(img_bgr: np.ndarray, tol: float = 8.0) -> np.ndarray | None:
    """Trim uniform outer borders (e.g. UI padding, viewer background, Snipping margins)."""
    h, w = img_bgr.shape[:2]
    if h < 64 or w < 64:
        return None
    samples = [img_bgr[0, 0], img_bgr[-1, -1]]
    if h > 16 and w > 16:
        samples.append(img_bgr[6, 6])
    for bg in samples:
        diff = np.max(np.abs(img_bgr.astype(np.float32) - bg.astype(np.float32)), axis=2)
        ys, xs = np.where(diff > tol)
        if len(ys) < 100:
            continue
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        if (y1 - y0) >= 64 and (x1 - x0) >= 64 and (y0 > 2 or x0 > 2 or y1 < h - 2 or x1 < w - 2):
            return img_bgr[y0:y1, x0:x1]
    return None


def _find_period_autocorr(ch: np.ndarray, max_dim: int = 512) -> tuple[list[float], np.ndarray, float]:
    """Find candidate tile periods via overlap-normalized 2D linear autocorrelation."""
    h, w = ch.shape
    s = 1.0
    if max(h, w) > max_dim:
        s = max_dim / max(h, w)
        ch_w = cv2.resize(ch, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    else:
        ch_w = ch

    hp = whiten_highpass(ch_w, 5)
    if hp.shape[0] > 8 and hp.shape[1] > 8:
        hp[:3, :] = 0
        hp[-3:, :] = 0
        hp[:, :3] = 0
        hp[:, -3:] = 0
    hp = hp - np.mean(hp)

    hh, ww = hp.shape
    fh = 1 << int(np.ceil(np.log2(2 * hh)))
    fw = 1 << int(np.ceil(np.log2(2 * ww)))
    freq = np.fft.rfft2(hp, s=(fh, fw))
    ac = np.fft.irfft2(freq * np.conj(freq), s=(fh, fw))
    var0 = ac[0, 0] / float(hh * ww) + 1e-8

    min_p = max(16, int(min(hh, ww) * 0.13))
    max_p = max(min_p + 1, int(min(hh, ww) * 0.48))
    cands: list[tuple[float, float]] = []
    for p in range(min_p, max_p):
        ov1 = float((hh - p) * ww)
        ov2 = float(hh * (ww - p))
        ov3 = float((hh - p) * (ww - p))
        v1 = max(ac[p, 0], ac[p, 1], ac[p, fw - 1]) / (ov1 * var0)
        v2 = max(ac[0, p], ac[1, p], ac[fh - 1, p]) / (ov2 * var0)
        v3 = max(ac[p, p], ac[p - 1, p], ac[p, p - 1]) / (ov3 * var0)
        cands.append((float(v1 + v2 + v3), p / s))

    cands.sort(reverse=True)
    picked: list[float] = []
    for _, p in cands:
        if all(abs(p - ep) > max(2.0, 0.03 * p) for ep in picked):
            picked.append(p)
        if len(picked) >= 6:
            break
    return picked, ch_w, s


def _extract_ui_regions(img_bgr: np.ndarray) -> list[np.ndarray]:
    """Extract candidate rectangular UI cards / image containers from a full-screen screenshot."""
    h, w = img_bgr.shape[:2]
    regions: list[np.ndarray] = []
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(cv2.GaussianBlur(gray, (3, 3), 0), 25, 100)
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    img_area = h * w
    seen: list[tuple[int, int, int, int]] = []

    for cnt in sorted(contours, key=cv2.contourArea, reverse=True)[:50]:
        x, y, cw, ch_r = cv2.boundingRect(cnt)
        area = cw * ch_r
        if area < 0.02 * img_area or area > 0.96 * img_area:
            continue
        if cw < 100 or ch_r < 100:
            continue
        box = (x, y, cw, ch_r)
        if any(
            abs(x - sx) < 15 and abs(y - sy) < 15 and abs(cw - sw) < 15 and abs(ch_r - sh) < 15
            for sx, sy, sw, sh in seen
        ):
            continue
        seen.append(box)
        sub = img_bgr[y:y + ch_r, x:x + cw]
        regions.append(sub)
        if cw > 80 and ch_r > 80:
            sub_inset = trim_uniform_border(sub[4:-4, 4:-4])
            if sub_inset is not None:
                regions.append(sub_inset)
        if len(regions) >= 12:
            break

    return regions


def _try_v2_on_image(img_bgr: np.ndarray, attempts_ref: list[int]) -> tuple[bool, str | None, float]:
    ch = extract_v2_channel(img_bgr)
    h, w = ch.shape
    if h < 48 or w < 48:
        return False, None, 0.0

    p0 = max(24, int(round(min(h, w) / TILE_DIV)))
    for p in (p0, min(h, w) / TILE_DIV, min(h, w) / (TILE_DIV * 0.72)):
        attempts_ref[0] += 1
        ok, code, peak = decode_v2_at_period(ch, p)
        if ok and code:
            return True, code, peak

    cands, ch_w, s = _find_period_autocorr(ch)
    for p in cands:
        p_w = p * s
        for dp in (0.0, -0.5, 0.5, -1.0, 1.0):
            cand_pw = p_w + dp
            if cand_pw < 16:
                continue
            attempts_ref[0] += 1
            ok, code, peak = decode_v2_at_period(ch_w, cand_pw)
            if ok and code:
                return True, code, peak

    return False, None, 0.0


def _decode_v2_pipeline(image_bgr: np.ndarray) -> tuple[bool, str | None, float, int, list[str]]:
    attempts_ref = [0]
    steps = ['v2_periodic_sync']

    # 1. Border-trimmed fast path (screenshots with solid/UI margins)
    trimmed = trim_uniform_border(image_bgr)
    if trimmed is not None:
        steps.append('border_trim')
        ok, code, peak = _try_v2_on_image(trimmed, attempts_ref)
        if ok and code:
            return True, code, peak, attempts_ref[0], steps

    # 2. Direct / cropped / scaled input
    ok, code, peak = _try_v2_on_image(image_bgr, attempts_ref)
    if ok and code:
        return True, code, peak, attempts_ref[0], steps

    # 3. Full-screen UI screenshot region extraction
    steps.append('ui_regions')
    for reg in _extract_ui_regions(image_bgr):
        ok, code, peak = _try_v2_on_image(reg, attempts_ref)
        if ok and code:
            return True, code, peak, attempts_ref[0], steps

    # 4. Mild rotation sweep for handheld camera captures
    steps.append('rotation_sweep')
    h, w = image_bgr.shape[:2]
    work = normalize_size(image_bgr, 640)
    wh, ww = work.shape[:2]
    for angle in (-2.5, 2.5):
        mat = cv2.getRotationMatrix2D((ww // 2, wh // 2), angle, 1.0)
        rot = cv2.warpAffine(work, mat, (ww, wh))
        ok, code, peak = _try_v2_on_image(rot, attempts_ref)
        if ok and code:
            return True, code, peak, attempts_ref[0], steps

    return False, None, 0.0, attempts_ref[0], steps


def _try_legacy_candidate(frame: np.ndarray, votes: Counter) -> int:
    attempts = 0
    for variant in (frame, sharpen(frame)):
        attempts += 1
        ok, code, _ = decode_legacy_dwtdctsvd(variant)
        if ok and code:
            votes[code] += 1
    return attempts


def _decode_legacy_pipeline(
    image_bgr: np.ndarray,
) -> tuple[bool, str | None, float, int, dict[str, int], list[str]]:
    votes: Counter = Counter()
    attempts = 0
    steps = ['legacy_dwtdctsvd']

    candidates = [image_bgr]
    trimmed = trim_uniform_border(image_bgr)
    if trimmed is not None:
        candidates.insert(0, trimmed)

    for cand in candidates:
        ch, cw = cand.shape[:2]
        attempts += _try_legacy_candidate(cand, votes)
        if votes and max(votes.values()) >= 2:
            winner = votes.most_common(1)[0][0]
            return True, winner, 1.0, attempts, dict(votes), steps

        # Canonical square & 16:9 widescreen dimensions
        target_dims: list[tuple[int, int]] = [(512, 512), (768, 768), (1024, 1024)]
        if cw > ch * 1.3:
            target_dims.extend([(1920, 1080), (1280, 720)])
        elif ch > cw * 1.3:
            target_dims.extend([(1080, 1920), (720, 1280)])

        for tw, th in target_dims:
            if (ch, cw) == (th, tw):
                continue
            resized = cv2.resize(cand, (tw, th), interpolation=cv2.INTER_AREA)
            attempts += _try_legacy_candidate(resized, votes)
            if votes and max(votes.values()) >= 2:
                winner = votes.most_common(1)[0][0]
                return True, winner, 0.96, attempts, dict(votes), steps

    # Camera photo fallback: perspective correction + focused scale/rotation sweep
    steps.extend(['perspective', 'scale_rotation_sweep'])
    base = perspective_correct(normalize_size(image_bgr, 1024))
    bh, bw = base.shape[:2]

    sweep_variants = [(1.0, 0), (0.95, 0), (1.05, 0), (1.0, -2), (1.0, 2)]
    for candidate in (base, enhance(base)):
        for scale, angle in sweep_variants:
            frame = (
                cv2.resize(candidate, (int(bw * scale), int(bh * scale)))
                if scale != 1.0
                else candidate
            )
            if angle != 0:
                mat = cv2.getRotationMatrix2D(
                    (frame.shape[1] // 2, frame.shape[0] // 2),
                    angle,
                    1.0,
                )
                frame = cv2.warpAffine(frame, mat, (frame.shape[1], frame.shape[0]))

            attempts += _try_legacy_candidate(frame, votes)
            if votes and max(votes.values()) >= 3:
                break
        if votes and max(votes.values()) >= 3:
            break

    if not votes or max(votes.values()) < 2:
        return False, None, 0.0, attempts, dict(votes), steps

    winner, win_votes = votes.most_common(1)[0]
    confidence = min(1.0, 0.78 + 0.04 * (win_votes - 2))
    return True, winner, round(confidence, 3), attempts, dict(votes), steps


def multi_variant_decode(image_bgr: np.ndarray) -> dict:
    """
    Run V2 screenshot-resilient decoder first, then legacy dwtDctSvd fallback.
    Returns DecodeResponse dict.
    """
    start = time.time()

    if len(image_bgr.shape) == 2:
        image_bgr = cv2.cvtColor(image_bgr, cv2.COLOR_GRAY2BGR)
    elif image_bgr.shape[2] == 4:
        alpha = image_bgr[:, :, 3:4] / 255.0
        image_bgr = (image_bgr[:, :, :3] * alpha + 255 * (1 - alpha)).astype(np.uint8)

    ok_v2, code_v2, peak_v2, attempts_v2, steps_v2 = _decode_v2_pipeline(image_bgr)
    if ok_v2 and code_v2:
        ms = (time.time() - start) * 1000
        confidence = min(1.0, round(0.82 + max(0.0, peak_v2 - 0.195) * 0.8, 3))
        return {
            "decoded": True,
            "twin_code": code_v2,
            "confidence": confidence,
            "attempts": attempts_v2,
            "valid_attempts": 1,
            "votes": {code_v2: 1},
            "preprocessing": steps_v2,
            "processing_ms": ms,
        }

    ok_leg, code_leg, conf_leg, attempts_leg, votes_leg, steps_leg = _decode_legacy_pipeline(image_bgr)
    ms = (time.time() - start) * 1000
    all_steps = steps_v2 + steps_leg

    if ok_leg and code_leg:
        return {
            "decoded": True,
            "twin_code": code_leg,
            "confidence": conf_leg,
            "attempts": attempts_v2 + attempts_leg,
            "valid_attempts": sum(votes_leg.values()),
            "votes": votes_leg,
            "preprocessing": all_steps,
            "processing_ms": ms,
        }

    return {
        "decoded": False,
        "twin_code": None,
        "confidence": 0.0,
        "attempts": attempts_v2 + attempts_leg,
        "valid_attempts": sum(votes_leg.values()),
        "votes": votes_leg,
        "preprocessing": all_steps,
        "processing_ms": ms,
    }
