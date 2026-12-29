# Spark

A living pixel-art island in VS Code, included with **Pixel Familiars**. Watch pets roam, meet and battle while the usage bar keeps your coding limits in view.

<img src="docs/skills/mega-rayquaza/dragon-ascent.webp" width="32%" alt="Mega Rayquaza using Dragon Ascent"> <img src="docs/skills/lugia/aeroblast.webp" width="32%" alt="Lugia using Aeroblast"> <img src="docs/skills/zacian-crowned/behemoth-blade.webp" width="32%" alt="Zacian Crowned using Behemoth Blade">

[Watch all moves](#pet-directory) · [Open Spark](#open-spark) · [Pin the miniplayer](#pin-spark-above-your-work)

![Spark with the shrine, floating gardens and quota bar](docs/images/spark-valley.png)

## Open Spark

1. Install the Pixel Familiars VSIX using **Extensions > Install from VSIX...** in VS Code. The running version is shown beside the title **Spark**; after an update it changes once you run **Developer: Reload Window**.
2. Run **Pixel Familiars: Open Spark** from the Command Palette. Spark opens directly on the island.
3. Click the **paw** beside the usage bar to open **Spark · Pets** in an editor tab.

Spark remembers a single workspace per VS Code profile and extension host storage location. Run **Pixel Familiars: Open Spark** or **Pin Spark Miniplayer** in another window to move it there. Closing the selected workspace leaves Spark off until you reopen it or choose another one. To hide Spark, run **Pixel Familiars: Hide Spark in This Window**. The standard VS Code view menu can change visibility across windows.

## Pin Spark above your work

Click the miniplayer icon beside the usage bar or run **Pixel Familiars: Pin Spark Miniplayer**. On local Windows x64 builds, Spark opens in a borderless WebView2 window above VS Code and other ordinary windows. The default size is 348 × 264 at 100% zoom. The player opens at the current Spark zoom, limited to 60% through 160%. Hover to reveal the drag handle, stats toggle, return arrow and close button. Drag the edges to resize. Mini stays out of Alt+Tab. Use the close button to dismiss it.

The Spark sidebar view disappears when Mini is ready. Closing Mini restores the view. Use the return arrow or **Open Spark** to bring it back into focus. Pet settings carry over, but encounters restart. Other platforms and remote sessions use a floating VS Code editor. Pin it manually from its own title bar. Spark never pins the main editor.

In **Spark · Pets**, use **Show in Spark** to hide Gemini, Codex, Claude or the CPU and RAM graphs. These choices apply to both the sidebar and miniplayer.

**CPU** and **RAM** show system-wide usage on the extension host, sampled every two seconds while Spark is visible. Each graph covers up to one minute. In a remote workspace these readings describe the remote host. Hover for memory details. The orange **✦** figure and line beside each show how much of it Spark itself takes. On macOS and Linux that is the process that draws the island, found a few seconds after Spark opens. On Windows the page measures itself, which is marked with **≈** and reads a little low. The figure is hidden in remote workspaces. On local Windows x64, **Top RAM app** places a small icon in the lower right corner of the island for the process with the largest working set. It refreshes every six seconds. Hover or focus the icon for the top three processes and their PIDs. Shared memory can count in more than one process, so these figures can differ from Task Manager. Disable **Top RAM app** in **Show in Spark** to stop this check.

## Spark 3D (preview)

Click **3D** in the corner of the island, or turn on **3D island** in **Spark · Pets**, to replace the 2D island with a real-time 3D world. The button in the top right corner, or **T**, shows and hides the tools. The walking button, or **P**, puts you on the island yourself, among the pets: cross bridges, climb roofs, ride a pet that is close with **R**, and climb the rocky mountain to pray at its altar with **G**, so circles of magic open in the sky and call a legend. Every legend has left a relic somewhere, such as Zacian's sword in a stone: walk up to one and press **G**, or click it from above, to wake it; **L** lights up the next one to find. It opens in **Lantern Valley**, the 2D island rebuilt in 3D, where pets of all generations come and go. Each generation also has its own map, and pets keep their official relative sizes. The camera stands still like in 2D: drag to turn it, swipe with two fingers to move it, and pinch to zoom. Hold **W** or **S** to travel forward or back and **A** or **D** to move left or right, and press **R** for a slow turn around the spot you are looking at. Click it again to go back. The choice is saved as `pixelPet.spark3d`. Use the generation menu and **⇄** to switch between groups. Pets appear with the GLB models you import; a loading screen shows until they are ready. Without any model, drawn versions of Dialga, Palkia, Giratina, Groudon and Kyogre stand in. Pets transform by themselves and use the moves of the 2D island. Press **G** or click **Evolve** to start a transformation now. Choose **Arena** in the menu for another large map with the landmarks of all nine regions. In the valley and the arena pets fight beam against beam; **X** or **Duel** starts a clash. Where legends such as Dialga and Palkia collide, the land dissolves into stars for a while and then comes back. Festivals, meteor showers and winter auroras come by themselves; **Pixel Familiars: Preview a Spark 3D Festival** shows one now. About every half hour one of seven legends may change the whole Valley for less than a minute: Dialga stops time and runs it backwards, Palkia cuts the island into floating pieces, Giratina hangs a second Valley upside down in the sky, Groudon brings lava, Kyogre a flood, Rayquaza a storm, and Arceus shapes the land anew. Then everything is as it was; **Pixel Familiars: Call a Disaster of the Legends (Spark 3D)** starts one now. About every twenty minutes a ruin of a lost age appears over the Valley for about a minute: the Celestial Gate opens in the clouds, the Court of Judgement weighs the legends on its scales, the Void Tomb strains at nine chains, the Star Observatory turns its rings after the pets, or the World Tree grows out of the lake and sends its roots over the island; **Pixel Familiars: Raise a Ruin of the Lost Age (Spark 3D)** brings one now. **K** folds and unfolds the camera buttons. Double-click a pet or press its number for a close-up with a card about it, and **Esc** to return. **C** or the camera button starts a slow tour: the camera glides over the whole island and turns, without zooming, until you stop it. **V** or the eye button watches one pet, as in an aquarium: **‹** **›** or a tap on another pet changes the pet, and the camera moves on by itself when the pet leaves. Pets spread over the map and come along to wherever you look. Press **F** or click the button with four arrows to let them roam the whole map instead, whether you look there or not; again calls them back into the picture. The choice is saved as `pixelPet.spark3dRoam`. They visit fires, water, shrines, fields and ruins, and each place answers in its own way; tap one to call a pet there. Small spirits, half transparent and glowing, live at fixed homes all over the map. In **Spark · Pets** you choose their style (flames, forest children, foxes, rabbits, sky bells, pilgrims or a mix), how many there are and how large. The four seasons follow the calendar or your choice: blossoms, deep green, red leaves, or snow on ground and roofs with ice on parts of the ponds. They fish, plant and harvest rice, make campfires, fly kites, stack stones, sweep, skate, pray, row boats, cross bridges, let paper lanterns fly build snowmen in winter and take a cloud boat to the floating islands (tap one to see what it is doing), and fireflies, butterflies, koi, frogs and birds live on the island too. Every pet has an aura from its own story, whose scenes take turns; **Pet aura (3D)** in **Spark · Pets** sets how strong it is. **M** toggles all audio including the bell. Pick a [listening mode](docs/SPARK-3D.md#sound) in **Spark · Pets**. Press **0** to reset the view. Turn on **See through scenery (3D)** in **Spark · Pets** to see pets behind trees and buildings. Click a pet to hear it roar. Legends bring their own weather, from Kyogre's rain to Groudon's harsh sun. They also know each other: rivals come back for a defeat, friends shield each other, and it is all remembered when VS Code closes. On rare days one of [seven signs](docs/SPARK-3D.md#rare-signs-in-the-sky) comes over the sky, from a rain of soul stars to the last day of the Valley. The island also follows your work: light gathers while Codex or Claude is busy, pets roar when your checks pass, and clouds gather when one fails. When Codex or Claude has finished a task, circles of magic open above the altar, a legend is born in the middle of them, and the wave of its arrival rings the temple bell; when you send a prompt, it answers once in blue. Adjust work reactions and bell notifications separately in **Spark · Pets**. Pet size, the usage bar and the choice of pets work as before; Skills apply only to 2D.

It draws with WebGL2 and loads no sprite sheets in 3D mode. A computer that cannot run it keeps the 2D island. See [how it works](docs/SPARK-3D.md).

Pull the upper edge of the usage bar up to open a drawer with the details, and scroll in it when it is small. For Claude and Codex it shows what fills the context, how much is free, what comes from the cache and when each limit starts again; for Claude also where the context was last compacted (the white mark). The total is exact. The parts of Claude's context are estimated from the length of each piece in the local session log, because the log does not count them one by one. The last card compares the whole computer with Spark and with the graphics process that VS Code shares among all its windows. Double-click the edge to open the drawer as far as it needs, or to close it.

The usage can also stand on the **right** of the island, which suits a wide and low panel. Click the panel icon beside FPS, or choose **Position** in **Spark · Pets** (`pixelPet.spark3dStatsPosition`: `bottom`, `right` or `auto`). Pull its inner edge left or right to change the width: the figures come first and the details above follow under them, with more columns the wider it is. Double-click the edge to switch between narrow and wide, or use the arrow keys. The width is remembered. The button beside **Context** moves it to the right of the usage, with one panel for Claude and one for Codex, and back (`pixelPet.spark3dContextPlace`: `under` or `beside`). They stand side by side where there is room and one above the other elsewhere, and every edge between two panels can be pulled. This needs 536 pixels and leaves the island at least 240. **Usage size** and **Context size** in **Spark · Pets** set the letters of the two parts from 80% to 160%, in both positions. The island always keeps at least 300 pixels, so a panel narrower than 448 pixels shows the usage below. Only numbers and the model name reach the page, never the text of a conversation.

## Choose your pets

Search by name or browse by generation. Click a pet to toggle all its forms. A filled dot means it can visit. **Show all** restores the roster. Set pet size from **25% to 250%** in 5% steps, or click the percentage to reset.

![Pet settings with size, search and generation groups](docs/images/spark-pets.png)

Open **Skills**, select a form and search by move, type or tag. Use **Preview** to see the attack, **Only** to keep a single move or **Enable all** to restore that form. Changes save automatically.

## Battle details

See [move references](docs/STRIKES.md) for the sources behind the attacks and the parts animated specifically for Spark.

Choose **Arceus** under **Skills** to set its Plate. [Judgment](https://pokemondb.net/move/judgment) changes color and type. The default is Normal. The choice carries over to Mini.

In Spark, [Slow Start](https://bulbapedia.bulbagarden.net/wiki/Slow_Start) lasts five three-second intervals per visit. Watch the five lights under Regigigas. It moves at half speed and its physical attacks have half strength until the last light fills.

Wide Guard gives Zamazenta a brief chance to block one hit and counter with an enabled move. Hoopa can return an incoming shot through a ring after Hyperspace Fury. These are Spark battle effects. The preview dummy shows individual attacks.

Watch the lake during Ice Beam and Origin Pulse. Sacred Fire lights the trees, Thunder flashes across the valley, Precipice Blades cracks the ground and Dragon Ascent stirs grass and petals.

## Pet directory

47 forms across 9 generations with 88 distinct selectable moves. Each preview shows the featured finisher in Spark. Expand **More moves** below any pet to watch its other skills. **Bold** names mark signature moves. See the [full skill catalog](docs/SPARK-SKILLS.md) for the six move labels and sources.

[Gen 1](#gen-1) · [Gen 2](#gen-2) · [Gen 3](#gen-3) · [Gen 4](#gen-4) · [Gen 5](#gen-5) · [Gen 6](#gen-6) · [Gen 7](#gen-7) · [Gen 8](#gen-8) · [Gen 9](#gen-9)

### Gen 1

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/mega-mewtwo-x/psystrike.webp" width="330" alt="Mega Mewtwo X using Psystrike"></td>
<td valign="top"><strong>Mega Mewtwo X</strong><br>Psystrike &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Psystrike (Anime)</strong> &middot; Drain Punch &middot; Psycho Cut &middot; Brick Break &middot; Ice Punch &middot; Aura Sphere</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (6)</summary><table>
<tr><td><strong>Psystrike (Anime)</strong><br><img src="docs/skills/mega-mewtwo-x/psystrike-anime.webp" width="310" alt="Mega Mewtwo X using Psystrike (Anime)"></td><td>Drain Punch<br><img src="docs/skills/mega-mewtwo-x/drain-punch.webp" width="310" alt="Mega Mewtwo X using Drain Punch"></td></tr>
<tr><td>Psycho Cut<br><img src="docs/skills/mega-mewtwo-x/psycho-cut.webp" width="310" alt="Mega Mewtwo X using Psycho Cut"></td><td>Brick Break<br><img src="docs/skills/mega-mewtwo-x/brick-break.webp" width="310" alt="Mega Mewtwo X using Brick Break"></td></tr>
<tr><td>Ice Punch<br><img src="docs/skills/mega-mewtwo-x/ice-punch.webp" width="310" alt="Mega Mewtwo X using Ice Punch"></td><td>Aura Sphere<br><img src="docs/skills/mega-mewtwo-x/aura-sphere.webp" width="310" alt="Mega Mewtwo X using Aura Sphere"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/mega-mewtwo-y/psystrike.webp" width="330" alt="Mega Mewtwo Y using Psystrike"></td>
<td valign="top"><strong>Mega Mewtwo Y</strong><br>Psystrike &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟦 Anime 🟩 Game</em>
<p><strong>Psystrike (Anime)</strong> &middot; Psychic &middot; Psyshock &middot; Aura Sphere &middot; Shadow Ball &middot; Ice Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (6)</summary><table>
<tr><td><strong>Psystrike (Anime)</strong><br><img src="docs/skills/mega-mewtwo-y/psystrike-anime.webp" width="310" alt="Mega Mewtwo Y using Psystrike (Anime)"></td><td>Psychic<br><img src="docs/skills/mega-mewtwo-y/psychic.webp" width="310" alt="Mega Mewtwo Y using Psychic"></td></tr>
<tr><td>Psyshock<br><img src="docs/skills/mega-mewtwo-y/psyshock.webp" width="310" alt="Mega Mewtwo Y using Psyshock"></td><td>Aura Sphere<br><img src="docs/skills/mega-mewtwo-y/aura-sphere.webp" width="310" alt="Mega Mewtwo Y using Aura Sphere"></td></tr>
<tr><td>Shadow Ball<br><img src="docs/skills/mega-mewtwo-y/shadow-ball.webp" width="310" alt="Mega Mewtwo Y using Shadow Ball"></td><td>Ice Beam<br><img src="docs/skills/mega-mewtwo-y/ice-beam.webp" width="310" alt="Mega Mewtwo Y using Ice Beam"></td></tr>
</table></details>
</td></tr>
</table>

### Gen 2

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/ho-oh/sacred-fire.webp" width="330" alt="Ho Oh using Sacred Fire"></td>
<td valign="top"><strong>Ho Oh</strong><br>Sacred Fire &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p>Fire Blast &middot; Flamethrower</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Fire Blast<br><img src="docs/skills/ho-oh/fire-blast.webp" width="310" alt="Ho Oh using Fire Blast"></td><td>Flamethrower<br><img src="docs/skills/ho-oh/flamethrower.webp" width="310" alt="Ho Oh using Flamethrower"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/lugia/aeroblast.webp" width="330" alt="Lugia using Aeroblast"></td>
<td valign="top"><strong>Lugia</strong><br>Aeroblast &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Aeroblast (Anime)</strong> &middot; Hydro Pump &middot; Blizzard</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td><strong>Aeroblast (Anime)</strong><br><img src="docs/skills/lugia/aeroblast-anime.webp" width="310" alt="Lugia using Aeroblast (Anime)"></td><td>Hydro Pump<br><img src="docs/skills/lugia/hydro-pump.webp" width="310" alt="Lugia using Hydro Pump"></td></tr>
<tr><td>Blizzard<br><img src="docs/skills/lugia/blizzard.webp" width="310" alt="Lugia using Blizzard"></td></tr>
</table></details>
</td></tr>
</table>

### Gen 3

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/mega-rayquaza/dragon-ascent.webp" width="330" alt="Mega Rayquaza using Dragon Ascent"></td>
<td valign="top"><strong>Mega Rayquaza</strong><br>Dragon Ascent &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟦 Anime 🟩 Game</em>
<p>Extreme Speed &middot; Dragon Pulse &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Extreme Speed<br><img src="docs/skills/mega-rayquaza/extreme-speed.webp" width="310" alt="Mega Rayquaza using Extreme Speed"></td><td>Dragon Pulse<br><img src="docs/skills/mega-rayquaza/dragon-pulse.webp" width="310" alt="Mega Rayquaza using Dragon Pulse"></td></tr>
<tr><td>Hyper Beam<br><img src="docs/skills/mega-rayquaza/hyper-beam.webp" width="310" alt="Mega Rayquaza using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/primal-groudon/precipice-blades.webp" width="330" alt="Primal Groudon using Precipice Blades"></td>
<td valign="top"><strong>Primal Groudon</strong><br>Precipice Blades &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Earth Power &middot; Fire Blast &middot; Flamethrower</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Earth Power<br><img src="docs/skills/primal-groudon/earth-power.webp" width="310" alt="Primal Groudon using Earth Power"></td><td>Fire Blast<br><img src="docs/skills/primal-groudon/fire-blast.webp" width="310" alt="Primal Groudon using Fire Blast"></td></tr>
<tr><td>Flamethrower<br><img src="docs/skills/primal-groudon/flamethrower.webp" width="310" alt="Primal Groudon using Flamethrower"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/primal-kyogre/origin-pulse.webp" width="330" alt="Primal Kyogre using Origin Pulse"></td>
<td valign="top"><strong>Primal Kyogre</strong><br>Origin Pulse &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟦 Anime 🟩 Game</em>
<p>Hydro Pump &middot; Blizzard &middot; Thunder</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Hydro Pump<br><img src="docs/skills/primal-kyogre/hydro-pump.webp" width="310" alt="Primal Kyogre using Hydro Pump"></td><td>Blizzard<br><img src="docs/skills/primal-kyogre/blizzard.webp" width="310" alt="Primal Kyogre using Blizzard"></td></tr>
<tr><td>Thunder<br><img src="docs/skills/primal-kyogre/thunder.webp" width="310" alt="Primal Kyogre using Thunder"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/deoxys-normal/psycho-boost.webp" width="330" alt="Deoxys Normal using Psycho Boost"></td>
<td valign="top"><strong>Deoxys Normal</strong><br>Psycho Boost &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p>Shadow Ball &middot; Ice Beam &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Shadow Ball<br><img src="docs/skills/deoxys-normal/shadow-ball.webp" width="310" alt="Deoxys Normal using Shadow Ball"></td><td>Ice Beam<br><img src="docs/skills/deoxys-normal/ice-beam.webp" width="310" alt="Deoxys Normal using Ice Beam"></td></tr>
<tr><td>Hyper Beam<br><img src="docs/skills/deoxys-normal/hyper-beam.webp" width="310" alt="Deoxys Normal using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/deoxys-attack/psycho-boost.webp" width="330" alt="Deoxys Attack using Psycho Boost"></td>
<td valign="top"><strong>Deoxys Attack</strong><br>Psycho Boost &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p>Shadow Ball &middot; Ice Beam &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Shadow Ball<br><img src="docs/skills/deoxys-attack/shadow-ball.webp" width="310" alt="Deoxys Attack using Shadow Ball"></td><td>Ice Beam<br><img src="docs/skills/deoxys-attack/ice-beam.webp" width="310" alt="Deoxys Attack using Ice Beam"></td></tr>
<tr><td>Hyper Beam<br><img src="docs/skills/deoxys-attack/hyper-beam.webp" width="310" alt="Deoxys Attack using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/deoxys-defense/psycho-boost.webp" width="330" alt="Deoxys Defense using Psycho Boost"></td>
<td valign="top"><strong>Deoxys Defense</strong><br>Psycho Boost &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p>Shadow Ball &middot; Ice Beam &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Shadow Ball<br><img src="docs/skills/deoxys-defense/shadow-ball.webp" width="310" alt="Deoxys Defense using Shadow Ball"></td><td>Ice Beam<br><img src="docs/skills/deoxys-defense/ice-beam.webp" width="310" alt="Deoxys Defense using Ice Beam"></td></tr>
<tr><td>Hyper Beam<br><img src="docs/skills/deoxys-defense/hyper-beam.webp" width="310" alt="Deoxys Defense using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/deoxys-speed/psycho-boost.webp" width="330" alt="Deoxys Speed using Psycho Boost"></td>
<td valign="top"><strong>Deoxys Speed</strong><br>Psycho Boost &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p>Shadow Ball &middot; Ice Beam &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Shadow Ball<br><img src="docs/skills/deoxys-speed/shadow-ball.webp" width="310" alt="Deoxys Speed using Shadow Ball"></td><td>Ice Beam<br><img src="docs/skills/deoxys-speed/ice-beam.webp" width="310" alt="Deoxys Speed using Ice Beam"></td></tr>
<tr><td>Hyper Beam<br><img src="docs/skills/deoxys-speed/hyper-beam.webp" width="310" alt="Deoxys Speed using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/mega-latias/mist-ball.webp" width="330" alt="Mega Latias using Mist Ball"></td>
<td valign="top"><strong>Mega Latias</strong><br>Mist Ball &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Dragon Pulse &middot; Ice Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Dragon Pulse<br><img src="docs/skills/mega-latias/dragon-pulse.webp" width="310" alt="Mega Latias using Dragon Pulse"></td><td>Ice Beam<br><img src="docs/skills/mega-latias/ice-beam.webp" width="310" alt="Mega Latias using Ice Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/mega-latios/luster-purge.webp" width="330" alt="Mega Latios using Luster Purge"></td>
<td valign="top"><strong>Mega Latios</strong><br>Luster Purge &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Dragon Pulse &middot; Ice Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Dragon Pulse<br><img src="docs/skills/mega-latios/dragon-pulse.webp" width="310" alt="Mega Latios using Dragon Pulse"></td><td>Ice Beam<br><img src="docs/skills/mega-latios/ice-beam.webp" width="310" alt="Mega Latios using Ice Beam"></td></tr>
</table></details>
</td></tr>
</table>

### Gen 4

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/arceus/judgment.webp" width="330" alt="Arceus using Judgment"></td>
<td valign="top"><strong>Arceus</strong><br>Judgment &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟦 Anime 🟩 Game</em>
<p>Hyper Beam &middot; Blizzard &middot; Thunder</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Hyper Beam<br><img src="docs/skills/arceus/hyper-beam.webp" width="310" alt="Arceus using Hyper Beam"></td><td>Blizzard<br><img src="docs/skills/arceus/blizzard.webp" width="310" alt="Arceus using Blizzard"></td></tr>
<tr><td>Thunder<br><img src="docs/skills/arceus/thunder.webp" width="310" alt="Arceus using Thunder"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/dialga/roar-of-time.webp" width="330" alt="Dialga using Roar of Time"></td>
<td valign="top"><strong>Dialga</strong><br>Roar of Time &middot; <em> 🟨 Ultimate 🟪 Signature 🟦 Anime 🟩 Game ⬜ Shared</em>
<p>Flash Cannon &middot; Dragon Pulse &middot; Aura Sphere</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Flash Cannon<br><img src="docs/skills/dialga/flash-cannon.webp" width="310" alt="Dialga using Flash Cannon"></td><td>Dragon Pulse<br><img src="docs/skills/dialga/dragon-pulse.webp" width="310" alt="Dialga using Dragon Pulse"></td></tr>
<tr><td>Aura Sphere<br><img src="docs/skills/dialga/aura-sphere.webp" width="310" alt="Dialga using Aura Sphere"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/dialga-origin/roar-of-time.webp" width="330" alt="Dialga Origin using Roar of Time"></td>
<td valign="top"><strong>Dialga Origin</strong><br>Roar of Time &middot; <em> 🟨 Ultimate 🟪 Signature 🟦 Anime 🟩 Game ⬜ Shared</em>
<p>Flash Cannon &middot; Dragon Pulse &middot; Aura Sphere</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Flash Cannon<br><img src="docs/skills/dialga-origin/flash-cannon.webp" width="310" alt="Dialga Origin using Flash Cannon"></td><td>Dragon Pulse<br><img src="docs/skills/dialga-origin/dragon-pulse.webp" width="310" alt="Dialga Origin using Dragon Pulse"></td></tr>
<tr><td>Aura Sphere<br><img src="docs/skills/dialga-origin/aura-sphere.webp" width="310" alt="Dialga Origin using Aura Sphere"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/giratina/shadow-force.webp" width="330" alt="Giratina using Shadow Force"></td>
<td valign="top"><strong>Giratina</strong><br>Shadow Force &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟦 Anime 🟩 Game</em>
<p>Shadow Claw &middot; Dragon Pulse &middot; Earthquake &middot; Shadow Ball</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (4)</summary><table>
<tr><td>Shadow Claw<br><img src="docs/skills/giratina/shadow-claw.webp" width="310" alt="Giratina using Shadow Claw"></td><td>Dragon Pulse<br><img src="docs/skills/giratina/dragon-pulse.webp" width="310" alt="Giratina using Dragon Pulse"></td></tr>
<tr><td>Earthquake<br><img src="docs/skills/giratina/earthquake.webp" width="310" alt="Giratina using Earthquake"></td><td>Shadow Ball<br><img src="docs/skills/giratina/shadow-ball.webp" width="310" alt="Giratina using Shadow Ball"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/giratina-origin/shadow-force.webp" width="330" alt="Giratina Origin using Shadow Force"></td>
<td valign="top"><strong>Giratina Origin</strong><br>Shadow Force &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟦 Anime 🟩 Game</em>
<p>Phantom Force &middot; Shadow Sneak &middot; Aura Sphere &middot; Shadow Ball &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (5)</summary><table>
<tr><td>Phantom Force<br><img src="docs/skills/giratina-origin/phantom-force.webp" width="310" alt="Giratina Origin using Phantom Force"></td><td>Shadow Sneak<br><img src="docs/skills/giratina-origin/shadow-sneak.webp" width="310" alt="Giratina Origin using Shadow Sneak"></td></tr>
<tr><td>Aura Sphere<br><img src="docs/skills/giratina-origin/aura-sphere.webp" width="310" alt="Giratina Origin using Aura Sphere"></td><td>Shadow Ball<br><img src="docs/skills/giratina-origin/shadow-ball.webp" width="310" alt="Giratina Origin using Shadow Ball"></td></tr>
<tr><td>Dragon Pulse<br><img src="docs/skills/giratina-origin/dragon-pulse.webp" width="310" alt="Giratina Origin using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/palkia/spacial-rend.webp" width="330" alt="Palkia using Spacial Rend"></td>
<td valign="top"><strong>Palkia</strong><br>Spacial Rend &middot; <em> 🟨 Ultimate 🟪 Signature 🟦 Anime 🟩 Game ⬜ Shared</em>
<p>Hydro Pump &middot; Aura Sphere &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Hydro Pump<br><img src="docs/skills/palkia/hydro-pump.webp" width="310" alt="Palkia using Hydro Pump"></td><td>Aura Sphere<br><img src="docs/skills/palkia/aura-sphere.webp" width="310" alt="Palkia using Aura Sphere"></td></tr>
<tr><td>Dragon Pulse<br><img src="docs/skills/palkia/dragon-pulse.webp" width="310" alt="Palkia using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/palkia-origin/spacial-rend.webp" width="330" alt="Palkia Origin using Spacial Rend"></td>
<td valign="top"><strong>Palkia Origin</strong><br>Spacial Rend &middot; <em> 🟨 Ultimate 🟪 Signature 🟦 Anime 🟩 Game ⬜ Shared</em>
<p>Hydro Pump &middot; Aura Sphere &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Hydro Pump<br><img src="docs/skills/palkia-origin/hydro-pump.webp" width="310" alt="Palkia Origin using Hydro Pump"></td><td>Aura Sphere<br><img src="docs/skills/palkia-origin/aura-sphere.webp" width="310" alt="Palkia Origin using Aura Sphere"></td></tr>
<tr><td>Dragon Pulse<br><img src="docs/skills/palkia-origin/dragon-pulse.webp" width="310" alt="Palkia Origin using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/regigigas/crush-grip.webp" width="330" alt="Regigigas using Crush Grip"></td>
<td valign="top"><strong>Regigigas</strong><br>Crush Grip &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟦 Anime 🟩 Game</em>
<p>Giga Impact &middot; Hammer Arm &middot; Heavy Slam &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (4)</summary><table>
<tr><td>Giga Impact<br><img src="docs/skills/regigigas/giga-impact.webp" width="310" alt="Regigigas using Giga Impact"></td><td>Hammer Arm<br><img src="docs/skills/regigigas/hammer-arm.webp" width="310" alt="Regigigas using Hammer Arm"></td></tr>
<tr><td>Heavy Slam<br><img src="docs/skills/regigigas/heavy-slam.webp" width="310" alt="Regigigas using Heavy Slam"></td><td>Hyper Beam<br><img src="docs/skills/regigigas/hyper-beam.webp" width="310" alt="Regigigas using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/mega-heatran/magma-storm.webp" width="330" alt="Mega Heatran using Magma Storm"></td>
<td valign="top"><strong>Mega Heatran</strong><br>Magma Storm &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Earth Power &middot; Flash Cannon &middot; Flamethrower</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Earth Power<br><img src="docs/skills/mega-heatran/earth-power.webp" width="310" alt="Mega Heatran using Earth Power"></td><td>Flash Cannon<br><img src="docs/skills/mega-heatran/flash-cannon.webp" width="310" alt="Mega Heatran using Flash Cannon"></td></tr>
<tr><td>Flamethrower<br><img src="docs/skills/mega-heatran/flamethrower.webp" width="310" alt="Mega Heatran using Flamethrower"></td></tr>
</table></details>
</td></tr>
</table>

### Gen 5

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/reshiram/blue-flare.webp" width="330" alt="Reshiram using Blue Flare"></td>
<td valign="top"><strong>Reshiram</strong><br>Blue Flare &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p><strong>Fusion Flare</strong> &middot; Dragon Pulse &middot; Flamethrower</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td><strong>Fusion Flare</strong><br><img src="docs/skills/reshiram/fusion-flare.webp" width="310" alt="Reshiram using Fusion Flare"></td><td>Dragon Pulse<br><img src="docs/skills/reshiram/dragon-pulse.webp" width="310" alt="Reshiram using Dragon Pulse"></td></tr>
<tr><td>Flamethrower<br><img src="docs/skills/reshiram/flamethrower.webp" width="310" alt="Reshiram using Flamethrower"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/zekrom/bolt-strike.webp" width="330" alt="Zekrom using Bolt Strike"></td>
<td valign="top"><strong>Zekrom</strong><br>Bolt Strike &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p><strong>Fusion Bolt</strong> &middot; Thunder &middot; Thunderbolt</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td><strong>Fusion Bolt</strong><br><img src="docs/skills/zekrom/fusion-bolt.webp" width="310" alt="Zekrom using Fusion Bolt"></td><td>Thunder<br><img src="docs/skills/zekrom/thunder.webp" width="310" alt="Zekrom using Thunder"></td></tr>
<tr><td>Thunderbolt<br><img src="docs/skills/zekrom/thunderbolt.webp" width="310" alt="Zekrom using Thunderbolt"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/kyurem/glaciate.webp" width="330" alt="Kyurem using Glaciate"></td>
<td valign="top"><strong>Kyurem</strong><br>Glaciate &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p>Ice Beam &middot; Blizzard &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Ice Beam<br><img src="docs/skills/kyurem/ice-beam.webp" width="310" alt="Kyurem using Ice Beam"></td><td>Blizzard<br><img src="docs/skills/kyurem/blizzard.webp" width="310" alt="Kyurem using Blizzard"></td></tr>
<tr><td>Dragon Pulse<br><img src="docs/skills/kyurem/dragon-pulse.webp" width="310" alt="Kyurem using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/kyurem-white/ice-burn.webp" width="330" alt="Kyurem White using Ice Burn"></td>
<td valign="top"><strong>Kyurem White</strong><br>Ice Burn &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Ice Burn (Anime)</strong> &middot; <strong>Fusion Flare</strong> &middot; Ice Beam &middot; Blizzard &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (5)</summary><table>
<tr><td><strong>Ice Burn (Anime)</strong><br><img src="docs/skills/kyurem-white/ice-burn-anime.webp" width="310" alt="Kyurem White using Ice Burn (Anime)"></td><td><strong>Fusion Flare</strong><br><img src="docs/skills/kyurem-white/fusion-flare.webp" width="310" alt="Kyurem White using Fusion Flare"></td></tr>
<tr><td>Ice Beam<br><img src="docs/skills/kyurem-white/ice-beam.webp" width="310" alt="Kyurem White using Ice Beam"></td><td>Blizzard<br><img src="docs/skills/kyurem-white/blizzard.webp" width="310" alt="Kyurem White using Blizzard"></td></tr>
<tr><td>Dragon Pulse<br><img src="docs/skills/kyurem-white/dragon-pulse.webp" width="310" alt="Kyurem White using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/kyurem-black/freeze-shock.webp" width="330" alt="Kyurem Black using Freeze Shock"></td>
<td valign="top"><strong>Kyurem Black</strong><br>Freeze Shock &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Freeze Shock (Anime)</strong> &middot; <strong>Fusion Bolt</strong> &middot; Ice Beam &middot; Blizzard &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (5)</summary><table>
<tr><td><strong>Freeze Shock (Anime)</strong><br><img src="docs/skills/kyurem-black/freeze-shock-anime.webp" width="310" alt="Kyurem Black using Freeze Shock (Anime)"></td><td><strong>Fusion Bolt</strong><br><img src="docs/skills/kyurem-black/fusion-bolt.webp" width="310" alt="Kyurem Black using Fusion Bolt"></td></tr>
<tr><td>Ice Beam<br><img src="docs/skills/kyurem-black/ice-beam.webp" width="310" alt="Kyurem Black using Ice Beam"></td><td>Blizzard<br><img src="docs/skills/kyurem-black/blizzard.webp" width="310" alt="Kyurem Black using Blizzard"></td></tr>
<tr><td>Dragon Pulse<br><img src="docs/skills/kyurem-black/dragon-pulse.webp" width="310" alt="Kyurem Black using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
</table>

### Gen 6

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/xerneas/geomancy.webp" width="330" alt="Xerneas using Geomancy"></td>
<td valign="top"><strong>Xerneas</strong><br>Geomancy &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Moonblast &middot; Thunderbolt &middot; Aurora Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td>Moonblast<br><img src="docs/skills/xerneas/moonblast.webp" width="310" alt="Xerneas using Moonblast"></td><td>Thunderbolt<br><img src="docs/skills/xerneas/thunderbolt.webp" width="310" alt="Xerneas using Thunderbolt"></td></tr>
<tr><td>Aurora Beam<br><img src="docs/skills/xerneas/aurora-beam.webp" width="310" alt="Xerneas using Aurora Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/yveltal/oblivion-wing.webp" width="330" alt="Yveltal using Oblivion Wing"></td>
<td valign="top"><strong>Yveltal</strong><br>Oblivion Wing &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Shadow Ball &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Shadow Ball<br><img src="docs/skills/yveltal/shadow-ball.webp" width="310" alt="Yveltal using Shadow Ball"></td><td>Hyper Beam<br><img src="docs/skills/yveltal/hyper-beam.webp" width="310" alt="Yveltal using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/hoopa-unbound/hyperspace-fury.webp" width="330" alt="Hoopa Unbound using Hyperspace Fury"></td>
<td valign="top"><strong>Hoopa Unbound</strong><br>Hyperspace Fury &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Phantom Force &middot; Dark Pulse &middot; Shadow Ball &middot; Thunderbolt</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (4)</summary><table>
<tr><td>Phantom Force<br><img src="docs/skills/hoopa-unbound/phantom-force.webp" width="310" alt="Hoopa Unbound using Phantom Force"></td><td>Dark Pulse<br><img src="docs/skills/hoopa-unbound/dark-pulse.webp" width="310" alt="Hoopa Unbound using Dark Pulse"></td></tr>
<tr><td>Shadow Ball<br><img src="docs/skills/hoopa-unbound/shadow-ball.webp" width="310" alt="Hoopa Unbound using Shadow Ball"></td><td>Thunderbolt<br><img src="docs/skills/hoopa-unbound/thunderbolt.webp" width="310" alt="Hoopa Unbound using Thunderbolt"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/zygarde-complete/core-enforcer.webp" width="330" alt="Zygarde Complete using Core Enforcer"></td>
<td valign="top"><strong>Zygarde Complete</strong><br>Core Enforcer &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Thousand Arrows</strong> &middot; <strong>Thousand Waves</strong> &middot; <strong>Land’s Wrath</strong> &middot; Dragon Pulse &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (5)</summary><table>
<tr><td><strong>Thousand Arrows</strong><br><img src="docs/skills/zygarde-complete/thousand-arrows.webp" width="310" alt="Zygarde Complete using Thousand Arrows"></td><td><strong>Thousand Waves</strong><br><img src="docs/skills/zygarde-complete/thousand-waves.webp" width="310" alt="Zygarde Complete using Thousand Waves"></td></tr>
<tr><td><strong>Land’s Wrath</strong><br><img src="docs/skills/zygarde-complete/land-s-wrath.webp" width="310" alt="Zygarde Complete using Land’s Wrath"></td><td>Dragon Pulse<br><img src="docs/skills/zygarde-complete/dragon-pulse.webp" width="310" alt="Zygarde Complete using Dragon Pulse"></td></tr>
<tr><td>Hyper Beam<br><img src="docs/skills/zygarde-complete/hyper-beam.webp" width="310" alt="Zygarde Complete using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/mega-zygarde-complete/nihil-light.webp" width="330" alt="Mega Zygarde Complete using Nihil Light"></td>
<td valign="top"><strong>Mega Zygarde Complete</strong><br>Nihil Light &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Thousand Arrows</strong> &middot; <strong>Thousand Waves</strong> &middot; <strong>Land’s Wrath</strong> &middot; Dragon Pulse &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (5)</summary><table>
<tr><td><strong>Thousand Arrows</strong><br><img src="docs/skills/mega-zygarde-complete/thousand-arrows.webp" width="310" alt="Mega Zygarde Complete using Thousand Arrows"></td><td><strong>Thousand Waves</strong><br><img src="docs/skills/mega-zygarde-complete/thousand-waves.webp" width="310" alt="Mega Zygarde Complete using Thousand Waves"></td></tr>
<tr><td><strong>Land’s Wrath</strong><br><img src="docs/skills/mega-zygarde-complete/land-s-wrath.webp" width="310" alt="Mega Zygarde Complete using Land’s Wrath"></td><td>Dragon Pulse<br><img src="docs/skills/mega-zygarde-complete/dragon-pulse.webp" width="310" alt="Mega Zygarde Complete using Dragon Pulse"></td></tr>
<tr><td>Hyper Beam<br><img src="docs/skills/mega-zygarde-complete/hyper-beam.webp" width="310" alt="Mega Zygarde Complete using Hyper Beam"></td></tr>
</table></details>
</td></tr>
</table>

### Gen 7

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/lunala/moongeist-beam.webp" width="330" alt="Lunala using Moongeist Beam"></td>
<td valign="top"><strong>Lunala</strong><br>Moongeist Beam &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p>Shadow Ball &middot; Ice Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Shadow Ball<br><img src="docs/skills/lunala/shadow-ball.webp" width="310" alt="Lunala using Shadow Ball"></td><td>Ice Beam<br><img src="docs/skills/lunala/ice-beam.webp" width="310" alt="Lunala using Ice Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/solgaleo/sunsteel-strike.webp" width="330" alt="Solgaleo using Sunsteel Strike"></td>
<td valign="top"><strong>Solgaleo</strong><br>Sunsteel Strike &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p>Flash Cannon &middot; Flamethrower</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Flash Cannon<br><img src="docs/skills/solgaleo/flash-cannon.webp" width="310" alt="Solgaleo using Flash Cannon"></td><td>Flamethrower<br><img src="docs/skills/solgaleo/flamethrower.webp" width="310" alt="Solgaleo using Flamethrower"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/necrozma-normal/prismatic-laser.webp" width="330" alt="Necrozma Normal using Prismatic Laser"></td>
<td valign="top"><strong>Necrozma Normal</strong><br>Prismatic Laser &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Photon Geyser</strong> &middot; Flash Cannon &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td><strong>Photon Geyser</strong><br><img src="docs/skills/necrozma-normal/photon-geyser.webp" width="310" alt="Necrozma Normal using Photon Geyser"></td><td>Flash Cannon<br><img src="docs/skills/necrozma-normal/flash-cannon.webp" width="310" alt="Necrozma Normal using Flash Cannon"></td></tr>
<tr><td>Dragon Pulse<br><img src="docs/skills/necrozma-normal/dragon-pulse.webp" width="310" alt="Necrozma Normal using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/necrozma-dawn/moongeist-beam.webp" width="330" alt="Necrozma Dawn using Moongeist Beam"></td>
<td valign="top"><strong>Necrozma Dawn</strong><br>Moongeist Beam &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p><strong>Photon Geyser</strong> &middot; <strong>Prismatic Laser</strong> &middot; Flash Cannon &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (4)</summary><table>
<tr><td><strong>Photon Geyser</strong><br><img src="docs/skills/necrozma-dawn/photon-geyser.webp" width="310" alt="Necrozma Dawn using Photon Geyser"></td><td><strong>Prismatic Laser</strong><br><img src="docs/skills/necrozma-dawn/prismatic-laser.webp" width="310" alt="Necrozma Dawn using Prismatic Laser"></td></tr>
<tr><td>Flash Cannon<br><img src="docs/skills/necrozma-dawn/flash-cannon.webp" width="310" alt="Necrozma Dawn using Flash Cannon"></td><td>Dragon Pulse<br><img src="docs/skills/necrozma-dawn/dragon-pulse.webp" width="310" alt="Necrozma Dawn using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/necrozma-dusk/sunsteel-strike.webp" width="330" alt="Necrozma Dusk using Sunsteel Strike"></td>
<td valign="top"><strong>Necrozma Dusk</strong><br>Sunsteel Strike &middot; <em> 🟨 Ultimate 🟪 Signature 🟩 Game ⬜ Shared</em>
<p><strong>Photon Geyser</strong> &middot; <strong>Prismatic Laser</strong> &middot; Flash Cannon &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (4)</summary><table>
<tr><td><strong>Photon Geyser</strong><br><img src="docs/skills/necrozma-dusk/photon-geyser.webp" width="310" alt="Necrozma Dusk using Photon Geyser"></td><td><strong>Prismatic Laser</strong><br><img src="docs/skills/necrozma-dusk/prismatic-laser.webp" width="310" alt="Necrozma Dusk using Prismatic Laser"></td></tr>
<tr><td>Flash Cannon<br><img src="docs/skills/necrozma-dusk/flash-cannon.webp" width="310" alt="Necrozma Dusk using Flash Cannon"></td><td>Dragon Pulse<br><img src="docs/skills/necrozma-dusk/dragon-pulse.webp" width="310" alt="Necrozma Dusk using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/necrozma-ultra/light-that-burns-the-sky.webp" width="330" alt="Necrozma Ultra using Light That Burns the Sky"></td>
<td valign="top"><strong>Necrozma Ultra</strong><br>Light That Burns the Sky &middot; <em> 🟨 Ultimate 🟪 Signature</em>
<p><strong>Photon Geyser</strong> &middot; <strong>Prismatic Laser</strong> &middot; Flash Cannon &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (4)</summary><table>
<tr><td><strong>Photon Geyser</strong><br><img src="docs/skills/necrozma-ultra/photon-geyser.webp" width="310" alt="Necrozma Ultra using Photon Geyser"></td><td><strong>Prismatic Laser</strong><br><img src="docs/skills/necrozma-ultra/prismatic-laser.webp" width="310" alt="Necrozma Ultra using Prismatic Laser"></td></tr>
<tr><td>Flash Cannon<br><img src="docs/skills/necrozma-ultra/flash-cannon.webp" width="310" alt="Necrozma Ultra using Flash Cannon"></td><td>Dragon Pulse<br><img src="docs/skills/necrozma-ultra/dragon-pulse.webp" width="310" alt="Necrozma Ultra using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
</table>

### Gen 8

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/eternatus/dynamax-cannon.webp" width="330" alt="Eternatus using Dynamax Cannon"></td>
<td valign="top"><strong>Eternatus</strong><br>Dynamax Cannon &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Eternabeam</strong> &middot; Dragon Pulse &middot; Flamethrower</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td><strong>Eternabeam</strong><br><img src="docs/skills/eternatus/eternabeam.webp" width="310" alt="Eternatus using Eternabeam"></td><td>Dragon Pulse<br><img src="docs/skills/eternatus/dragon-pulse.webp" width="310" alt="Eternatus using Dragon Pulse"></td></tr>
<tr><td>Flamethrower<br><img src="docs/skills/eternatus/flamethrower.webp" width="310" alt="Eternatus using Flamethrower"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/eternatus-eternamax/eternabeam.webp" width="330" alt="Eternatus Eternamax using Eternabeam"></td>
<td valign="top"><strong>Eternatus Eternamax</strong><br>Eternabeam &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p><strong>Dynamax Cannon</strong> &middot; Dragon Pulse &middot; Flamethrower</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (3)</summary><table>
<tr><td><strong>Dynamax Cannon</strong><br><img src="docs/skills/eternatus-eternamax/dynamax-cannon.webp" width="310" alt="Eternatus Eternamax using Dynamax Cannon"></td><td>Dragon Pulse<br><img src="docs/skills/eternatus-eternamax/dragon-pulse.webp" width="310" alt="Eternatus Eternamax using Dragon Pulse"></td></tr>
<tr><td>Flamethrower<br><img src="docs/skills/eternatus-eternamax/flamethrower.webp" width="310" alt="Eternatus Eternamax using Flamethrower"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/zacian-crowned/behemoth-blade.webp" width="330" alt="Zacian Crowned using Behemoth Blade"></td>
<td valign="top"><strong>Zacian Crowned</strong><br>Behemoth Blade &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive</em>
<p>Sacred Sword &middot; Play Rough &middot; Close Combat &middot; Flash Cannon &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (5)</summary><table>
<tr><td>Sacred Sword<br><img src="docs/skills/zacian-crowned/sacred-sword.webp" width="310" alt="Zacian Crowned using Sacred Sword"></td><td>Play Rough<br><img src="docs/skills/zacian-crowned/play-rough.webp" width="310" alt="Zacian Crowned using Play Rough"></td></tr>
<tr><td>Close Combat<br><img src="docs/skills/zacian-crowned/close-combat.webp" width="310" alt="Zacian Crowned using Close Combat"></td><td>Flash Cannon<br><img src="docs/skills/zacian-crowned/flash-cannon.webp" width="310" alt="Zacian Crowned using Flash Cannon"></td></tr>
<tr><td>Hyper Beam<br><img src="docs/skills/zacian-crowned/hyper-beam.webp" width="310" alt="Zacian Crowned using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/zamazenta-crowned/behemoth-bash.webp" width="330" alt="Zamazenta Crowned using Behemoth Bash"></td>
<td valign="top"><strong>Zamazenta Crowned</strong><br>Behemoth Bash &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive</em>
<p>Wide Guard &middot; Metal Burst &middot; Body Press &middot; Close Combat &middot; Flash Cannon &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (6)</summary><table>
<tr><td>Wide Guard<br><img src="docs/skills/zamazenta-crowned/wide-guard.webp" width="310" alt="Zamazenta Crowned using Wide Guard"></td><td>Metal Burst<br><img src="docs/skills/zamazenta-crowned/metal-burst.webp" width="310" alt="Zamazenta Crowned using Metal Burst"></td></tr>
<tr><td>Body Press<br><img src="docs/skills/zamazenta-crowned/body-press.webp" width="310" alt="Zamazenta Crowned using Body Press"></td><td>Close Combat<br><img src="docs/skills/zamazenta-crowned/close-combat.webp" width="310" alt="Zamazenta Crowned using Close Combat"></td></tr>
<tr><td>Flash Cannon<br><img src="docs/skills/zamazenta-crowned/flash-cannon.webp" width="310" alt="Zamazenta Crowned using Flash Cannon"></td><td>Hyper Beam<br><img src="docs/skills/zamazenta-crowned/hyper-beam.webp" width="310" alt="Zamazenta Crowned using Hyper Beam"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/calyrex-ice-rider/glacial-lance.webp" width="330" alt="Calyrex Ice Rider using Glacial Lance"></td>
<td valign="top"><strong>Calyrex Ice Rider</strong><br>Glacial Lance &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>High Horsepower &middot; Stomp &middot; Heavy Slam &middot; Close Combat &middot; Ice Beam &middot; Blizzard</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (6)</summary><table>
<tr><td>High Horsepower<br><img src="docs/skills/calyrex-ice-rider/high-horsepower.webp" width="310" alt="Calyrex Ice Rider using High Horsepower"></td><td>Stomp<br><img src="docs/skills/calyrex-ice-rider/stomp.webp" width="310" alt="Calyrex Ice Rider using Stomp"></td></tr>
<tr><td>Heavy Slam<br><img src="docs/skills/calyrex-ice-rider/heavy-slam.webp" width="310" alt="Calyrex Ice Rider using Heavy Slam"></td><td>Close Combat<br><img src="docs/skills/calyrex-ice-rider/close-combat.webp" width="310" alt="Calyrex Ice Rider using Close Combat"></td></tr>
<tr><td>Ice Beam<br><img src="docs/skills/calyrex-ice-rider/ice-beam.webp" width="310" alt="Calyrex Ice Rider using Ice Beam"></td><td>Blizzard<br><img src="docs/skills/calyrex-ice-rider/blizzard.webp" width="310" alt="Calyrex Ice Rider using Blizzard"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/calyrex-shadow-rider/astral-barrage.webp" width="330" alt="Calyrex Shadow Rider using Astral Barrage"></td>
<td valign="top"><strong>Calyrex Shadow Rider</strong><br>Astral Barrage &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Psychic &middot; Expanding Force &middot; Dark Pulse &middot; Phantom Force &middot; Shadow Ball</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (5)</summary><table>
<tr><td>Psychic<br><img src="docs/skills/calyrex-shadow-rider/psychic.webp" width="310" alt="Calyrex Shadow Rider using Psychic"></td><td>Expanding Force<br><img src="docs/skills/calyrex-shadow-rider/expanding-force.webp" width="310" alt="Calyrex Shadow Rider using Expanding Force"></td></tr>
<tr><td>Dark Pulse<br><img src="docs/skills/calyrex-shadow-rider/dark-pulse.webp" width="310" alt="Calyrex Shadow Rider using Dark Pulse"></td><td>Phantom Force<br><img src="docs/skills/calyrex-shadow-rider/phantom-force.webp" width="310" alt="Calyrex Shadow Rider using Phantom Force"></td></tr>
<tr><td>Shadow Ball<br><img src="docs/skills/calyrex-shadow-rider/shadow-ball.webp" width="310" alt="Calyrex Shadow Rider using Shadow Ball"></td></tr>
</table></details>
</td></tr>
</table>

### Gen 9

<table>
<tr><th>Ultimate preview</th><th>Pet and moves</th></tr>
<tr>
<td valign="top"><img src="docs/skills/koraidon/collision-course.webp" width="330" alt="Koraidon using Collision Course"></td>
<td valign="top"><strong>Koraidon</strong><br>Collision Course &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Flamethrower &middot; Tera Blast</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Flamethrower<br><img src="docs/skills/koraidon/flamethrower.webp" width="310" alt="Koraidon using Flamethrower"></td><td>Tera Blast<br><img src="docs/skills/koraidon/tera-blast.webp" width="310" alt="Koraidon using Tera Blast"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/miraidon/electro-drift.webp" width="330" alt="Miraidon using Electro Drift"></td>
<td valign="top"><strong>Miraidon</strong><br>Electro Drift &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Thunderbolt &middot; Dragon Pulse</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Thunderbolt<br><img src="docs/skills/miraidon/thunderbolt.webp" width="310" alt="Miraidon using Thunderbolt"></td><td>Dragon Pulse<br><img src="docs/skills/miraidon/dragon-pulse.webp" width="310" alt="Miraidon using Dragon Pulse"></td></tr>
</table></details>
</td></tr>
<tr>
<td valign="top"><img src="docs/skills/terapagos-stellar/tera-starstorm.webp" width="330" alt="Terapagos Stellar using Tera Starstorm"></td>
<td valign="top"><strong>Terapagos Stellar</strong><br>Tera Starstorm &middot; <em> 🟨 Ultimate 🟪 Signature 🟥 Exclusive 🟩 Game</em>
<p>Ice Beam &middot; Hyper Beam</p></td></tr>
<tr><td colspan="2"><details><summary>More moves (2)</summary><table>
<tr><td>Ice Beam<br><img src="docs/skills/terapagos-stellar/ice-beam.webp" width="310" alt="Terapagos Stellar using Ice Beam"></td><td>Hyper Beam<br><img src="docs/skills/terapagos-stellar/hyper-beam.webp" width="310" alt="Terapagos Stellar using Hyper Beam"></td></tr>
</table></details>
</td></tr>
</table>

## Build locally

On Windows the build uses the .NET Framework x64 compiler and downloads a checksum-verified Microsoft WebView2 SDK from NuGet on the first run. The player requires the Edge WebView2 Runtime.

~~~sh
npm ci
npm run package
~~~

Install `dist/pixel-pet-codex.vsix` in VS Code. After changing moves, run `node tools/codex/record-skills.mjs` with Chromium and FFmpeg installed, then `node tools/codex/skill-catalog.mjs` to verify the clips and rebuild the guide.

## Credits

[MIT](LICENSE). Pixel Familiars is maintained by [PhucUSk20](https://github.com/PhucUSk20). Original Pixel Pet by halluqinate at [Namenomeaning/pixel-pet](https://github.com/Namenomeaning/pixel-pet).
