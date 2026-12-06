import os
from PIL import Image, ImageDraw

GOLD = (242, 184, 75, 255)
BG = (15, 30, 40, 255)
S = 2048


def logo(scale):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = S / 1024 * scale
    c = S / 2

    def p(x, y):
        return (c + (x - 512) * k, c + (y - 512) * k)

    def circle(x, y, r, fill):
        a = p(x - r, y - r)
        b = p(x + r, y + r)
        d.ellipse([a, b], fill=fill)

    a, b = p(112, 112), p(912, 912)
    d.ellipse([a, b], outline=GOLD, width=int(40 * k))
    a, b = p(430, 262), p(560, 340)
    d.rounded_rectangle([a, b], radius=int(39 * k), fill=GOLD)
    a, b = p(520, 262), p(600, 620)
    d.rectangle([a, b], fill=GOLD)
    a, b = p(340, 490), p(600, 750)
    d.arc([a, b], 0, 180, fill=GOLD, width=int(80 * k))
    circle(380, 620, 40, GOLD)
    return img


def save(img, path, size):
    img.resize((size, size), Image.LANCZOS).save(path)


os.makedirs("assets", exist_ok=True)

full = Image.new("RGBA", (S, S), BG)
full.alpha_composite(logo(1.0))
save(full, "assets/icon.png", 1024)

save(logo(0.62), "assets/adaptive-foreground.png", 1024)
print("ikonlar hazır")
