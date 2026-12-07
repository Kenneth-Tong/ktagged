"""
Builds, from everything under assets/img/:
  - assets/thumbs/**            small, fast-loading copies of every photo (max 1400px, JPEG)
  - assets/img-index.json       list of all photos + their sizes (used by the website)
Only new or changed photos are re-processed. Thumbs of deleted photos are removed.
"""
import hashlib
import json
import os
import shutil

from PIL import Image, ImageOps

SRC = 'assets/img'
DST = 'assets/thumbs'
MANIFEST = os.path.join(DST, 'manifest.json')
INDEX = 'assets/img-index.json'
MAX_SIDE = 1400
EXTS = ('.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif')

Image.MAX_IMAGE_PIXELS = None


def list_images():
    out = []
    for root, dirs, names in os.walk(SRC):
        dirs[:] = sorted(d for d in dirs if not d.startswith('.'))
        for n in sorted(names):
            if n.startswith('.') or not n.lower().endswith(EXTS):
                continue
            out.append(os.path.join(root, n).replace(os.sep, '/'))
    return out


def thumb_path(src):
    # must match thumbSrc() in gallery.js: assets/img/x.jpg -> assets/thumbs/x.jpg.jpg
    return DST + '/' + src[len(SRC) + 1:] + '.jpg'


def make_thumb(src, out):
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)
        w, h = im.size
        if 'A' in im.getbands():
            bg = Image.new('RGB', im.size, (255, 255, 255))
            bg.paste(im, mask=im.getchannel('A'))
            im = bg
        else:
            im = im.convert('RGB')
        im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        im.save(out, 'JPEG', quality=80, optimize=True, progressive=True)
    return w, h


def main():
    files = list_images()
    try:
        with open(MANIFEST, encoding='utf-8') as fh:
            old = json.load(fh)
    except Exception:
        old = {}

    manifest, wanted, built = {}, set(), 0
    for f in files:
        out = thumb_path(f)
        wanted.add(out)
        with open(f, 'rb') as fh:
            sha = hashlib.sha1(fh.read()).hexdigest()
        prev = old.get(f)
        if prev and prev.get('sha') == sha and os.path.exists(out):
            manifest[f] = prev
            continue
        try:
            w, h = make_thumb(f, out)
            manifest[f] = {'sha': sha, 'w': w, 'h': h}
            built += 1
        except Exception as exc:  # unreadable image: skip, site falls back to the original
            print(f'skip {f}: {exc}')
            wanted.discard(out)

    # remove thumbs whose photo is gone
    if os.path.isdir(DST):
        for root, dirs, names in os.walk(DST, topdown=False):
            for n in names:
                p = os.path.join(root, n).replace(os.sep, '/')
                if p != MANIFEST and p not in wanted:
                    os.remove(p)
            if root != DST and not os.listdir(root):
                os.rmdir(root)

    os.makedirs(DST, exist_ok=True)
    with open(MANIFEST, 'w', encoding='utf-8') as fh:
        json.dump(manifest, fh, indent=1, sort_keys=True)

    index = {
        'files': [f for f in files],
        'dims': {f: [m['w'], m['h']] for f, m in manifest.items()},
    }
    with open(INDEX, 'w', encoding='utf-8') as fh:
        json.dump(index, fh, indent=1, ensure_ascii=False)
    print(f'{len(files)} images indexed, {built} thumbnails (re)built')


if __name__ == '__main__':
    main()
