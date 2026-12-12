"""Build transparent Arena atlases from the six supplied Origin Trio GIFs."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / "docs" / "images"
DESTINATION = ROOT / "extensions" / "codex"
SIZE = 128
COLUMNS = 16

# The two larger skill GIFs have a few distinct backdrop colors. Keep the
# colored spell trails, including those that reach an edge of a frame.
SKILLS = {
    "palkia": ("Palkia_Origin_Spacial_Rend_128px.gif", 76, 50, {(52, 78, 112)}),
    "dialga": ("Dialga\u2019s Roar of Time Animation.gif", 16, 120, {
        (47, 72, 102), (49, 74, 104), (50, 76, 108),
    }),
    "giratina": ("Giratina Shadow Force Animation.gif", 16, 120, {
        (53, 74, 109), (54, 75, 111), (52, 68, 102),
    }),
}


def export(name, filename, frames, duration, backdrop):
    atlas = Image.new("RGBA", (SIZE * COLUMNS, SIZE * ((frames + COLUMNS - 1) // COLUMNS)))
    with Image.open(SOURCES / filename) as gif:
        if gif.n_frames != frames:
            raise ValueError(f"Unexpected frame count in {filename}: {gif.n_frames}")
        for index in range(frames):
            gif.seek(index)
            if gif.info.get("duration") != duration:
                raise ValueError(f"Unexpected frame duration in {filename}, frame {index}")
            frame = gif.convert("RGBA")
            pixels = frame.get_flattened_data() if hasattr(frame, "get_flattened_data") else frame.getdata()
            frame.putdata([pixel if pixel[:3] not in backdrop else (0, 0, 0, 0) for pixel in pixels])
            frame = frame.resize((SIZE, SIZE), Image.Resampling.NEAREST)
            atlas.paste(frame, (index % COLUMNS * SIZE, index // COLUMNS * SIZE))
    atlas.save(DESTINATION / f"{name}-128px-atlas.png", optimize=True)


if __name__ == "__main__":
    for pet, skill in SKILLS.items():
        export(f"origin-{pet}", f"origin-trio-{pet}-origin-128px.gif", 160, 50, {(53, 80, 114)})
        export(f"origin-{pet}-skill", *skill)
