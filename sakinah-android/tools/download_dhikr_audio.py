#!/usr/bin/env python3
"""Download the official OpenDua ZIP and bundle two licensed recitations."""
from io import BytesIO
from pathlib import Path
from urllib.request import Request, urlopen
from zipfile import ZipFile

ARCHIVE_URL = "https://audio.opendua.org/hisn/v0.0.3/opendua-audio-hisn-v0.0.3.zip"
DOWNLOAD_PAGE = "https://opendua.org/downloads/"
FILES = {"salawat": "OD-053.mp3", "tasbih": "OD-069.mp3"}
OUTPUT = Path("app/src/main/res/raw")
OUTPUT.mkdir(parents=True, exist_ok=True)

headers = {
    "User-Agent": ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                   "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"),
    "Referer": DOWNLOAD_PAGE,
    "Origin": "https://opendua.org",
    "Accept": "application/zip,audio/mpeg,audio/*,*/*",
}
request = Request(ARCHIVE_URL, headers=headers)
try:
    with urlopen(request, timeout=180) as response:
        archive_bytes = response.read()
except Exception as exc:
    raise SystemExit(
        "Unable to download the official OpenDua audio archive. "
        "No synthetic or unlicensed audio was substituted. "
        f"Server response: {exc}"
    )

if len(archive_bytes) < 1_000_000:
    raise SystemExit(f"OpenDua archive is unexpectedly small ({len(archive_bytes)} bytes)")

try:
    archive = ZipFile(BytesIO(archive_bytes))
    corrupt_entry = archive.testzip()
    if corrupt_entry:
        raise SystemExit("Corrupt OpenDua ZIP entry: " + corrupt_entry)
except Exception as exc:
    raise SystemExit("The official OpenDua archive could not be validated: " + str(exc))

members = {Path(name).name: name for name in archive.namelist() if not name.endswith("/")}
for name, filename in FILES.items():
    archive_name = members.get(filename)
    if not archive_name:
        raise SystemExit("Missing expected OpenDua recording: " + filename)
    data = archive.read(archive_name)
    if len(data) < 5_000 or not (data.startswith(b"ID3") or data.startswith(b"\xff")):
        raise SystemExit("Invalid MP3 payload: " + filename)
    target = OUTPUT / (name + ".mp3")
    target.write_bytes(data)
    print(f"{name}: bundled {filename} ({len(data)} bytes)")
