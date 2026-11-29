#!/usr/bin/env python3
"""Generate ComputerCyantist brand assets from one geometry (scripts/brand/mark.py).

Outputs
  iOS     Offleet/Resources/Assets.xcassets: AppIcon, LaunchLogo, Artwork, AccentColor, LaunchBackground
  Swift   Offleet/Brand/BrandMark.swift (the mark's geometry, drawn natively by LogoMark)
  Android android/app/src/main/res: legacy + round launcher icons, adaptive foreground/monochrome, splash icon
  Web     web/src/ide/brand-mark.svg
  Docs    docs/brand: icon-1024.png, banner.png, mark.svg
  Store   store/: Play icon (512), feature graphic (1024 x 500)

Palette (keep in sync with Offleet/Brand/Brand.swift): navy #061842, cyan #7EDAE2, teal #0A7A8C.
Usage: python3 scripts/brand/make_icons.py
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mark  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ASSETS = os.path.join(ROOT, "Offleet", "Resources", "Assets.xcassets")
DOCS = os.path.join(ROOT, "docs", "brand")
STORE = os.path.join(ROOT, "store")
ANDROID_RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
WEB = os.path.join(ROOT, "web", "src", "ide")

NAVY = (6, 24, 66)          # #061842, from the ComputerCyantist logo
NAVY_DEEP = (3, 15, 43)     # #030F2B
NAVY_LIGHT = (19, 58, 115)  # #133A73
CYAN = (126, 218, 226)      # #7EDAE2, the logo's brain colour
TEAL = (10, 122, 140)       # #0A7A8C, accent on light backgrounds
WHITE = (255, 255, 255)

FONT_BOLD = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
FONT_SEMI = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
FONT_MED = "/usr/share/fonts/opentype/inter/Inter-Medium.otf"


def hexs(c):
    return "#%02X%02X%02X" % c


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def navy_field(w, h, glow=True):
    """Navy background with a soft lighter glow behind the mark."""
    img = Image.new("RGB", (w, h), NAVY)
    if glow:
        g = Image.new("L", (w, h), 0)
        r = min(w, h) * 0.62
        ImageDraw.Draw(g).ellipse((w / 2 - r, h * 0.44 - r, w / 2 + r, h * 0.44 + r), fill=140)
        g = g.filter(ImageFilter.GaussianBlur(min(w, h) * 0.16))
        img = Image.composite(Image.new("RGB", (w, h), NAVY_LIGHT), img, g)
    return img


def icon(size, mark_frac=0.64, glow=True):
    img = navy_field(size, size, glow)
    m = size * mark_frac
    mark.draw(img, (size - m) / 2, (size - m) / 2, m, CYAN, NAVY)
    return img


def mark_only(size, color=CYAN, frac=0.92):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    layer = Image.new("RGB", (size, size), (0, 0, 0))
    m = size * frac
    alpha = mark.draw(layer, 0, 0, m, color, (0, 0, 0))
    full = Image.new("L", (size, size), 0)
    full.paste(alpha, (int((size - m) / 2), int((size - m) / 2)))
    solid = Image.new("RGBA", (size, size), color + (255,))
    img.paste(solid, (0, 0), full)
    return img


def font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()


def spaced(draw, xy, text, fnt, fill, tracking):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=fnt, fill=fill)
        x += draw.textlength(ch, font=fnt) + tracking
    return x


def spaced_width(draw, text, fnt, tracking):
    return sum(draw.textlength(ch, font=fnt) for ch in text) + tracking * (len(text) - 1)


def lockup(draw, x, y, scale, sub=None):
    """'computer' + spaced 'CYANTIST', the logo's wordmark arrangement."""
    f1 = font(FONT_BOLD, int(150 * scale))
    f2 = font(FONT_SEMI, int(40 * scale))
    draw.text((x, y), "computer", font=f1, fill=WHITE)
    w1 = draw.textlength("computer", font=f1)
    tracking = 16 * scale
    w2 = spaced_width(draw, "CYANTIST", f2, tracking)
    spaced(draw, (x + (w1 - w2) / 2, y + 178 * scale), "CYANTIST", f2, CYAN, tracking)
    if sub:
        f3 = font(FONT_MED, int(40 * scale))
        draw.text((x + 4 * scale, y + 268 * scale), sub, font=f3, fill=(196, 226, 236))


