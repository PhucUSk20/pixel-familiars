# Spark

A living pixel-art island in VS Code, included with **Pixel Familiars**. Watch pets roam, meet and battle while the usage bar keeps your coding limits in view.

![Spark with the shrine, floating gardens and quota bar](docs/images/spark-valley.png)

## Open Spark

1. Install the Pixel Familiars VSIX using **Extensions > Install from VSIX...** in VS Code.
2. Run **Pixel Familiars: Open Spark** from the Command Palette. Spark opens directly on the island.
3. Click the **paw** beside the usage bar to open **Spark · Pets** in an editor tab.

## Pin Spark above your work

Click the miniplayer icon beside the usage bar or run **Pixel Familiars: Pin Spark Miniplayer**. On local Windows x64 builds, Spark opens in a borderless WebView2 window above VS Code and other ordinary windows. The default size is 348 ? 264 at 100% zoom. With Spark visible in VS Code, the player follows editor zoom changes between 60% and 160%. Hover to reveal the drag handle, stats toggle, return arrow and close button. Drag the edges to resize. Press **Esc** to close.

The original island pauses while the miniplayer runs its own encounter. Both share pet settings. Other platforms and remote sessions use a floating VS Code editor with its own title bar.

In **Spark ? Pets**, use **Show in Spark** to hide Gemini, Codex, Claude or the CPU and RAM graphs. These choices apply to both the sidebar and miniplayer.

**CPU** and **RAM** show system-wide usage on the extension host, sampled every two seconds while Spark is visible. Each graph covers up to one minute. In a remote workspace these readings describe the remote host. Hover for memory details. On local Windows x64, **Top RAM app** shows the icon of the largest process by working set, refreshed every six seconds. Hover or focus the icon for the top three processes and their PIDs. Shared memory can count in more than one process, so these figures can differ from Task Manager. Disable **Top RAM app** in **Show in Spark** to stop this check.

## Choose your pets

Search by name or browse by generation. Click a pet to toggle all its forms. A filled dot means it can visit. **Show all** restores the roster. Set pet size from **25% to 250%** in 5% steps, or click the percentage to reset.

![Pet settings with size, search and generation groups](docs/images/spark-pets.png)

Open **Skills**, select a form and search by move, type or tag. Use **Preview** to see the attack, **Only** to keep a single move or **Enable all** to restore that form. Changes save automatically.

## Pet directory

47 forms across 9 generations with 68 distinct selectable moves. Each row lists the featured finisher first. **Bold** marks signature moves in the remaining list. See the [full skill catalog](docs/SPARK-SKILLS.md) for exclusivity, power and film notes.

