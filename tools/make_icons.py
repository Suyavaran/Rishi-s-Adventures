#!/usr/bin/env python3
"""Builds the PWA / Home Screen icons from the extracted Rishi title sprite.
Run tools/extract_sprites.py first.  Usage: python3 tools/make_icons.py"""
import os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITE = os.path.join(ROOT, "public", "assets", "characters", "rishi_title_idle.png")
OUT = os.path.join(ROOT, "public", "assets", "icons")


def background(n=64):
    """Low-res pixel-art meadow scene (n x n), upscaled later with nearest-neighbour."""
    img = np.zeros((n, n, 4), dtype=np.uint8)
    for y in range(n):
        t = y / n
        img[y, :, :3] = (int(90 + 80 * t), int(170 + 50 * t), 255)
        img[y, :, 3] = 255
    # sun
    for y in range(n):
        for x in range(n):
            if (x - n * 0.8) ** 2 + (y - n * 0.18) ** 2 < (n * 0.09) ** 2:
                img[y, x, :3] = (255, 226, 92)
    # back hill
    for x in range(n):
        h = int(n * 0.62 + 5 * np.sin(x / n * 6.28 * 1.2))
        img[h:, x, :3] = (72, 168, 88)
    # front grass
    for x in range(n):
        h = int(n * 0.80 + 2 * np.sin(x / n * 6.28 * 2 + 1))
        img[h:, x, :3] = (64, 200, 72)
        img[h, x, :3] = (150, 240, 110)
        img[h + 3:, x, :3] = (150, 96, 50)
    return Image.fromarray(img)


def make(size, maskable=False):
    base = 64
    bg = background(base).resize((size, size), Image.NEAREST)
    spr = Image.open(SPRITE).convert("RGBA")
    # Show Rishi head-and-shoulders big and crisp (integer scale).
    crop_h = int(spr.height * 0.62)
    spr = spr.crop((0, 0, spr.width, crop_h))
    target = size * (0.62 if maskable else 0.78)
    scale = max(1, int(target / spr.height))
    spr = spr.resize((spr.width * scale, spr.height * scale), Image.NEAREST)
    x = (size - spr.width) // 2
    y = size - spr.height - (int(size * 0.1) if maskable else 0)
    bg.alpha_composite(spr, (x, max(0, y)))
    return bg.convert("RGB")


def main():
    os.makedirs(OUT, exist_ok=True)
    make(180).save(os.path.join(OUT, "apple-touch-icon.png"), optimize=True)
    make(192).save(os.path.join(OUT, "icon-192.png"), optimize=True)
    make(512).save(os.path.join(OUT, "icon-512.png"), optimize=True)
    make(512, maskable=True).save(os.path.join(OUT, "icon-maskable-512.png"), optimize=True)
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