def banner(path, w=1600, h=640):
    s = 2
    img = navy_field(w * s, h * s)
    m = 400 * s
    mark.draw(img, 120 * s, (h * s - m) / 2, m, CYAN, NAVY)
    d = ImageDraw.Draw(img)
    lockup(d, 600 * s, 150 * s, s, "Interview prep that works offline.")
    img.resize((w, h), Image.LANCZOS).save(path, "PNG")


def feature_graphic(path, w=1024, h=500):
    s = 2
    img = navy_field(w * s, h * s)
    m = 330 * s
    mark.draw(img, 70 * s, (h * s - m) / 2, m, CYAN, NAVY)
    d = ImageDraw.Draw(img)
    lockup(d, 440 * s, 92 * s, 0.78 * s, "Offline interview prep")
    img.resize((w, h), Image.LANCZOS).convert("RGB").save(path, "PNG")


def write_json(path, obj):
    with open(path, "w") as fh:
        json.dump(obj, fh, indent=2)
        fh.write("\n")


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        fh.write(text)


# ------------------------------------------------------------------ vector outputs
def svg(color=hexs(CYAN), bg=None):
    left, right, traces, pads = mark.shapes()
    g = mark.GAP
    circles_l = "".join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in left)
    circles_r = "".join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in right)
    lines = "".join('<polyline points="' + " ".join(f"{x:g},{y:g}" for x, y in t) + '"/>' for t in traces)
    dots = "".join(f'<circle cx="{x:g}" cy="{y:g}" r="{mark.PAD}"/>' for x, y in pads)
    back = f'<rect width="100" height="100" fill="{bg}"/>' if bg else ""
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        f'{back}<defs><clipPath id="l"><rect x="0" y="0" width="{50 - g}" height="100"/></clipPath>'
        f'<clipPath id="r"><rect x="{50 + g}" y="0" width="{50 - g}" height="100"/></clipPath>'
        '<mask id="m"><rect width="100" height="100" fill="#fff"/>'
        f'<g stroke="#000" stroke-width="{mark.STROKE}" stroke-linejoin="round" fill="none">{lines}</g>'
        f'<g fill="#000">{dots}</g></mask></defs>'
        f'<g mask="url(#m)" fill="{color}"><g clip-path="url(#l)">{circles_l}</g><g clip-path="url(#r)">{circles_r}</g></g>'
        "</svg>\n"
    )


def swift_geometry():
    lobes = ",\n        ".join(f"({x:g}, {y:g}, {r:g})" for x, y, r in mark.LOBES)
    traces = ",\n        ".join("[" + ", ".join(f"CGPoint(x: {x:g}, y: {y:g})" for x, y in t) + "]" for t in mark.TRACES)
    return f"""// Generated by scripts/brand/make_icons.py from scripts/brand/mark.py. Do not edit by hand.
import CoreGraphics

/// Geometry of the ComputerCyantist mark in a 100 x 100 box (left hemisphere; the right one is its mirror image).
enum BrandMarkGeometry {{
    static let gap: CGFloat = {mark.GAP:g}
    static let stroke: CGFloat = {mark.STROKE:g}
    static let pad: CGFloat = {mark.PAD:g}
    static let lobes: [(CGFloat, CGFloat, CGFloat)] = [
        {lobes},
    ]
    static let traces: [[CGPoint]] = [
        {traces},
    ]
}}
"""


def kotlin_geometry():
    lobes = ",\n        ".join(f"Lobe({x:g}f, {y:g}f, {r:g}f)" for x, y, r in mark.LOBES)
    traces = ",\n        ".join("listOf(" + ", ".join(f"Offset({x:g}f, {y:g}f)" for x, y in t) + ")" for t in mark.TRACES)
    return f"""// Generated by scripts/brand/make_icons.py from scripts/brand/mark.py. Do not edit by hand.
package com.computercyantist.app.ui.theme

import androidx.compose.ui.geometry.Offset

/** Geometry of the ComputerCyantist mark in a 100 x 100 box (left hemisphere; the right one is its mirror image). */
object BrandMarkGeometry {{
    data class Lobe(val x: Float, val y: Float, val r: Float)

    const val GAP = {mark.GAP:g}f
    const val STROKE = {mark.STROKE:g}f
    const val PAD = {mark.PAD:g}f
    val lobes = listOf(
        {lobes},
    )
    val traces = listOf(
        {traces},
    )
}}
"""


