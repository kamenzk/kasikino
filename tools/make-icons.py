"""Generate the local PWA icons. Run with Python and Pillow installed."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


SIZE = 1024
OUT = Path(__file__).resolve().parents[1] / "icons"
BG = "#0b0a12"
SPARK = [
    (0, -1), (.15, -.41), (.38, -.16), (1, 0), (.38, .16), (.15, .41),
    (0, 1), (-.15, .41), (-.38, .16), (-1, 0), (-.38, -.16), (-.15, -.41),
]


def icon(maskable=False):
    image = Image.new("RGB", (SIZE, SIZE), BG)

    def point(x, y):
        return (round((.5 + x) * SIZE), round((.5 + y) * SIZE))

    def box(x, y, radius):
        return (*point(x - radius, y - radius), *point(x + radius, y + radius))

    glow = Image.new("L", image.size)
    ImageDraw.Draw(glow).ellipse(box(0, 0, .26), fill=180)
    image.paste("#55304f", mask=glow.filter(ImageFilter.GaussianBlur(SIZE * .11)))

    draw = ImageDraw.Draw(image)
    radius = .28 if maskable else .33
    draw.polygon([point(x * radius, y * radius) for x, y in SPARK], fill="#f5c56b")
    draw.polygon([point(x * radius, y * radius) for x, y in SPARK[:4] + [(0, 0)] + SPARK[9:]],
                 fill="#ffe3a0")
    for x, y, r in [(.24, -.21, .024), (-.23, .23, .018)]:
        draw.polygon([point(x + dx * r, y + dy * r) for dx, dy in SPARK], fill="#fff0c6")
    return image


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, size, maskable in [
        ("icon-192.png", 192, False), ("icon-512.png", 512, False),
        ("icon-maskable-512.png", 512, True), ("apple-touch-icon.png", 180, False),
    ]:
        icon(maskable).resize((size, size), Image.Resampling.LANCZOS).save(OUT / name, optimize=True)
