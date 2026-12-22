#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import arabic_reshaper
from bidi.algorithm import get_display
import math

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "app" / "src" / "main" / "res" / "drawable-nodpi" / "ic_launcher_arabic.png"
OUT.parent.mkdir(parents=True, exist_ok=True)

S = 1024
img = Image.new("RGBA", (S, S), "#071225")
draw = ImageDraw.Draw(img)

draw.rounded_rectangle((28, 28, 996, 996), radius=190, fill="#071225", outline="#C9A35E", width=11)
draw.rounded_rectangle((54, 54, 970, 970), radius=166, outline="#263852", width=5)

draw.arc((174, 150, 850, 650), start=190, end=350, fill="#D7B36A", width=11)
draw.arc((208, 180, 816, 620), start=190, end=350, fill="#8D7040", width=5)

def diamond(cx, cy, r, color):
    draw.polygon([(cx, cy-r), (cx+r, cy), (cx, cy+r), (cx-r, cy)], fill=color)

for i in range(19):
    angle = math.radians(202 + i * (136 / 18))
    cx = 512 + 278 * math.cos(angle)
    cy = 430 + 180 * math.sin(angle)
    radius = 8 if i % 2 else 10
    draw.ellipse((cx-radius, cy-radius, cx+radius, cy+radius), fill="#A9874A")
diamond(512, 274, 18, "#D7B36A")
diamond(360, 309, 9, "#D7B36A")
diamond(664, 309, 9, "#D7B36A")

fonts = [
    "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Regular.ttf",
    "/usr/share/fonts/truetype/noto/NotoNaskhArabicUI-Regular.ttf",
]
font_path = next((p for p in fonts if Path(p).exists()), None)
if not font_path:
    raise SystemExit("Arabic Noto Naskh font unavailable; install fonts-noto-core.")
font = ImageFont.truetype(font_path, 205)
word = get_display(arabic_reshaper.reshape("سكينة"))
draw.text((512, 535), word, font=font, fill="#F2E9D8", anchor="mm", stroke_width=2, stroke_fill="#D7B36A")

draw.line((300, 720, 724, 720), fill="#A9874A", width=5)
diamond(280, 720, 8, "#D7B36A")
diamond(744, 720, 8, "#D7B36A")
for x in (430, 512, 594):
    diamond(x, 770, 7, "#D7B36A")

img = img.resize((512, 512), Image.Resampling.LANCZOS)
img.save(OUT, format="PNG", optimize=True)
print(f"Created {OUT}")
