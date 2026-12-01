"""Make a saved figure safe for Word and PowerPoint.

Matplotlib writes RGBA PNGs at 300 dpi; large RGBA images can show thin hairline seams when Word
or PowerPoint scales them. This rewrites the PNG as plain RGB on white, at most 1,800 px wide
(still about 280 dpi at the 6.3-inch report width).

    python -m src.report.flatten            # every figure in docs/figures and outputs/figures
"""
from pathlib import Path

from PIL import Image

MAX_WIDTH = 1800


def flatten(path: Path) -> None:
    img = Image.open(path)
    if img.mode != "RGB":
        base = Image.new("RGB", img.size, "white")
        base.paste(img, mask=img.convert("RGBA").split()[3])
        img = base
    if img.width > MAX_WIDTH:
        img = img.resize((MAX_WIDTH, round(img.height * MAX_WIDTH / img.width)), Image.LANCZOS)
    img.save(path, optimize=True)


def main() -> None:
    for folder in (Path("docs/figures"), Path("outputs/figures")):
        for path in sorted(folder.glob("*.png")):
            flatten(path)
            print(f"  {path}")


if __name__ == "__main__":
    main()
