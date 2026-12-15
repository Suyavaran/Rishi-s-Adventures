#!/usr/bin/env python3
"""
Rishi's Adventure - sprite extraction tool.

Reads the ORIGINAL artwork  assets/characters/rishi_sprites.png  (never modified)
and produces a production sprite atlas:

    public/assets/characters/rishi_atlas.png    uniform cells, shared pivot
    public/assets/characters/rishi_atlas.json   frame metadata
    public/assets/characters/rishi_title.png    large idle pose for the title screen

Why this is not a simple grid slice
-----------------------------------
The source sheet is 1536x1024 with 12 poses laid out roughly 4x3, but:
  * poses are positioned unevenly inside their notional cells,
  * the "pixel-art" grid is not uniform (block period jitters between ~5 and ~6.2px),
  * the background is a dark glow stored as RGB under (near) zero alpha.

So the tool:
  1. thresholds alpha to get a clean silhouette (the glow lives at alpha < 16),
  2. labels 8-connected components and assigns each one to the nearest pose
     by centroid (so detached parts such as spin rings, dust, the cape and
     stray hair pixels stay with their pose and are never cut off),
  3. applies ONE global scale to every pose (consistent proportions),
  4. downsamples with a pixel-art aware "dominant colour" filter instead of
     blurring, then restores a crisp dark outline,
  5. aligns every frame to a common pivot (feet baseline, head centre).

Requires: Python 3, Pillow, numpy.   Usage:  python3 tools/extract_sprites.py
"""
import json
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "characters", "rishi_sprites.png")
OUT_DIR = os.path.join(ROOT, "public", "assets", "characters")

# In-game height (logical pixels) of the idle pose, hair to sole.
TARGET_IDLE_HEIGHT = 40
TITLE_IDLE_HEIGHT = 96
ALPHA_THRESHOLD = 128
MIN_COMPONENT_AREA = 24
COLS, ROWS = 4, 3

FRAME_NAMES = [
    "idle", "run1", "run2", "run3",
    "jump", "rise", "fall", "spin",
    "skid", "land", "victory", "glide",
]

# Optional per-frame pivot nudges (output pixels) after automatic alignment.
PIVOT_OVERRIDES = {
    # The glide pose is horizontal; centre the body rather than the head.
    "glide": {"dx": -6, "dy": 0},
}


def log(*a):
    print(*a, file=sys.stderr)


def label_components(mask):
    """8-connected component labelling (pure python BFS, no scipy needed)."""
    h, w = mask.shape
    labels = np.zeros((h, w), dtype=np.int32)
    comps = []
    ys, xs = np.nonzero(mask)
    cur = 0
    for y0, x0 in zip(ys.tolist(), xs.tolist()):
        if labels[y0, x0]:
            continue
        cur += 1
        labels[y0, x0] = cur
        q = deque([(y0, x0)])
        pts_y, pts_x = [], []
        while q:
            y, x = q.popleft()
            pts_y.append(y)
            pts_x.append(x)
            for dy in (-1, 0, 1):
                ny = y + dy
                if ny < 0 or ny >= h:
                    continue
                for dx in (-1, 0, 1):
                    nx = x + dx
                    if 0 <= nx < w and mask[ny, nx] and not labels[ny, nx]:
                        labels[ny, nx] = cur
                        q.append((ny, nx))
        py = np.array(pts_y)
        px = np.array(pts_x)
        comps.append({
            "id": cur, "area": len(py),
            "cx": float(px.mean()), "cy": float(py.mean()),
            "x0": int(px.min()), "x1": int(px.max()),
            "y0": int(py.min()), "y1": int(py.max()),
        })
    return labels, comps