# ------------------------------------------------------------------ main
def ios():
    os.makedirs(ASSETS, exist_ok=True)
    write_json(os.path.join(ASSETS, "Contents.json"), {"info": {"author": "xcode", "version": 1}})
    icon_dir = os.path.join(ASSETS, "AppIcon.appiconset")
    os.makedirs(icon_dir, exist_ok=True)
    icon(1024).save(os.path.join(icon_dir, "AppIcon.png"), "PNG")
    write_json(os.path.join(icon_dir, "Contents.json"), {
        "images": [{"filename": "AppIcon.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}],
        "info": {"author": "xcode", "version": 1},
    })
    logo_dir = os.path.join(ASSETS, "LaunchLogo.imageset")
    os.makedirs(logo_dir, exist_ok=True)
    imgs = []
    for sc in (1, 2, 3):
        name = f"LaunchLogo@{sc}x.png" if sc > 1 else "LaunchLogo.png"
        mark_only(160 * sc).save(os.path.join(logo_dir, name), "PNG")
        imgs.append({"filename": name, "idiom": "universal", "scale": f"{sc}x"})
    write_json(os.path.join(logo_dir, "Contents.json"), {"images": imgs, "info": {"author": "xcode", "version": 1}})
    art_dir = os.path.join(ASSETS, "Artwork.imageset")
    os.makedirs(art_dir, exist_ok=True)
    icon(600).save(os.path.join(art_dir, "Artwork.png"), "PNG")
    write_json(os.path.join(art_dir, "Contents.json"), {
        "images": [{"filename": "Artwork.png", "idiom": "universal"}], "info": {"author": "xcode", "version": 1}})

    def color_set(name, light, dark):
        cdir = os.path.join(ASSETS, f"{name}.colorset")
        os.makedirs(cdir, exist_ok=True)

        def comp(c):
            return {"color-space": "srgb", "components": {
                "red": f"{c[0] / 255:.3f}", "green": f"{c[1] / 255:.3f}", "blue": f"{c[2] / 255:.3f}", "alpha": "1.000"}}
        write_json(os.path.join(cdir, "Contents.json"), {
            "colors": [
                {"idiom": "universal", "color": comp(light)},
                {"idiom": "universal", "appearances": [{"appearance": "luminosity", "value": "dark"}], "color": comp(dark)},
            ],
            "info": {"author": "xcode", "version": 1},
        })

    color_set("AccentColor", TEAL, CYAN)
    color_set("LaunchBackground", NAVY, NAVY)
    write(os.path.join(ROOT, "Offleet", "Brand", "BrandMark.swift"), swift_geometry())


DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def android():
    write(os.path.join(ROOT, "android", "app", "src", "main", "java", "com", "computercyantist", "app", "ui", "theme", "BrandMarkGeometry.kt"), kotlin_geometry())
    for name, k in DENSITIES.items():
        d = os.path.join(ANDROID_RES, f"mipmap-{name}")
        os.makedirs(d, exist_ok=True)
        px = int(48 * k)
        # legacy square icon (API 24-25 launchers) with rounded corners, and the round variant
        sq = icon(px * 4).resize((px, px), Image.LANCZOS)
        mask = Image.new("L", (px * 4, px * 4), 0)
        ImageDraw.Draw(mask).rounded_rectangle((px * 0.33, px * 0.33, px * 3.67, px * 3.67), radius=px * 0.55, fill=255)
        legacy = Image.new("RGBA", (px, px), (0, 0, 0, 0))
        legacy.paste(icon(px * 4, mark_frac=0.62).resize((px, px), Image.LANCZOS), (0, 0), mask.resize((px, px), Image.LANCZOS))
        legacy.save(os.path.join(d, "ic_launcher.png"))
        rmask = Image.new("L", (px * 4, px * 4), 0)
        ImageDraw.Draw(rmask).ellipse((0, 0, px * 4 - 1, px * 4 - 1), fill=255)
        rnd = Image.new("RGBA", (px, px), (0, 0, 0, 0))
        rnd.paste(icon(px * 4, mark_frac=0.58).resize((px, px), Image.LANCZOS), (0, 0), rmask.resize((px, px), Image.LANCZOS))
        rnd.save(os.path.join(d, "ic_launcher_round.png"))
        del sq
        # adaptive layers: 108dp canvas, the mark kept inside the 66dp safe zone
        fpx = int(108 * k)
        fg = Image.new("RGBA", (fpx, fpx), (0, 0, 0, 0))
        m = int(fpx * 0.52)
        layer = Image.new("RGB", (fpx, fpx), NAVY)
        a = mark.draw(layer, 0, 0, m, CYAN, NAVY)
        full = Image.new("L", (fpx, fpx), 0)
        full.paste(a, ((fpx - m) // 2, (fpx - m) // 2))
        fg.paste(Image.new("RGBA", (fpx, fpx), CYAN + (255,)), (0, 0), full)
        fg.save(os.path.join(d, "ic_launcher_foreground.png"))
        mono = Image.new("RGBA", (fpx, fpx), (0, 0, 0, 0))
        mono.paste(Image.new("RGBA", (fpx, fpx), (255, 255, 255, 255)), (0, 0), full)
        mono.save(os.path.join(d, "ic_launcher_monochrome.png"))
    anydpi = os.path.join(ANDROID_RES, "mipmap-anydpi-v26")
    adaptive = ('<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                '    <background android:drawable="@color/ic_launcher_background" />\n'
                '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n'
                '    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />\n'
                '</adaptive-icon>\n')
    write(os.path.join(anydpi, "ic_launcher.xml"), adaptive)
    write(os.path.join(anydpi, "ic_launcher_round.xml"), adaptive)
    write(os.path.join(ANDROID_RES, "values", "brand_colors.xml"),
          '<?xml version="1.0" encoding="utf-8"?>\n<!-- Generated by scripts/brand/make_icons.py -->\n'
          '<resources xmlns:tools="http://schemas.android.com/tools" tools:ignore="UnusedResources">\n'
          f'    <color name="ic_launcher_background">{hexs(NAVY)}</color>\n'
          f'    <color name="brand_navy">{hexs(NAVY)}</color>\n'
          f'    <color name="brand_navy_deep">{hexs(NAVY_DEEP)}</color>\n'
          f'    <color name="brand_cyan">{hexs(CYAN)}</color>\n'
          f'    <color name="brand_teal">{hexs(TEAL)}</color>\n'
          '</resources>\n')
    # Android 12+ splash icon: 288dp canvas, mark inside the 192dp circle
    for name, k in DENSITIES.items():
        d = os.path.join(ANDROID_RES, f"drawable-{name}")
        os.makedirs(d, exist_ok=True)
        spx = int(288 * k)
        img = Image.new("RGBA", (spx, spx), (0, 0, 0, 0))
        mo = mark_only(int(spx * 0.42), frac=1.0)
        img.paste(mo, ((spx - mo.width) // 2, (spx - mo.height) // 2), mo)
        img.save(os.path.join(d, "splash_mark.png"))


def main():
    os.makedirs(DOCS, exist_ok=True)
    os.makedirs(STORE, exist_ok=True)
    ios()
    android()
    icon(1024).save(os.path.join(DOCS, "icon-1024.png"), "PNG")
    banner(os.path.join(DOCS, "banner.png"))
    write(os.path.join(DOCS, "mark.svg"), svg())
    write(os.path.join(WEB, "brand-mark.svg"), svg())
    icon(512).save(os.path.join(STORE, "play-icon-512.png"), "PNG")
    feature_graphic(os.path.join(STORE, "play-feature-graphic-1024x500.png"))
    print("Brand assets written (iOS, Android, web, docs, store).")


if __name__ == "__main__":
    main()
