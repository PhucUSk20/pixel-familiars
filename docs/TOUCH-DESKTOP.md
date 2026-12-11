# Touch the world and visit the desktop

Version 0.40.0 adds Random visitors and shared social simulation to the local interaction paths. No model requests, prompts, file contents or session records are sent by these interactions. See [Living world](LIVING-WORLD.md) for the implemented scope and eight-direction art pipeline.

## Touch the world

Click or tap a pet, or hold the primary pointer and stroke its body. Rayquaza answers with wind, Kyogre with water, Groudon with embers and a heavier movement, and Deoxys with psychic sparks. Other species use water, fire, wind, psychic, light, electric, ice, leaf or shadow responses. The original sprite remains visible and reacts briefly without changing encounter clocks. Touches use the current body transform and alpha, including mirrored sprites and 50–150% pet sizes.

Tap the water surface to spread ripples. Tap land to raise dust. Empty sky does not create a ground effect. Keyboard: focus the Arena canvas and press Enter or Space to greet a visible pet. The live message describes the response.

## Install and use the desktop companion

From the source checkout:

```powershell
npm.cmd run install:desktop
npm.cmd run package
code --install-extension ./dist/pixel-pet-codex.vsix --force
```

Reload VS Code. In Legendary Arena, hold a visible pet and drag it to any edge of the canvas. After 24 screen pixels of movement, the pet follows your pointer; reaching within 8 pixels of an edge opens the desktop portal automatically. Releasing inside the canvas cancels the drag. Small strokes still pet the body. Alternatively, click **Desktop**, then touch a visible pet. The Desktop label stays visible on narrow panels. A portal opens and the pet travels to the desktop. Repeat for additional pets. Desktop uses up to six recent native body frames, retaining the current form and texture, with separate walking, swimming and flying paths.

Drag a desktop pet into the glowing **Arena** portal near the bottom-right of any display to return that pet. Click the portal or the Arena **Return (n)** button to return all pets. Escape while the overlay has keyboard focus also returns all pets. Closing the companion or VS Code returns ownership to Arena. If desktop startup fails, the pet stays in Arena and an error appears in the scene.

Arena continues while pets are away; modes remain available. A returning pet is restored even if its scripted encounter finished. Random visitors receive a fresh lifetime on return. Rest intentionally pauses the Arena. Desktop pets can greet, play, cast elementary effects and respond to touch; nearby effects can clash. Legacy Auto/Duel signature effects still follow their cinematic timelines.

Desktop windows are transparent and stay above ordinary windows. Only opaque pet areas and the return portal receive pointer input. Other areas pass clicks through to applications below. Ground pets walk the bottom work-area edge; flying pets travel in the upper area. Adjacent displays share roaming paths; pets bounce at outer edges and can be dragged between separated displays. Removing a display relocates its pets to an available screen. Operating-system exclusive fullscreen windows can obscure overlays.

The installer downloads the pinned Electron runtime into `desktop/node_modules` and copies the app to `%LOCALAPPDATA%/PixelFamiliarsDesktop` on Windows, or `~/.local/share/pixel-familiars-desktop` on macOS/Linux. It does not change hooks or Codex trust. An optional **Pixel Pet: Desktop Executable** machine setting can point to a different installation. The VSIX stays separate from the native runtime. The portal currently requires a local VS Code window, not a remote extension host. Windows is the locally tested target; macOS/Linux need platform verification, especially compositor behavior on Wayland.

## Architecture and verification

`world-touch.ts` captures transformed bodies, bounded animation frames, local reactions and portal transitions. `desktop-host.ts` launches a local child process and exchanges a bounded JSONL protocol over a private OS named pipe. Only sprite PNGs, masks and presentation metadata cross that bridge. Acknowledged state controls ownership; process exit returns all pets. There is no listening port.

The Electron main process owns display geometry, motion and drag/drop. Sandboxed, isolated renderers receive only narrow bridge methods; navigation, new windows, network access and permission requests are disabled. Native cursor hit tests use a 32×32 union alpha mask. Very small transparent gaps can therefore be approximated at mask resolution.

```powershell
npm.cmd run typecheck
npm.cmd test
node tools/codex/world-touch-smoke.mjs
npm.cmd run test:desktop
npm.cmd run test:ui
npm.cmd run package
```

Desktop smoke starts the real Electron app with hidden windows, sends a sprite exported by the real Arena, verifies renderers/transparent configuration and the return protocol, and shuts it down. Unit tests cover multi-display movement, disconnection, mirrored alpha masks, drag returns and rejected messages.
