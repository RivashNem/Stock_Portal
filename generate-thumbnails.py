from pathlib import Path
from PIL import Image


ROOT = Path(__file__).resolve().parent
THUMBS_ROOT = ROOT / ".thumbs"
MAX_SIZE = (640, 480)
QUALITY = 82
EXCLUDE_DIRS = {".git", ".cursor", "node_modules", ".thumbs"}
VALID_EXTS = {".jpg", ".jpeg", ".png"}


def should_skip(path: Path) -> bool:
    return any(part in EXCLUDE_DIRS for part in path.parts)


def make_thumb(src: Path, dst: Path) -> bool:
    dst.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        if im.mode not in ("RGB", "L"):
            im = im.convert("RGB")
        else:
            im = im.copy()
        im.thumbnail(MAX_SIZE, Image.Resampling.LANCZOS)
        fmt = "JPEG" if src.suffix.lower() in {".jpg", ".jpeg"} else "PNG"
        if fmt == "JPEG":
            im.save(dst, format=fmt, quality=QUALITY, optimize=True, progressive=True)
        else:
            im.save(dst, format=fmt, optimize=True)
    return True


def main() -> None:
    count = 0
    for p in ROOT.rglob("*"):
        if not p.is_file():
            continue
        if p.suffix.lower() not in VALID_EXTS:
            continue
        if should_skip(p):
            continue

        rel = p.relative_to(ROOT)
        dst = THUMBS_ROOT / rel
        make_thumb(p, dst)
        count += 1

    print(f"Generated thumbnails: {count}")


if __name__ == "__main__":
    main()

