#!/usr/bin/env python3
import html
import re
import urllib.request
from pathlib import Path

ASSETS = {
    "salawat": "https://pixabay.com/sound-effects/sallallahu-x27alayhi-wa-sallam-%D8%B5%D9%84%D9%89-%D8%A7%D9%84%D9%84%D9%87-%D8%B9%D9%84%D9%8A%D9%87-%D9%88%D8%B3%D9%84%D9%85-301501/",
    "tasbih": "https://pixabay.com/sound-effects/people-subhanallahi-wa-bihamdihi-with-reverb-301504/",
}
out = Path("app/src/main/res/raw")
out.mkdir(parents=True, exist_ok=True)
for name, page in ASSETS.items():
    req = urllib.request.Request(page, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=45) as response:
        source = html.unescape(response.read().decode("utf-8", "replace")).replace("\\/", "/")
    matches = re.findall(r'https://cdn\\.pixabay\\.com/audio/[^"\\s<>]+?\\.mp3(?:\\?[^"\\s<>]*)?', source)
    matches = list(dict.fromkeys(matches))
    if not matches:
        raise SystemExit("Could not locate the Pixabay MP3 for " + name)
    audio_url = matches[0].replace("&amp;", "&")
    req = urllib.request.Request(audio_url, headers={"User-Agent": "Mozilla/5.0", "Referer": page})
    with urllib.request.urlopen(req, timeout=60) as response:
        data = response.read()
    if len(data) < 3000 or not data.startswith(b"ID3") and not data.startswith(b"\xff"):
        raise SystemExit("Invalid audio payload for " + name)
    (out / (name + ".mp3")).write_bytes(data)
    print(name + ": downloaded " + str(len(data)) + " bytes")
