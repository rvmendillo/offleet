#!/usr/bin/env python3
"""Turns emulator screenshots into Google Play phone screenshots.

Play wants PNG or JPEG without transparency, each side 320-3840 px, the long side at most twice the short side.
Usage: python3 store/make_screenshots.py <folder with emulator PNGs> [names...]
Writes 1080 x 1920 RGB PNGs to store/screenshots/phone/.
"""
import os
import sys

from PIL import Image

PICKS = ["01-home", "09-tutorial-user-template", "25-ide", "26-interview", "10-tutorial-tree", "07-bite-flow", "19-nowplaying", "04-path-ai"]
W, H = 1080, 1920
NAVY = (6, 24, 66)


def fit(img: Image.Image) -> Image.Image:
    img = img.convert("RGBA")
    bg = Image.new("RGBA", img.size, NAVY + (255,))
    img = Image.alpha_composite(bg, img).convert("RGB")
    scale = min(W / img.width, H / img.height)
    resized = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    out = Image.new("RGB", (W, H), NAVY)
    out.paste(resized, ((W - resized.width) // 2, (H - resized.height) // 2))
    return out


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    src = sys.argv[1]
    names = sys.argv[2:] or PICKS
    dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), "screenshots", "phone")
    os.makedirs(dest, exist_ok=True)
    n = 0
    for i, name in enumerate(names, 1):
        path = os.path.join(src, name + ".png")
        if not os.path.exists(path):
            print("missing", path)
            continue
        fit(Image.open(path)).save(os.path.join(dest, f"{i:02d}-{name}.png"), optimize=True)
        n += 1
    print(f"wrote {n} screenshots to {dest}")
    return 0 if n >= 2 else 1


if __name__ == "__main__":
    sys.exit(main())
