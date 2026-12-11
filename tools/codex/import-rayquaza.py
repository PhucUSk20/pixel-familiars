"""Extract the two supplied Rayquaza loops without changing foreground colors."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
for direction in ("SE", "SW"):
    source = ROOT / "docs" / "images" / f"mega-rayquaza-{direction}-128px.gif"
    with Image.open(source) as gif:
        if gif.size != (128, 128) or gif.n_frames != 160:
            raise ValueError(f"Unexpected source dimensions or frame count: {source}")
        atlas = Image.new("RGBA", (2048, 1280))
        background = gif.convert("RGBA").getpixel((0, 0))[:3]
        for index in range(gif.n_frames):
            gif.seek(index)
            if gif.info.get("duration") != 50:
                raise ValueError(f"Unexpected frame timing: {source}, {index}")
            frame = gif.convert("RGBA")
            pixels = frame.get_flattened_data() if hasattr(frame, "get_flattened_data") else frame.getdata()
            frame.putdata([
                (*pixel[:3], 0 if pixel[:3] == background else pixel[3])
                for pixel in pixels
            ])
            atlas.paste(frame, (index % 16 * 128, index // 16 * 128))
        target = ROOT / "extensions" / "codex" / f"mega-rayquaza-{direction}-128px-atlas.png"
        atlas.save(target)
        print(f"Extracted {direction}: 160 frames, 50ms/frame, background {background}")
