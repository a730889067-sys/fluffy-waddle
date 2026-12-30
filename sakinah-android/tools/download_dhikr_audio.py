#!/usr/bin/env python3
import urllib.request
from pathlib import Path

BASE = "https://audio.opendua.org/hisn/v0.0.3/"
FILES = {"salawat": "OD-053.mp3", "tasbih": "OD-069.mp3"}
out = Path("app/src/main/res/raw")
out.mkdir(parents=True, exist_ok=True)

for name, filename in FILES.items():
    url = BASE + filename
    req = urllib.request.Request(url, headers={"User-Agent": "Sakinah-Android/1.4.7"})
    with urllib.request.urlopen(req, timeout=60) as response:
        data = response.read()
    if len(data) < 5000 or not (data.startswith(b"ID3") or data.startswith(b"\xff")):
        raise SystemExit("Invalid OpenDua MP3 payload: " + filename)
    (out / (name + ".mp3")).write_bytes(data)
    print(name + ": bundled " + filename + " (" + str(len(data)) + " bytes)")
