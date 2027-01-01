"""Generate lossless WEB-ONLY hero assets. Native modules keep using the PNGs.
Run: python3 scripts/hero-web-assets.py [--check]
"""

from pathlib import Path
import sys, io, json
from PIL import Image

root = Path(__file__).resolve().parents[1]
files = sorted((root / "assets/hero").glob("hero-*.png"))
assert len(files) == 14
out = root / "assets/hero-web"
out.mkdir(exist_ok=True)
rows = []
for p in files:
    target = out / (p.stem + ".webp")
    a = Image.open(p).convert("RGBA")
    if "--check" not in sys.argv:
        a.save(target, "WEBP", lossless=True, exact=True, method=5)
    with Image.open(target) as b:
        assert a.size == b.size and a.tobytes() == b.convert("RGBA").tobytes(), p.name
    rows.append(
        {
            "name": p.stem,
            "width": a.width,
            "height": a.height,
            "rgba_equal": True,
            "png": p.stat().st_size,
            "webp": target.stat().st_size,
        }
    )
print(
    json.dumps(
        {
            "images": rows,
            "png_bytes": sum(x["png"] for x in rows),
            "webp_bytes": sum(x["webp"] for x in rows),
        },
        indent=2,
    )
)
