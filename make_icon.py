import os
import math
from PIL import Image, ImageDraw, ImageFilter, ImageChops

CYAN = (56, 214, 245, 255)
BG = (15, 30, 40, 255)      # köhnə fon rəngi (app.json-a toxunmaq lazım deyil)
S = 2048                    # iş ölçüsü (2x), sonda 1024-ə kiçildilir
STROKE = 28


def hemisphere_mask():
    m = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(m)
    for x, y, r in [(372, 395, 150), (322, 555, 135), (392, 668, 120)]:
        d.ellipse([2 * (x - r), 2 * (y - r), 2 * (x + r), 2 * (y + r)], fill=255)
    d.rectangle([2 * 500, 0, S, S], fill=0)   # ortada boşluq
    return m


def outline(mask, w):
    k = int(w * 2) | 1
    outer = mask.filter(ImageFilter.MaxFilter(k))
    inner = mask.filter(ImageFilter.MinFilter(k))
    return ImageChops.subtract(outer, inner)


def glyph():
    """Şəffaf fonda neon mavi beyin."""
    left = outline(hemisphere_mask(), STROKE)
    ring = ImageChops.lighter(left, left.transpose(Image.FLIP_LEFT_RIGHT))
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    img.paste(Image.new("RGBA", (S, S), CYAN), mask=ring)
    d = ImageDraw.Draw(img)

    def wave(x0, x1, y, amp, mirror):
        pts = []
        for i in range(61):
            t = i / 60
            x = x0 + (x1 - x0) * t
            yy = y + amp * math.sin(t * 2 * math.pi)
            pts.append((2 * (1024 - x if mirror else x), 2 * yy))
        d.line(pts, fill=CYAN, width=int(STROKE * 0.7 * 2), joint="curve")
        r = STROKE * 0.6 * 2
        for px, py in (pts[0], pts[-1]):
            d.ellipse([px - r, py - r, px + r, py + r], fill=CYAN)

    for mirror in (False, True):
        wave(300, 455, 470, 20, mirror)
        wave(300, 455, 610, -20, mirror)
    return img


def scaled(g, scale):
    """Beyini mərkəzdə kiçildir (adaptive ikon üçün təhlükəsiz zona)."""
    size = int(S * scale)
    small = g.resize((size, size), Image.LANCZOS)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    off = (S - size) // 2
    out.paste(small, (off, off), small)
    return out


def save(img, path, size):
    img.resize((size, size), Image.LANCZOS).save(path)


os.makedirs("assets", exist_ok=True)
g = glyph()

full = Image.new("RGBA", (S, S), BG)
full.alpha_composite(scaled(g, 0.92))
save(full, "assets/icon.png", 1024)

save(scaled(g, 0.62), "assets/adaptive-foreground.png", 1024)
print("ikonlar hazır")
        
