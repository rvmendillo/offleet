"""The ComputerCyantist mark: a brain whose two hemispheres are wired with circuit traces.

Geometry lives in a 100 x 100 box. The left hemisphere is a union of circles clipped at the midline; traces run
from the midline outward and end in round pads. The right hemisphere mirrors the left. make_icons.py renders this
with PIL and also writes the same geometry as Swift (BrandMark.swift), SVG and Android vector drawables.
"""
from PIL import Image, ImageDraw

GAP = 3.2            # half-width of the gap between the hemispheres
STROKE = 3.6         # trace width
PAD = 3.9            # radius of the pads at the end of traces

# (cx, cy, r) circles whose union (left of the midline) is the left hemisphere
LOBES = [
    (36, 24, 12), (22, 30, 12.5), (14.5, 45, 11.5), (16, 60.5, 12), (25.5, 73, 12.5), (38.5, 77, 10.5),
    (32, 50, 18), (41, 36, 11), (41, 63, 11),
]
# traces of the left hemisphere: polylines starting at the midline; the last point gets a pad
TRACES = [
    [(50 - GAP, 22), (41.5, 22), (36, 18.5)],
    [(50 - GAP, 33), (35, 33), (26, 24.5)],
    [(50 - GAP, 45), (30, 45), (23.5, 38.5)],
    [(37, 45), (37, 52), (17.5, 52)],
    [(50 - GAP, 59), (33, 59), (23.5, 68.5)],
    [(50 - GAP, 71), (42, 71), (36, 77)],
]
EXTRA_PADS = []


def mirror_pt(p):
    return (100 - p[0], p[1])


def shapes():
    """All primitives in the 100-box: lobes for both halves, traces, pads."""
    left = LOBES
    right = [(100 - x, y, r) for x, y, r in LOBES]
    traces = TRACES + [[mirror_pt(p) for p in t] for t in TRACES]
    pads = [t[-1] for t in traces] + EXTRA_PADS + [mirror_pt(p) for p in EXTRA_PADS]
    return left, right, traces, pads


def draw(img, ox, oy, size, fill, cut, scale=4):
    """Draw the mark into `img` (RGB) in the square (ox, oy, size): `fill` brain, `cut` traces (background colour)."""
    big = int(size * scale)
    k = big / 100.0
    layer = Image.new("L", (big, big), 0)
    d = ImageDraw.Draw(layer)
    left, right, traces, pads = shapes()
    half = Image.new("L", (big, big), 0)
    hd = ImageDraw.Draw(half)
    for cx, cy, r in left:
        hd.ellipse(((cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k), fill=255)
    hd.rectangle(((50 - GAP) * k, 0, big, big), fill=0)
    layer.paste(255, (0, 0), half)
    layer.paste(255, (0, 0), half.transpose(Image.FLIP_LEFT_RIGHT))
    # cut traces and pads
    w = STROKE * k
    for t in traces:
        pts = [(x * k, y * k) for x, y in t]
        d.line(pts, fill=0, width=int(round(w)), joint="curve")
        for x, y in pts[1:-1]:
            d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=0)
    for x, y in pads:
        r = PAD * k
        d.ellipse((x * k - r, y * k - r, x * k + r, y * k + r), fill=0)
    layer = layer.resize((int(size), int(size)), Image.LANCZOS)
    color = Image.new("RGB", layer.size, fill)
    img.paste(color, (int(ox), int(oy)), layer)
    return layer
