#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import arabic_reshaper
from bidi.algorithm import get_display

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "app" / "src" / "main" / "res" / "drawable-nodpi" / "ic_launcher_arabic.png"
OUT.parent.mkdir(parents=True, exist_ok=True)

SIZE = 512
img = Image.new("RGBA", (SIZE, SIZE), (7, 18, 37, 255))
draw = ImageDraw.Draw(img)

# Rounded navy tile and restrained gold frame.
draw.rounded_rectangle((18, 18, 494, 494), radius=108, fill="#071225", outline="#C9A35E", width=5)
draw.rounded_rectangle((34, 34, 478, 478), radius=92, outline="#31415A", width=2)

# Two elegant arches echo the selected Sakinah identity.
draw.arc((104, 72, 408, 376), start=190, end=350, fill="#D7B36A", width=5)
draw.arc((132, 100, 380, 348), start=190, end=350, fill="#80683D", width=2)
draw.line((150, 350, 362, 350), fill="#80683D", width=2)

# Small ornamental diamonds and dots.
def diamond(cx, cy, r, color):
    draw.polygon([(cx, cy-r), (cx+r, cy), (cx, cy+r), (cx-r, cy)], fill=color)

diamond(256, 104, 9, "#D7B36A")
diamond(174, 143, 5, "#D7B36A")
diamond(338, 143, 5, "#D7B36A")
for x in (208, 256, 304):
    draw.ellipse((x-3, 376-3, x+3, 376+3), fill="#D7B36A")

font_candidates = [
    "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Regular.ttf",
    "/usr/share/fonts/truetype/noto/NotoNaskhArabicUI-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]
font_path = next((p for p in font_candidates if Path(p).exists()), None)
if not font_path:
    raise SystemExit("Arabic font unavailable; install fonts-noto-core.")
font = ImageFont.truetype(font_path, 110)
shaped = get_display(arabic_reshaper.reshape("سكينة"))
draw.text((256, 258), shaped, font=font, fill="#F2E9D8", anchor="mm", stroke_width=1, stroke_fill="#D9C9A7")

# Fine gold underline and end ornaments.
draw.line((154, 324, 358, 324), fill="#C9A35E", width=2)
diamond(144, 324, 4, "#D7B36A")
diamond(368, 324, 4, "#D7B36A")

img.save(OUT, format="PNG", optimize=True)
print(f"Created {OUT}")
