# Legendary Rayquaza designs

Version 0.41.0 adds the supplied `mega-rayquaza-SE-128px.gif` and `mega-rayquaza-SW-128px.gif` artwork to **Legendary · Mega Rayquaza**. It does not replace Arena's cinematic sprites.

Use **Mẫu → Mới/Cũ** in the header to switch designs at any time. The new design starts in SE; **Hướng → SE/SW** selects either actual source view. Direction is disabled for the classic design. Design and direction are stored locally and restored when Legendary is reopened.

Both designs support **Hình gốc**, **Auto**, **Bay lượn**, **Cuộn mình ngủ**, **Gầm mở hàm**, **Dragon Pulse**, **Lướt nhanh** and **Tạm dừng**. Changing design retains the current action and playback state. The new rig follows the new anatomy for the head, jaw, fins, arms, body and tail; Dragon Pulse and roar effects originate from its directional mouth socket. Transitions retain the existing animation timing. These actions are procedural articulation of the supplied two-dimensional artwork, not additional 3D renders or eight-direction assets.

The original mode plays all 160 frames at 50ms per frame in the chosen view. Other actions keep the native GIF motion and add articulation. The importer removes only the exact backdrop RGB `(11,25,37)` and preserves other source colors. Rebuild its two checked-in transparent atlases with Python and Pillow:

```powershell
python tools/codex/import-rayquaza.py
npm.cmd run build
node tools/codex/legendary-design-smoke.mjs
```

The browser test compares all 320 frames against the original GIFs, checks all five actions in both directions, source mode, Auto, pause, transitions, classic compatibility, persisted choices, missing atlases and narrow/wide layouts.
