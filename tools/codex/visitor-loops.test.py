"""Validate every foreground pixel in the eight native loops."""
import runpy
from pathlib import Path

from PIL import Image, ImageChops

source = runpy.run_path(str(Path(__file__).with_name("import-visitor-loops.py")))
root = source["ROOT"]
for form in source["FORMS"]:
    with Image.open(root / "extensions/codex" / f"{form}-128px-atlas.png") as sheet, \
            Image.open(root / "docs/images" / f"{form}-128px.gif") as gif:
        assert sheet.size == (2048, 1280)
        frames = set()
        for i in range(160):
            gif.seek(i)
            x, y = i % 16 * 128, i // 16 * 128
            tile = sheet.crop((x, y, x + 128, y + 128))
            restored = Image.new("RGB", tile.size, (53, 80, 114))
            restored.paste(tile, mask=tile.getchannel("A"))
            assert ImageChops.difference(restored, gif.convert("RGB")).getbbox() is None, (form, i)
            assert tile.getpixel((0, 0))[3] == 0
            frames.add(tile.tobytes())
        assert len(frames) > 1
        print(form, len(frames), "distinct frames")
