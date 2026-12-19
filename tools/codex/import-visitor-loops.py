"""Pack the supplied 50ms visitor loops using the original atlas transparency key."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
FORMS = ("ho-oh", "lugia", "mega-mewtwo-x", "mega-mewtwo-y",
         "calyrex-ice-rider", "calyrex-shadow-rider", "mega-heatran", "regigigas", "terapagos-stellar")


def pack(form: str) -> None:
    sheet = Image.new("RGBA", (2048, 1280))
    with Image.open(ROOT / "docs/images" / f"{form}-128px.gif") as gif:
        if gif.size != (128, 128) or gif.n_frames != 160:
            raise ValueError(form)
        for i in range(160):
            gif.seek(i)
            frame = gif.convert("RGBA")
            if gif.info.get("duration") != 50 or frame.getpixel((0, 0))[:3] != (53, 80, 114):
                raise ValueError((form, i))
            pixels = frame.get_flattened_data() if hasattr(frame, "get_flattened_data") else frame.getdata()
            frame.putdata([(0, 0, 0, 0) if p[:3] == (53, 80, 114) else p for p in pixels])
            if not frame.getbbox():
                raise ValueError((form, i, "empty frame"))
            sheet.paste(frame, (i % 16 * 128, i // 16 * 128))
    sheet.save(ROOT / "extensions/codex" / f"{form}-128px-atlas.png")


if __name__ == "__main__":
    for name in FORMS:
        pack(name)
