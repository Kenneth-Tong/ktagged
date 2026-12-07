#!/usr/bin/env python3
"""Builds assets/img-index.json (photo list + sizes) and any missing thumbnails.

Runs automatically on GitHub every time you push photos (see .github/workflows/photo-index.yml).
You can also run it by hand:  pip3 install pillow  &&  python3 tools/build-index.py
"""
import json
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
THUMBS = ROOT / "assets" / "thumbs"
EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
THUMB_MAX = 1200  # longest side in px

files, dims = [], {}

for path in sorted(IMG.rglob("*")):
    parts = path.relative_to(IMG).parts
    if not path.is_file() or path.suffix.lower() not in EXTS or any(p.startswith(".") for p in parts):
        continue
    rel = path.relative_to(ROOT).as_posix()  # e.g. assets/img/collections/events/Photo.jpeg
    files.append(rel)
    try:
        with Image.open(path) as im:
            im = ImageOps.exif_transpose(im)
            w, h = im.size
            dims[rel] = [w, h]

            thumb = THUMBS / (path.relative_to(IMG).as_posix() + ".jpg")
            need = not thumb.exists()
            if not need:
                try:
                    with Image.open(thumb) as t:
                        need = abs(t.size[0] / t.size[1] - w / h) > 0.01  # photo was replaced
                except Exception:
                    need = True
            if need:
                thumb.parent.mkdir(parents=True, exist_ok=True)
                small = im.convert("RGB")
                small.thumbnail((THUMB_MAX, THUMB_MAX))
                small.save(thumb, "JPEG", quality=82, optimize=True, progressive=True)
    except Exception as err:  # unreadable file: keep it listed, just no size/thumbnail
        print(f"warning: {rel}: {err}")

out = {
    "generator": "ktagged-v2",
    "generated": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
    "files": files,
    "dims": dims,
}
(ROOT / "assets" / "img-index.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
print(f"Indexed {len(files)} photos")
