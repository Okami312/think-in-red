#!/usr/bin/env python3
"""
Builds the home hero backgrounds (public/products/hero-x1-carbon-{dark,light}.webp):
the X1 Carbon cutout (its photo already has an alpha channel) composited on a
studio canvas — spotlight, brand-red ambient glow, vignette, grain — with the
laptop on the right and empty space on the left for the headline. One canvas
per theme; the frontend swaps them with the active theme.

    python3 scripts/hero-composite.py     # from frontend/

Run scripts/image-variants.py afterwards to rebuild the srcset copies.
Needs Pillow with WebP support (`pip install pillow`).
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PHOTOS = ROOT / "public" / "products"
SRC = PHOTOS / "x1-carbon-gen-8.webp"

W, H = 1600, 1000
LAPTOP_CX = 1060  # laptop center x: right of center, left third stays clear for text
LAPTOP_BOTTOM = 930
LAPTOP_H = 780

# spot/glow: (color, center, radius, peak alpha)
VARIANTS = {
    "dark": {
        "gradient": ((17, 17, 24), (8, 8, 12)),
        "spot": ((96, 102, 128), (1080, 430), 780, 60),
        "glow": ((226, 32, 48), (1150, 620), 640, 52),
        "vignette": 0.38,
        "shadow_alpha": 150,
        "grain": 0.06,
    },
    "light": {
        "gradient": ((246, 246, 249), (231, 231, 237)),
        "spot": ((255, 255, 255), (1080, 430), 780, 140),
        "glow": ((226, 32, 48), (1150, 620), 640, 26),
        "vignette": 0.10,
        "shadow_alpha": 90,
        "grain": 0.05,
    },
}


def vertical_gradient(size, top, bottom):
    w, h = size
    grad = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / max(1, h - 1)
        grad.putpixel((0, y), tuple(round(a + (b - a) * t) for a, b in zip(top, bottom)))
    return grad.resize(size, Image.Resampling.BILINEAR)


def radial_mask(size, center, radius, peak=255, scale=4):
    """L mask: peak at center, quadratic falloff to 0 at radius. Rendered at
    1/scale and resized up, so the gradient is smooth without a per-pixel loop
    over the full canvas."""
    w, h = size
    sw, sh = w // scale, h // scale
    m = Image.new("L", (sw, sh))
    px = m.load()
    cx, cy, r = center[0] / scale, center[1] / scale, radius / scale
    for y in range(sh):
        for x in range(sw):
            d = (((x - cx) ** 2 + (y - cy) ** 2) ** 0.5) / r
            px[x, y] = 0 if d >= 1 else round(peak * (1 - d) ** 2)
    return m.resize(size, Image.Resampling.BICUBIC)


def vignette(size, strength, scale=4):
    """L mask for ImageChops.multiply: 255 in the center, darker toward corners."""
    w, h = size
    sw, sh = w // scale, h // scale
    m = Image.new("L", (sw, sh))
    px = m.load()
    cx, cy = sw / 2, sh / 2
    maxd = (cx**2 + cy**2) ** 0.5
    for y in range(sh):
        for x in range(sw):
            d = (((x - cx) ** 2 + (y - cy) ** 2) ** 0.5) / maxd
            px[x, y] = round(255 * (1 - strength * d * d))
    return m.resize(size, Image.Resampling.BICUBIC)


def build(name, cfg):
    base = vertical_gradient((W, H), *cfg["gradient"])

    color, center, radius, peak = cfg["spot"]
    base.paste(Image.new("RGB", (W, H), color), (0, 0), radial_mask((W, H), center, radius, peak))
    color, center, radius, peak = cfg["glow"]
    base.paste(Image.new("RGB", (W, H), color), (0, 0), radial_mask((W, H), center, radius, peak))

    base = base.convert("RGBA")

    # laptop cutout, trimmed to its alpha bbox and scaled
    im = Image.open(SRC).convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox())
    im = im.resize((round(im.width * LAPTOP_H / im.height), LAPTOP_H), Image.Resampling.LANCZOS)

    # soft ground shadow under the laptop
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sw = int(im.width * 0.85)
    sd.ellipse(
        [LAPTOP_CX - sw // 2, LAPTOP_BOTTOM - 34, LAPTOP_CX + sw // 2, LAPTOP_BOTTOM + 34],
        fill=(0, 0, 0, cfg["shadow_alpha"]),
    )
    base = Image.alpha_composite(base, shadow.filter(ImageFilter.GaussianBlur(36)))

    base.alpha_composite(im, (LAPTOP_CX - im.width // 2, LAPTOP_BOTTOM - im.height))

    # vignette + fine grain (kills gradient banding)
    rgb = base.convert("RGB")
    vig = vignette((W, H), cfg["vignette"])
    rgb = ImageChops.multiply(rgb, Image.merge("RGB", (vig, vig, vig)))
    noise = Image.effect_noise((W, H), 22).convert("RGB")
    rgb = Image.blend(rgb, ImageChops.overlay(rgb, noise), cfg["grain"])

    out = PHOTOS / f"hero-x1-carbon-{name}.webp"
    rgb.save(out, "WEBP", quality=82, method=6)
    print(f"wrote {out.name}: {W}x{H}, {out.stat().st_size // 1024}KB")


def main() -> None:
    for name, cfg in VARIANTS.items():
        build(name, cfg)


if __name__ == "__main__":
    main()