[Gen 1](#gen-1) · [Gen 2](#gen-2) · [Gen 3](#gen-3) · [Gen 4](#gen-4) · [Gen 5](#gen-5) · [Gen 6](#gen-6) · [Gen 7](#gen-7) · [Gen 8](#gen-8) · [Gen 9](#gen-9)

### Gen 1

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Mega Mewtwo X | Psystrike | **Psystrike (Anime)** · Aura Sphere · Shadow Ball · Ice Beam |
| Mega Mewtwo Y | Psystrike | **Psystrike (Anime)** · Aura Sphere · Shadow Ball · Ice Beam |

### Gen 2

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Ho Oh | Sacred Fire | Fire Blast · Flamethrower |
| Lugia | Aeroblast | **Aeroblast (Anime)** · Hydro Pump · Blizzard |

### Gen 3

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Mega Rayquaza | Dragon Ascent | Extreme Speed · Dragon Pulse · Hyper Beam |
| Primal Groudon | Precipice Blades | Earth Power · Fire Blast · Flamethrower |
| Primal Kyogre | Origin Pulse | Hydro Pump · Blizzard · Thunder |
| Deoxys Normal | Psycho Boost | Shadow Ball · Ice Beam · Hyper Beam |
| Deoxys Attack | Psycho Boost | Shadow Ball · Ice Beam · Hyper Beam |
| Deoxys Defense | Psycho Boost | Shadow Ball · Ice Beam · Hyper Beam |
| Deoxys Speed | Psycho Boost | Shadow Ball · Ice Beam · Hyper Beam |
| Mega Latias | Mist Ball | Dragon Pulse · Ice Beam |
| Mega Latios | Luster Purge | Dragon Pulse · Ice Beam |

### Gen 4

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Arceus | Judgment | Hyper Beam · Blizzard · Thunder |
| Dialga | Roar of Time | Flash Cannon · Dragon Pulse · Aura Sphere |
| Dialga Origin | Roar of Time | Flash Cannon · Dragon Pulse · Aura Sphere |
| Giratina | Shadow Force | Shadow Ball · Aura Sphere · Dragon Pulse |
| Giratina Origin | Shadow Force | Shadow Ball · Aura Sphere · Dragon Pulse |
| Palkia | Spacial Rend | Hydro Pump · Aura Sphere · Dragon Pulse |
| Palkia Origin | Spacial Rend | Hydro Pump · Aura Sphere · Dragon Pulse |
| Regigigas | Crush Grip | Giga Impact · Hammer Arm · Heavy Slam · Hyper Beam |
| Mega Heatran | Magma Storm | Earth Power · Flash Cannon · Flamethrower |

### Gen 5

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Reshiram | Blue Flare | **Fusion Flare** · Dragon Pulse · Flamethrower |
| Zekrom | Bolt Strike | **Fusion Bolt** · Thunder · Thunderbolt |
| Kyurem | Glaciate | Ice Beam · Blizzard · Dragon Pulse |
| Kyurem White | Ice Burn | **Ice Burn (Anime)** · **Fusion Flare** · Ice Beam · Blizzard · Dragon Pulse |
| Kyurem Black | Freeze Shock | **Freeze Shock (Anime)** · **Fusion Bolt** · Ice Beam · Blizzard · Dragon Pulse |

### Gen 6

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Xerneas | Geomancy | Moonblast · Thunderbolt · Aurora Beam |
| Yveltal | Oblivion Wing | Shadow Ball · Hyper Beam |
| Hoopa Unbound | Hyperspace Fury | Shadow Ball · Thunderbolt |
| Zygarde Complete | Core Enforcer | **Thousand Arrows** · **Thousand Waves** · **Land’s Wrath** · Dragon Pulse · Hyper Beam |
| Mega Zygarde Complete | Nihil Light | **Thousand Arrows** · **Thousand Waves** · **Land’s Wrath** · Dragon Pulse · Hyper Beam |

### Gen 7

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Lunala | Moongeist Beam | Shadow Ball · Ice Beam |
| Solgaleo | Sunsteel Strike | Flash Cannon · Flamethrower |
| Necrozma Normal | Prismatic Laser | **Photon Geyser** · Flash Cannon · Dragon Pulse |
| Necrozma Dawn | Moongeist Beam | **Photon Geyser** · **Prismatic Laser** · Flash Cannon · Dragon Pulse |
| Necrozma Dusk | Sunsteel Strike | **Photon Geyser** · **Prismatic Laser** · Flash Cannon · Dragon Pulse |
| Necrozma Ultra | Light That Burns the Sky | **Photon Geyser** · **Prismatic Laser** · Flash Cannon · Dragon Pulse |

### Gen 8

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Eternatus | Dynamax Cannon | **Eternabeam** · Dragon Pulse · Flamethrower |
| Eternatus Eternamax | Eternabeam | **Dynamax Cannon** · Dragon Pulse · Flamethrower |
| Zacian Crowned | Behemoth Blade | Flash Cannon · Hyper Beam |
| Zamazenta Crowned | Behemoth Bash | Flash Cannon · Hyper Beam |
| Calyrex Ice Rider | Glacial Lance | Ice Beam · Blizzard |
| Calyrex Shadow Rider | Astral Barrage | Shadow Ball |

### Gen 9

| Pet or form | Ultimate | Other skills |
| --- | --- | --- |
| Koraidon | Collision Course | Flamethrower · Tera Blast |
| Miraidon | Electro Drift | Thunderbolt · Dragon Pulse |
| Terapagos Stellar | Tera Starstorm | Ice Beam · Hyper Beam |

## Build locally

On Windows the build uses the .NET Framework x64 compiler and downloads a checksum-verified Microsoft WebView2 SDK from NuGet on the first run. The player requires the Edge WebView2 Runtime.

~~~sh
npm ci
npm run package
~~~

Install `dist/pixel-pet-codex.vsix` in VS Code. Run `node tools/codex/skill-catalog.mjs` after changing moves to regenerate this guide and the catalog.

## Credits

[MIT](LICENSE). Pixel Familiars is maintained by [PhucUSk20](https://github.com/PhucUSk20). Original Pixel Pet by halluqinate at [Namenomeaning/pixel-pet](https://github.com/Namenomeaning/pixel-pet).
