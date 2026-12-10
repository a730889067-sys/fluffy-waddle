#!/usr/bin/env bash
set -euo pipefail
ROOT="mutaqin-android/app/src/main/assets/www/library"
mkdir -p "$ROOT/books" "$ROOT/exams" "$ROOT/question-banks"
fetch_pdf() {
  local rel="$1" url="$2" min_bytes="$3"
  local dest="$ROOT/$rel"
  mkdir -p "$(dirname "$dest")"
  echo "Fetching $rel"
  curl --fail --location --silent --show-error --retry 3 --retry-delay 2 --retry-all-errors --connect-timeout 30 --max-time 360 -A "Mozilla/5.0 (compatible; MutaqinOfflineLibrary/1.0)" "$url" -o "$dest"
  python3 - "$dest" "$min_bytes" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1]); minimum = int(sys.argv[2])
header = p.read_bytes()[:8]; size = p.stat().st_size
if size < minimum or not header.startswith(b"%PDF-"):
    raise SystemExit(f"Invalid or incomplete PDF: {p} ({size} bytes, header={header!r})")
print(f"OK {p}: {size:,} bytes")
PY
}
# كتب الصف الثالث الثانوي العلمي المتاحة كملفات PDF.
fetch_pdf books/biology_2026.pdf "https://drive.usercontent.google.com/download?confirm=t&export=download&id=1_vt8RWHUB75bdMFFpYUTCu4UAwm3nCXX" 50000
fetch_pdf books/chemistry_2026.pdf "https://drive.usercontent.google.com/download?confirm=t&export=download&id=1CsQ02b9lMgl4lFhG2hOtKi3l9gMJp7Hm" 50000
fetch_pdf books/math_2026.pdf "https://drive.usercontent.google.com/download?confirm=t&export=download&id=14_RMbmk_ddQs14IC9hP5KRfGy1YgZQJm" 50000
fetch_pdf books/hadith_2026.pdf "https://drive.usercontent.google.com/download?confirm=t&export=download&id=1igqGK5t34ZZaWaInudDldUYuwWZv6xO6" 30000
fetch_pdf books/iman_2026.pdf "https://drive.usercontent.google.com/download?confirm=t&export=download&id=1qDC4UO0IzTl3QimIX6BfVDX6nKmCfXXg" 30000
fetch_pdf books/english_2026.pdf "https://yemen-manhaj.com/pdf/pupils_book_12.pdf" 30000
fetch_pdf books/quran_2026.pdf "https://yemen-manhaj.com/pdf/quran_12.pdf" 30000
fetch_pdf books/physics_2026.pdf "https://drive.google.com/uc?export=download&id=1WIgUbjqhY-QYku3KK5PdNyTS0wtMBFrE" 30000
# كتب اللغة العربية للصف الثالث الثانوي — صنعاء 2026 (منصة تعليمية مستقلة).
fetch_pdf books/arabic_literature_2026.pdf "https://yemen-manhaj.com/pdf/adab_12.pdf" 1000
fetch_pdf books/arabic_grammar_2026.pdf "https://yemen-manhaj.com/pdf/nahw_12.pdf" 1000
fetch_pdf books/arabic_reading_2026.pdf "https://yemen-manhaj.com/pdf/read_12.pdf" 1000
# نماذج اختبارات 2026 المنشورة لكل مادة.
fetch_pdf exams/physics_2026.pdf "https://yemen-manhaj.com/pdfs/physics/models/2_2026.pdf" 10000
fetch_pdf exams/chemistry_2026.pdf "https://yemen-manhaj.com/pdfs/chemistry/models/2026.pdf" 10000
fetch_pdf exams/biology_2026.pdf "https://yemen-manhaj.com/pdfs/biology/models/2026.pdf" 10000
fetch_pdf exams/math_calculus_2026.pdf "https://yemen-manhaj.com/pdfs/math/models/c2026.pdf" 10000
fetch_pdf exams/math_algebra_2026.pdf "https://yemen-manhaj.com/pdfs/math/models/a2026.pdf" 10000
fetch_pdf exams/english_2026.pdf "https://yemen-manhaj.com/pdfs/english/models/2026.pdf" 10000
fetch_pdf exams/islamic_2026.pdf "https://yemen-manhaj.com/pdfs/islamic/models/2026.pdf" 10000
fetch_pdf exams/arabic_2026.pdf "https://yemen-manhaj.com/pdfs/arabic/models/2026.pdf" 10000
fetch_pdf exams/quran_2026.pdf "https://yemen-manhaj.com/pdfs/quran/models/2026.pdf" 10000
# بنوك أسئلة PDF متاحة للتدريب.
fetch_pdf question-banks/physics.pdf "https://yemen-manhaj.com/pdfs/physics/questionbank/1.pdf" 10000
fetch_pdf question-banks/chemistry.pdf "https://yemen-manhaj.com/pdfs/chemistry/questionbank/1.pdf" 10000
fetch_pdf question-banks/math.pdf "https://yemen-manhaj.com/pdfs/math/questionbank/1.pdf" 10000
fetch_pdf question-banks/english.pdf "https://yemen-manhaj.com/pdfs/english/questionbank/1.pdf" 10000
fetch_pdf question-banks/islamic.pdf "https://yemen-manhaj.com/pdfs/islamic/questionbank/1.pdf" 10000
fetch_pdf question-banks/arabic.pdf "https://yemen-manhaj.com/pdfs/arabic/questionbank/1.pdf" 10000
python3 - "$ROOT" <<'PY'
import pathlib, sys
root = pathlib.Path(sys.argv[1]); files = sorted(root.rglob("*.pdf"))
total = sum(p.stat().st_size for p in files)
if len(files) != 26:
    raise SystemExit(f"Expected 26 embedded PDFs, found {len(files)}")
if total > 300 * 1024 * 1024:
    raise SystemExit(f"Offline library too large: {total:,} bytes")
print(f"Offline library verified: {len(files)} PDFs, {total:,} bytes total")
PY
