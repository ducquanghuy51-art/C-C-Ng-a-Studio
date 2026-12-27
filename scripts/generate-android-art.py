"""Regenerate launcher and splash artwork with Pillow (pip install Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "android/app/src/main/res"
BG = (24, 20, 17, 255)

def curve(points, p1, p2, p3):
    p0 = points[-1]
    for i in range(1, 25):
        t = i / 24
        u = 1 - t
        points.append((u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0],
                       u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]))

def emblem(size, transparent=False):
    scale = 3
    n = size * scale
    image = Image.new("RGBA", (n, n), (0, 0, 0, 0) if transparent else BG)
    draw = ImageDraw.Draw(image)
    def xy(x, y):
        return (round(x*n/64), round(y*n/64))
    draw.ellipse([xy(8, 8), xy(56, 56)], fill=(45, 32, 22, 255),
                 outline=(185, 132, 62, 255), width=max(1, n//100))
    pts = [(21, 46)]
    curve(pts, (21, 38), (23, 31), (26, 24))
    curve(pts, (23, 22), (24, 16), (28, 13))
    pts.extend([(26.5, 10), (32, 12)])
    curve(pts, (37, 10), (42, 12), (45, 16))
    curve(pts, (49, 20), (49, 25), (46, 27))
    curve(pts, (44, 30), (40, 28), (37, 26))
    curve(pts, (37, 30), (40, 34), (42, 38))
    curve(pts, (44, 42), (45, 45), (45, 46))
    draw.polygon([xy(x, y) for x, y in pts], fill=(226, 178, 91, 255))
    draw.rounded_rectangle([xy(18, 46), xy(48, 50)], radius=n//32, fill=(245, 204, 124, 255))
    draw.ellipse([xy(36, 16), xy(38, 18)], fill=BG)
    return image.resize((size, size), Image.Resampling.LANCZOS)

for path in ROOT.glob("mipmap-*/ic_launcher*.png"):
    with Image.open(path) as old:
        size = old.width
    emblem(size, "foreground" in path.name).save(path, optimize=True)

for path in ROOT.glob("drawable*/splash.png"):
    with Image.open(path) as old:
        width, height = old.size
    canvas = Image.new("RGBA", (width, height), BG)
    size = max(1, round(min(width, height) * 0.32))
    canvas.alpha_composite(emblem(size), ((width-size)//2, (height-size)//2))
    canvas.convert("RGB").save(path, optimize=True)