def dominant_downsample(rgba, mask, scale):
    """Pixel-art aware downsample.

    Each output pixel covers a block of source pixels.  Instead of averaging
    (which produces muddy blended colours), pick the most common colour
    cluster in the block.  Coverage decides transparency; dark outline pixels
    get a small priority boost so outlines stay continuous.
    """
    h, w = mask.shape
    oh = max(1, int(round(h * scale)))
    ow = max(1, int(round(w * scale)))
    out = np.zeros((oh, ow, 4), dtype=np.uint8)
    rgb = rgba[..., :3].astype(np.int32)
    q = (rgb // 24)  # coarse colour key for clustering
    keys = q[..., 0] * 10000 + q[..., 1] * 100 + q[..., 2]
    lum = rgb.mean(-1)
    for oy in range(oh):
        sy0 = int(oy / scale)
        sy1 = max(sy0 + 1, int((oy + 1) / scale))
        for ox in range(ow):
            sx0 = int(ox / scale)
            sx1 = max(sx0 + 1, int((ox + 1) / scale))
            m = mask[sy0:sy1, sx0:sx1]
            cov = m.mean() if m.size else 0
            if cov < 0.42:
                continue
            k = keys[sy0:sy1, sx0:sx1][m]
            l = lum[sy0:sy1, sx0:sx1][m]
            c = rgb[sy0:sy1, sx0:sx1][m]
            uniq, inv, counts = np.unique(k, return_inverse=True, return_counts=True)
            weights = counts.astype(float)
            # outline priority
            for i in range(len(uniq)):
                if l[inv == i].mean() < 45:
                    weights[i] *= 1.35
            best = int(np.argmax(weights))
            sel = c[inv == best]
            out[oy, ox, :3] = np.median(sel, axis=0).astype(np.uint8)
            out[oy, ox, 3] = 255
    return out


def clean_sprite(img):
    """Remove isolated single pixels and make sure the silhouette edge is dark."""
    a = img[..., 3] > 0
    h, w = a.shape
    res = img.copy()
    for y in range(h):
        for x in range(w):
            if not a[y, x]:
                continue
            n = 0
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dy == 0 and dx == 0:
                        continue
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h and 0 <= xx < w and a[yy, xx]:
                        n += 1
            if n <= 1:
                res[y, x] = 0
    return res


def main():
    if not os.path.exists(SRC):
        log("ERROR: source sprite sheet not found:", SRC)
        sys.exit(1)
    src = np.array(Image.open(SRC).convert("RGBA"))
    H, W = src.shape[:2]
    log(f"source {W}x{H}")
    mask = src[..., 3] >= ALPHA_THRESHOLD
    labels, comps = label_components(mask)
    comps = [c for c in comps if c["area"] >= MIN_COMPONENT_AREA]
    log(f"{len(comps)} components >= {MIN_COMPONENT_AREA}px")

    # Seeds: the largest component in each notional grid cell is the body.
    cw, ch = W / COLS, H / ROWS
    seeds = {}
    for c in comps:
        col = min(COLS - 1, int(c["cx"] // cw))
        row = min(ROWS - 1, int(c["cy"] // ch))
        k = row * COLS + col
        if k not in seeds or c["area"] > seeds[k]["area"]:
            seeds[k] = c
    if len(seeds) != COLS * ROWS:
        log("ERROR: expected 12 poses, found", len(seeds), "- refusing to guess.")
        sys.exit(2)

    # Assign every component to the nearest body (by bbox distance).
    groups = {k: [] for k in seeds}
    for c in comps:
        best, bestd = None, 1e18
        for k, s in seeds.items():
            dx = max(s["x0"] - c["cx"], 0, c["cx"] - s["x1"])
            dy = max(s["y0"] - c["cy"], 0, c["cy"] - s["y1"])
            d = dx * dx + dy * dy
            if d < bestd:
                best, bestd = k, d
        groups[best].append(c)

    frames = {}
    for k in range(COLS * ROWS):
        name = FRAME_NAMES[k]
        ids = [c["id"] for c in groups[k]]
        fm = np.isin(labels, ids)
        ys, xs = np.nonzero(fm)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        # head centre: centroid of the top 28% of the silhouette
        top = y0 + int((y1 - y0) * 0.28)
        hx = xs[ys < top].mean()
        frames[name] = {"x0": int(x0), "x1": int(x1), "y0": int(y0), "y1": int(y1),
                        "mask": fm, "headx": float(hx), "parts": len(ids)}
        touches = x0 <= 0 or y0 <= 0 or x1 >= W or y1 >= H
        log(f"  {name:8s} bbox=({x0},{y0})-({x1},{y1}) size={x1-x0}x{y1-y0} parts={len(ids)}"
            + ("  WARNING: touches image edge" if touches else ""))

    idle_h = frames["idle"]["y1"] - frames["idle"]["y0"]

    def build(target_h):
        scale = target_h / idle_h
        outs = {}
        for name, f in frames.items():
            pad = 8
            x0 = max(0, f["x0"] - pad); y0 = max(0, f["y0"] - pad)
            x1 = min(W, f["x1"] + pad); y1 = min(H, f["y1"] + pad)
            crop = src[y0:y1, x0:x1].copy()
            m = f["mask"][y0:y1, x0:x1]
            img = clean_sprite(dominant_downsample(crop, m, scale))
            a = img[..., 3] > 0
            ys, xs = np.nonzero(a)
            # pivot in output coords: head centre x, feet baseline y (bottom of silhouette)
            px = (f["headx"] - x0) * scale
            py = ys.max() + 1
            ov = PIVOT_OVERRIDES.get(name, {})
            px += ov.get("dx", 0) * (target_h / TARGET_IDLE_HEIGHT)
            py += ov.get("dy", 0)
            outs[name] = {"img": img, "px": px, "py": py}
        return scale, outs

    scale, outs = build(TARGET_IDLE_HEIGHT)
    # Uniform cell size with common pivot
    left = max(int(np.ceil(o["px"])) for o in outs.values())
    right = max(o["img"].shape[1] - int(np.floor(o["px"])) for o in outs.values())
    up = max(int(np.ceil(o["py"])) for o in outs.values())
    down = max(o["img"].shape[0] - int(o["py"]) for o in outs.values())
    fw, fh = left + right, up + max(down, 0)
    fw += fw % 2
    cols = 4
    rows = int(np.ceil(len(FRAME_NAMES) / cols))
    atlas = np.zeros((rows * fh, cols * fw, 4), dtype=np.uint8)
    meta = {
        "image": "rishi_atlas.png",
        "source": "assets/characters/rishi_sprites.png",
        "generator": "tools/extract_sprites.py",
        "scale": round(scale, 5),
        "frameWidth": fw, "frameHeight": fh,
        "pivotX": left, "pivotY": up,
        "facing": "right",
        "frames": {},
    }
    for i, name in enumerate(FRAME_NAMES):
        o = outs[name]
        cx, cy = (i % cols) * fw, (i // cols) * fh
        ox = cx + left - int(round(o["px"]))
        oy = cy + up - int(o["py"])
        img = o["img"]
        h, w = img.shape[:2]
        # clip into cell
        sx0 = max(0, cx - ox); sy0 = max(0, cy - oy)
        sx1 = min(w, cx + fw - ox); sy1 = min(h, cy + fh - oy)
        region = img[sy0:sy1, sx0:sx1]
        dst = atlas[oy + sy0:oy + sy1, ox + sx0:ox + sx1]
        sel = region[..., 3] > 0
        dst[sel] = region[sel]
        ys, xs = np.nonzero(atlas[cy:cy + fh, cx:cx + fw, 3])
        meta["frames"][name] = {
            "x": cx, "y": cy, "w": fw, "h": fh,
            "opaque": [int(xs.min()), int(ys.min()), int(xs.max() + 1), int(ys.max() + 1)],
        }
    os.makedirs(OUT_DIR, exist_ok=True)
    Image.fromarray(atlas).save(os.path.join(OUT_DIR, "rishi_atlas.png"), optimize=True)
    with open(os.path.join(OUT_DIR, "rishi_atlas.json"), "w") as fp:
        json.dump(meta, fp, indent=2)
    log(f"atlas {atlas.shape[1]}x{atlas.shape[0]} cell {fw}x{fh} pivot ({left},{up}) scale {scale:.4f}")

    # Title-screen portrait (idle + victory at large size)
    _, big = build(TITLE_IDLE_HEIGHT)
    for name in ("idle", "victory"):
        img = big[name]["img"]
        ys, xs = np.nonzero(img[..., 3])
        img = img[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        Image.fromarray(img).save(os.path.join(OUT_DIR, f"rishi_title_{name}.png"), optimize=True)
    log("done")


if __name__ == "__main__":
    main()
