# Spark 3D (preview)

`pixelPet.spark3d` (off by default; the **3D** button on the island and the checkbox in **Spark · Pets** change it) swaps the 2D island for a real-time 3D one. The code is in `extensions/codex/world3d` and builds to `dist/spark3d.js`. A pet appears only with its own model from your collection. The procedural bodies stand in only while the collection is empty. An optional bundle loads Three.js GLTFLoader and the Draco decoder only when a local GLB is present.

## Graphics and resource use

Choose **Graphics (3D)** in **Spark · Pets**, or set `pixelPet.spark3dGraphics`. Changes apply live. Rates are targets and depend on the GPU and display.

| Mode | Frames per second | Rendering |
| --- | --- | --- |
| Eco | 12 | 768 px shadows, smaller frame buffer, fewer particles, no decorative drift or aura overlays |
| Balanced | 24 | 1536 px shadows and a smaller pixel budget while coding |
| High (default) | 30 | Original detail and 2048 px shadows |
| Cinematic | Up to 60 | Full effects and up to two million art pixels on large panels |
| Adaptive | 8–60 | 60 during interaction, 30 for viewing, 15 while editing, 12 during unattended AI work or builds and 8 under heavy load. |

The meter shows Spark / computer for CPU and RAM. The yellow trace tracks Spark. Hover for details including estimates. FPS is measured / target over approximately one second. An em dash means there is no sample yet.

Adaptive keeps the High pixel budget and 2048px shadow map when coding or waiting for AI. At 15 FPS or below, Spark reuses the last shadow projection between refreshes. Pets, spirits and animals still move in every frame. Slow frames reduce the update rate and small ambient details. These recover gradually with sustained headroom. System CPU at 85%, elevated macOS memory pressure or 94% used memory on other local hosts caps rendering at 8 FPS for at least 6.5 seconds. An unfocused window targets 5 FPS. Hidden panels skip rendering.

In Lantern Valley, tap open water to make rings, the temple bell to ring it or a path lantern to light it for 45 island seconds. Swipe right with two fingers to move the camera left. Use **Pixel Familiars: Preview a Spark 3D Festival** to try the solar eclipse, blood moon, sea of clouds, meteor shower and aurora. In a close view, turn toward open sky to see the disc. Dawn mist follows the island clock.

### Small bodies

A full map holds several hundred spirits, animals, relics and tools. Each shape is sent to the GPU once (`Shapes` in `herd.ts`). For every frame `fauna.ts` only fills a table with six texels per body: where it stands, how large it is, how it glows and how it is bent. The vertex shader bends it. Before 0.42.54 the page moved every corner itself, up to 176,000 in a frame, which took about half of all script time. A pose has a number in `POSE`; the shader and the function `bent` both know it, and `node tools/codex/spark3d-herd.mjs` compares the two in a real browser. Add a new pose to both.

### Reading the logs

`TailShelf` keeps the readers of the last six logs. When two sessions write in turn, Spark goes on where it stopped instead of reading a log of hundreds of megabytes again. `Heads` caches only the fields needed to identify and select sessions. If a log is replaced at the same path, the reader starts again at the beginning.

### Measuring

Run `node tools/codex/spark3d-performance.mjs [folder with the imported models]` after building to compare High, simulated typing in Adaptive and a window behind another program in an isolated Chromium window. Pass the folder: without models the island takes much less than it does for a viewer. `scriptPerFrame` is the time in milliseconds that one frame keeps the page busy, and depends less on other programs than the percentages. The renderer measurement is a percentage of the whole CPU. The graphics process is listed separately.

A visible island in an unfocused editor window targets 5 FPS. Typing in that editor still counts as focused. A hidden page skips drawing and simulation. Map changes release unneeded models before loading new ones. The old particle buffers can be collected as soon as their world is gone.

## My collection

Open Spark once after upgrading so that local relics and camera settings reach the extension host. Choose **Export backup** in **Spark · Pets**, or run **Pixel Familiars: Export Spark Collection**. Keep dated copies of the resulting `.spark` file. It contains your imported GLBs and recordings, Spark settings, pet selection, skills, size, display rows, per-map views, relics and their discovery dates and locations. Older finds without a known date count towards progress. **Relic memories** shows discoveries made since this update.

The backup is unencrypted. Keep it private. Bundled models and sounds come with the extension. Session logs, prompts, usage and credentials are outside the backup.

To recover an older copy, use **Restore backup…** or **Pixel Familiars: Restore Spark Collection**. Choose a trusted backup, review the counts and use **Play** to hear the incoming cries before confirming. Closing the review cancels. Single-file cry import also uses this review. Restore replaces matching local files and the saved settings and progress. Files for other slots stay in place. Export your current collection first to preserve newer progress.

The host checks the manifest and file hashes, fixed slot names, sizes, GLB structure and settings before replacing anything. The preview decodes recordings and rejects those over 12 seconds. A model can still fail to render on a particular GPU. Assets are staged individually. Errors while applying settings trigger rollback. The file format is versioned independently of the extension. Format 2 writes named slots. The format 1 reader accepts numeric slots and defaults missing memories and graphics settings. Unknown formats are rejected.

## Local models

1. Run **Pixel Familiars: Import Spark 3D Model (GLB)** from the Command Palette.
2. Select a slot, then a trusted, self-contained GLB 2.0 file (up to 20 MiB). Import enables 3D. Giratina and Giratina Origin are separate slots.
3. In Spark, double-click the pet and drag to inspect it. Use **Pixel Familiars: Restore Built-in Spark 3D Model** to remove the stored copy for one slot; that pet then stays away while other models are left. The source file stays intact.

The extension stores a copy under its global storage directory on the extension host. Models persist across reloads and are never packaged in the VSIX. Embedded PNG, JPEG and WebP base color textures, vertex colors, alpha cutouts, Draco geometry and skeletal animations are supported. Orient assets with +Y up and +Z forward. Walking and flying clips may carry their own travel: `holdInPlace` removes the steady part, because the map moves the pet, and plays the steps at the speed of the ground. Limits include 300,000 triangles, 128 primitives after batching, 512 joints per skin and 4096 pixels per texture axis. Morph targets, full PBR materials and external resources are not supported.

The player matches clip names such as Idle, Walk, Attack, Charge and Roar, and blends between them. Greeting and dancing clips are never used. It also plays Damage or Hurt when a pet is hit. Every visitor without clips that has a recognizable rig gets its own motion for rest, walking or flight, charge, attack, roar and hurt. Steps follow the distance walked, diagonal legs move together, and the lowest foot stays on the ground. Seven files with a single resting clip get steps and actions on top of it: Deoxys (Normal, Defense, Speed), Zekrom, Calyrex Shadow Rider, Koraidon and Miraidon. The pets of Paldea look around, move their feelers and tails while they rest (`glance` in `rig-motion.ts`), so the head never stays stiff. Giratina Origin ships without bones, so Spark builds joints for its body and six wings in memory. Hoopa's arms are lifted off the floor and float around it. These motions run in Spark and leave the original GLB unchanged. A different file in the same slot falls back to breathing, body tilt and gestures on recognizable bone names. Eternamax Eternatus has one clip and no joints, so its actions only move the whole body. A pet whose file cannot be read is skipped. Import a corrected file to bring it back.

Run `node tools/codex/spark3d-smoke.mjs` after building to generate an original test owl (`dist/spark-owl.glb`) with 31 joints, four clips and a WebP texture. This test also exercises import, replacement, reset and the WebGL fallback in Chromium.

| File | Role |
| --- | --- |
| `gl.ts` | Shader, mesh, render target and camera helpers for WebGL2 |
| `geometry.ts` | Builds flat-shaded triangles from ellipsoids, tubes, boxes and sheets |
| `place.ts` | One map: terrain height, sea, lava, scenery, and where a pet can walk, swim or fly |
| `regions.ts` | The nine maps, one for each generation |
| `lantern.ts` | Lantern Valley: the 2D island traced in 3D |
| `chart.ts` | Terraced land and water from outlines: walls, cliffs, stairs and falls |
| `trails.ts` | Ways for walking pets over land, water, stairs and terraces |
| `skies.ts`, `rain.ts` | Weather that legends bring, light and clouds that follow the work, falling rain |
| `garden.ts` | Trees, gates, lanterns, bridges and houses of the valley |
| `curtain.ts` | The loading screen |
| `lore.ts`, `card.ts` | What is known about each pet, and the card that shows it |
| `hero.ts`, `traveller.ts` | The traveller: how it walks, swims, climbs, flies and rides; how it looks |
| `solids.ts` | What the traveller can stand on or bump into, taken from the drawn triangles |
| `ride.ts` | Where a rider sits on each pet, and who carries nobody |
| `altar.ts` | The rocky mountain with its stair, and the altar on top |
| `prayer.ts`, `advents.ts` | The prayer at the altar, and the arrival of each legend after its own story |
| `palm.ts`, `palm-rig.ts` | The hand of Eternamax Eternatus: how it aims, and the joints added to its model |
| `thunderhead.ts` | Black clouds with red lightning |
| `stroll.ts` | The camera in the eyes of the traveller or close behind, and the glide there and back |
| `director.ts` | The camera of the slow tour, and its way home |
| `bell.ts` | The holy bell above the altar of every map, and the light that runs over the island |
| `listener.ts`, `sound.ts` | What can be heard in the world, and the synthesizer that plays it |
| `grand.ts` | The Grand Arena, assembled from slices of the nine maps |
| `gathering.ts` | Who comes to the arena and who leaves |
| `clash.ts` | Duels: two beams that push against each other |
| `rift.ts` | The hole that opens in the land where two legends of space, time or creation collide |
| `seasons.ts`, `choices.ts` | The four seasons on leaves, ground, roofs and water; what the viewer can choose |
| `scenery.ts` | Trees, crystals, columns, towers and other props |
| `stature.ts` | Official size, proportions and habitat of each pet |
| `creatures.ts` | Species: speed, colour, moves and built-in mesh |
| `moves.ts` | Choreography of every move, and which form knows which |
| `brush.ts` | The strokes that moves are painted with: beams, orbs, blasts, blades, gales |
| `legend.ts` | What the story adds to a move, on top of its choreography |
| `scars.ts` | Marks that moves leave on land and water, and plants that bend |
| `presence.ts` | The light, prints and motes around each pet |
| `aura.ts` | The aura of every form: scenes from its story that take turns, and the light along its outline |
| `trades.ts`, `ferry.ts` | What spirits do with the things of the map, by season; the cloud boats between islands |
| `seal-tower.ts`, `seal-stone.ts`, `seal-powers.ts`, `sigils.ts`, `afterglow.ts` | The altar of the Valley that calls every pet: its ritual, its stones, how each pet answers, the 34 emblems, and what it leaves behind |
| `herd.ts` | Draws many small bodies at once: shapes, places and poses on the GPU |
| `souls.ts`, `bodies.ts` | The six looks of the spirits and the light that shines through them; how small bodies are built |
| `wilds.ts`, `fauna.ts` | Spirits and fireflies; koi, frogs and birds, and who of them is in the picture |
| `haunts.ts` | Places where pets find something to do, how each place answers, butterflies and boats |
| `terastal.ts` | Terapagos: its arrival, Teraform Zero and the jewels it gives |
| `feasts.ts` | Festivals, meteor showers and the aurora |
| `homage.ts` | How spirits greet legends and keep them company |
| `company.ts` | Brings the pets to the part of the map that is on screen |
| `watch.ts` | The camera that stays with one pet |
| `evolution.ts` | Who lives on each map, transformations and awakenings |
| `overdrive.ts` | The second state of Reshiram, Zekrom, White and Black Kyurem and Xerneas, and which parts of their models show it |
| `vfx.ts` | Large shapes for both: orbs, beams, blades, portals, symbols and crystals |
| `models.ts`, `cosmic.ts` | Articulated geometry built with the terrain mesh builder |
| `rig.ts`, `motion.ts` | Joint transforms shared by the shadow and color passes |
| `rig-motion.ts` | Joint names, body types and motion for imported pets without clips |
| `origin-rig.ts` | Joints and skin weights built for the rigid Giratina Origin file |
| `wingbeat.ts` | Wing beats and the pose in flight |
| `serpent.ts`, `serpent-motion.ts` | The flying body of both Rayquaza: links follow the head, whiskers stream behind |
| `effects.ts` | Runs the moves; bounded particles and moving light |
| `world.ts` | Steering and `SocialWorld`; it draws nothing, so tests run it in Node |
| `scene.ts` | Shadow, scene, water, glow and outline passes |
| `index.ts` | Canvas, input, frame pacing and disposal |

## Loading and fallback

A loading screen covers the island from the first moment. The page asks the host for the list of models (`spark-models-ready`, answered by `spark-roster`), then for one file at a time (`spark-load`, answered by `spark-model`). It opens when every pet that starts there has its model, and closes again whenever another map needs new ones. Nothing is drawn or simulated behind it. If no file can be read, it says so and stays.

`with3D` in `arena.ts` marks the page and moves sprite addresses from `src` to `data-src`, so the browser defers decoding. `arena-webview.ts` then loads the 3D script, which uses no sprite sheets. If WebGL2 is missing, runs only in software, fails while drawing, or loses its context, the page restores the addresses and starts the 2D island.

## Lantern Valley

Spark 3D opens in the valley of the 2D island. The outlines, terraces, waters, stairs, bridges, gates, houses, trees and lanterns in `lantern.ts` are traced from `valley.png` and its two floating isles. The painting is isometric: `ground(px, py, up)` turns a point of it, `up` pixels above the lake, into a place in the world, and `painted` turns it back. From the opening angle the 3D map therefore covers the painting point for point; a test checks this. Drag to see the sides that the painting never showed.

Day turns to dusk and back every 150 seconds, and the lanterns light the ground around them. The falls, the water wheel, petals and ripples move. `bake` stores the light of the lamps in the vertices, so their number costs nothing per frame. The map has about 465,000 triangles and takes one to two seconds to build behind the loading screen.

Pets come and go as in the Grand Arena below. Walking pets use the whole island: every terrace, the stairs, and the surface of the lake and the ponds. Only the lake is deep enough for Kyogre to swim in, and the two floating isles are ground of their own (`Isle` in `place.ts`): flyers climb to them, and walkers arrive and leave in light, because no path leads there. Places that nobody has visited for a while call the loudest, so the isles and the maple grove get their guests too.

## Maps

Each generation has its own map, 44 to 72 units across (the first island was 20). `placeOf(gen)` keeps one layout per map; the GPU holds only the current one.

| Gen | Map | Landmarks |
| --- | --- | --- |
| 1 | Cerulean Cave | Cliffs, cave mouth, underground lakes, crystals, the broken laboratory tank |
| 2 | Ecruteak and the Whirl Islands | Nine-tier Bell Tower, Burned Tower, maples, whirlpool |
| 3 | Sky Pillar, land and sea | Volcano and lava for Groudon, open sea for Kyogre, Sky Pillar, Cave of Origin, two small islands |
| 4 | Spear Pillar | Plaza and columns, stair of light, Distortion World rift, snow temple, lava pool |
| 5 | Giant Chasm and Dragonspiral Tower | Snowy crater, frozen pond, meteorite, moat, Light Stone and Dark Stone |
| 6 | Geosenge | Living and withered halves, standing stones, the ultimate weapon, tree, cocoon, golden rings |
| 7 | Altar of the Sunne and Moone | Beach, lagoon, stepped altar, black prisms, Ultra Wormhole |
| 8 | Slumbering Weald and Crown Shrine | Forest altar, snowy castle, Dyna Tree, energy plant, red storm |
| 9 | Area Zero | Crater cliffs, waterfalls, Tera crystals, Zero Lab |

The scenery is original and procedural. It follows the setting of each story and does not copy a game map. Tall landmarks stand on the far side. Scenery may hide a pet, as in 2D. **See through scenery (3D)** in **Spark · Pets** (`pixelPet.spark3dSeeThrough`, off by default) opens a circle around each hidden pet.

## Grand Arena

Choose **Arena** in the menu. The map is 88 units across. `SECTORS` in `grand.ts` cuts one 40° slice from each map: `Place.graft` copies its scenery and the terrain uses the same height, water and colour functions, moved by one shift, so moats and cliffs still fit their landmarks. A few landmarks have a place of their own. The middle is a level battleground with one emblem for each region. Kyogre has a bay. Snow, leaves, petals, embers and mist fall only over their own slice.

Three pets open the arena and up to eight visitors share it. Those who live there and those who came for a prayer have no limit; visitors only fill up the rest. `Gathering` draws the next guest from a shuffled bag of everybody in the collection, so all of them have a turn; one time in three it prefers a companion or rival of a pet that is present. A guest stays about 45 to 100 seconds. Flyers come through a gate in the sky, swimmers rise from the deep, and walkers step out of a column of light. The page loads the model of the next guest in the background and releases the models of those who left, so memory stays bounded. The pet in the close-up is never sent home.

About every 20 seconds two pets settle things beam against beam. **Duel** or D calls one now. Both use a beam they know (`BEAMS`); Zekrom and Mega Mewtwo X, who know none, send lightning or aura as a stream. The meeting point is pushed to and fro for three to five seconds. Up to two friends join each side. The losing side is thrown back and the winner roars; sometimes both are thrown back. Rivals of the stories meet more often (`RIVALS`). Duels, transformations, arrivals and farewells never overlap.

## Conduct

These pets are legends, so they do not play. Only the small spirits do. `SocialWorld.solemn` leaves out every playful action of the 2D island. When tapped, after a victory, and now and then between fights, a pet raises its head and roars in one steady pose. Nothing hops, wags or sways to a beat.

Positions, poses and heights follow springs or limited rates. A pet picks the spot it steps back to once per move. `world3d-arena.test.ts` fails when a walking, flying or flinching body changes its speed too much within one frame.

## Sizes and habitats

`stature.ts` holds the official size in metres. Every pet, tree and building uses the same scale (`METRE`, 0.8 units), so Dialga (5.4 m) is 2.7 times as tall as Mewtwo (2 m). The size covers the body only: held weapons, raised wings, whiskers and tail feathers do not count, so both Calyrex riders reach 2.4 m at the crown and the ice lance stands above that. Standing pets are measured by height, whales along the body and Rayquaza along the spine, from the snout to the tip of the tail without any part that hangs on a whisker joint. `node tools/codex/spark3d-sizes.mjs <models folder> <output.png> [slot numbers]` draws each model over a metre grid to check this. `load()` scales a GLB to that size, whatever units the file uses. The size slider multiplies all pets by the same amount. Eternamax Eternatus is the exception: 100 m is wider than any map, so it is drawn at 40 m, high in the sky. The default view does not include it; zoom out or press 3.

| Habitat | Behaviour |
| --- | --- |
| `land` | Walks over the whole map, on land and on water; leaps between terraces |
| `air` | Flies anywhere over the map, above trees and around towers |
| `hover` | Floats close to the ground |
| `sea` | Swims at the surface (Kyogre, Primal Kyogre) |
| `both` | Walks, takes off and lands as it likes (`moodOf`). Those with wings are in the air most of the time. Those that fly without any, such as Arceus, Dialga, Palkia and Mewtwo, spend about as long on their feet. Kyurem walks, as in its film; White and Black Kyurem, Solgaleo, Koraidon and Miraidon rise now and then |
| `sky` | Stays high above the map (Eternamax Eternatus) |

`trails.ts` lays a net of standing points over each map, one per body size, and finds a way through it. A pet walks up a step that it can climb and leaps where a terrace is higher. Lava, buildings and the void stay out of bounds. The net is filled a few points per frame, so a new map does not stop the picture.

`wingbeat.ts` beats the wings of a model on top of its own animation, on the joints that carry them: full strokes while it climbs or turns, long glides in between. In flight the legs trail behind, and upright pets lean forward. The files are not changed.

Steps on water leave ripples, a leap into it splashes, swimmers draw a wake, and low flyers leave faint rings.

## Weather

`skies.ts` lets legends bring the weather of their stories (`BRINGERS`): Kyogre rain, Groudon harsh sun, Lugia and Zekrom storms, Kyurem and Calyrex on Glastrier snow, Ho-Oh a rainbow, Necrozma and Eternatus a darkened day. The one that came or changed form last decides. Rayquaza calms the sky, so Hoenn is clear until a Primal Reversion. All values ease over a few seconds, and a map without such a legend keeps its own colours exactly. Everything stays gentle: a drizzle, a light veil of cloud. Rain hangs in the world and not on the glass, so it keeps its place when you zoom or turn and covers a panel of any shape. Lightning is a far bolt and one soft glow, at most every ten seconds or so; `prefers-reduced-motion` leaves out the glow.

## Presence

An aura lifts each pet off the land (`AURAS` in `aura.ts`). Every one of the 55 forms has three or four scenes from its own story: a clock and a sky of stars for Dialga, windows and pearls for Palkia, the seal and the light of creation for Arceus, a moon for Lunala, wings of silver for Lugia. `Auras` shows one scene for 15 to 28 seconds and lets it melt into another over 4.5 seconds, never one of the last two. Two slow tides of different lengths make it swell and sink, now and then it lights up for a moment, and at night it is a little stronger. A soft light behind the body and a line of light along its outline (`aura` in the shaders of the pets) keep small pets visible from afar. **Pet aura (3D)** in **Spark · Pets** (`pixelPet.spark3dAura`, 0–150 %) sets its strength.

Every form has a light, a trace on the ground and motes of its own (`NATURES` in `presence.ts`), after its story. Flowers open where Xerneas stands and wither around Yveltal. Frost follows Kyurem, embers follow Heatran, the seventeen plates circle Arceus, clock hands turn under Dialga and bubbles of space float by Palkia. On water the prints stay away and only light and motes remain.

Beside that, 44 forms have one great scene on the scale of the sky (`spectacle.ts`): storm clouds in the colours of Zekrom, Mewtwo or Yveltal (`thunderhead.ts`), a gale of snow for Kyurem, cracks of fire for Groudon, the clock of Dialga, a wound in space for Palkia and Giratina. It comes and goes slowly, at most three at a time (`TURNS`), and opens at once when a legend fights. Clouds stay thin in front of the body.

## Haunts

`survey` lists the places of a map where something can be done: hearths, banks, waterfalls, rice fields, flower beds, trees, shrines, crystals, a frozen pond, lava and ruins. A map names some itself (`Place.haunt`, `NAMED`); the others are found by looking around, the same every time.

`Haunts` gives every pet one of them for a while. It prefers a place far from the other pets, one that suits its type (`LIKES`), and one it has not just been to. Walkers stand there and lean down to drink or greet, flyers and swimmers circle over it, and the line at the bottom says so. The place answers in the colour of the visitor: a fire flares up, water ripples, petals rise, a shrine opens a seal of light. A tap on a place calls the closest free pet. Butterflies keep to the flower beds, and spirits row small boats on level water.

## In the picture

`Company` keeps the pets where the viewer looks. The scene passes on what it shows as `World.frame`; in a close-up it is not set, and while one pet is watched only spirits and boats follow it. Pets choose haunts, goals and new arrivals inside that frame. When the camera moves on, those left behind follow once it has been still for half a second: out of sight they are put just beyond the edge of the picture and walk or fly in from there, and nobody fights on the way. If the picture is empty, or no way leads in, one steps out of light at once. A close view cannot hold eight giants at their true size, so `wanted` admits as many as fit, and always at least two.

**F** or the button with four arrows (`World.roam`, saved as `pixelPet.spark3dRoam`) turns this off: there is no frame any more, so pets choose among all places of the map and stay behind when the camera moves on. In walk mode this is always so, and the choice from before returns afterwards. A pet called by a prayer stays until you choose another map or close the island; a visitor called by a finished task makes room for another one after 45 to 100 seconds. Residents always stay.

Spirits do not follow the camera. `Wilds.explore` gives every map a fixed list of homes, each as far as possible from all before it, isles included. Who lives at a home depends only on the map, so they are at the same places every time it opens. A troop stays within reach of its home except for a visit to the other side of a bridge or a ferry, and returns there when it gets stuck. **Spirits (3D)** (`pixelPet.spark3dSpirits`, 0–200 %) uses more or fewer homes of that list and leaves everybody else in place; **Spirit size (3D)** (`pixelPet.spark3dSpiritSize`, 60–200 %) scales their bodies. **Spirit style (3D)** (`pixelPet.spark3dSpiritStyle`) gives all of them one look, or a different one to each troop (`mixed`). All three are in **Spark · Pets** and work at once.

## When moves collide

Both moves of a clash leave their marks below the place where the beams met, and steam rises where fire meets water or ice. Some legends do more (`rift.ts`): as in the film in which Dialga and Palkia fight, the land itself gives way. Squares of ground, trees and houses come off one by one, and stars show below, with pieces of land floating over them. It grows slowly while the beams push against each other, stays open for six seconds after the clash, and then the land comes back as it was. Dialga against Palkia opens the widest hole; Giratina, Arceus, Necrozma, Hoopa, Eternatus, Solgaleo and Lunala, Rayquaza and Deoxys, the two Mewtwo, Reshiram and Zekrom, and Koraidon and Miraidon have their own colours and sizes (`PAIRS`, `LONE`). The spirits run out of it. Nothing flashes.

## Life on the island

Each visit draws its own small world, so no two are alike:

- **Spirits** are half real: light shines through their bodies, their edges glow, and the lower part fades into the air. There are six looks (`souls.ts`): flame wisps, children of the grove, moonlit foxes, star rabbits, sky bells and ghost pilgrims, each in five colours. About 45 to 140 of them live on a map, by its size, spread evenly over it. They blink, and a small light floats over many. They walk in troops, and each troop works at a haunt of its own. What they do there is in `trades.ts` (`ACTS`, `JOB`): warm themselves or roast skewers at a fire; fish, feed the koi or skip stones at the water; sit in the spray of a waterfall; hoe, plant, water and harvest rice that really grows (`crops`, ripe after 70 seconds); pick flowers or chase butterflies with a net; sweep under a tree or shake its fruit down; pray or offer incense at gates and shrines while a ring of light opens on the ground; skate; listen to crystals; and in the open have a picnic, gather wood for a campfire, stack stones, fly a kite, make music or look at the stars. Tap a spirit to read what it is doing. They notice legends (`homage.ts`): when one passes, those nearby stop, look up and bow, and now and then let a lantern go in welcome. When one rests, a few tiptoe up and sit beside it until it leaves. Then they go on to the next place near their home. Where a map offers nothing, `invent` finds something: a bank to fish from, a tree to sweep under, flowers, or a picnic around a lamp. They cross the bridges, with a stop in the middle to look at the water. **Cloud boats** (`ferry.ts`), slender hulls with a small shrine, strings of lanterns and long silk, are carried by a cloud and led by two koi of light. They link the floating isles with the main island and cross the land on the other maps; a troop waits at the landing, gets on, works on the other side for a minute or two and goes home again. In between they stroll, play tag, dance in a ring, rest, look at a pet from a distance and flee from a blow. They prefer open places. From afar they are drawn a little larger, and with fewer sides in two steps.
- **Lanterns**: after dark, and now and then by day, a troop stops, lights paper lanterns, lifts them over the hats and lets them go. They rise and sway with the wind. At a bank they are set on the water and drift along, and boats leave some behind too. At most 26 are on their way at once, and up to 54 after the bell has rung (`LANTERNS` in `wilds.ts`).
- **Fireflies** gather in swarms that drift about. Some places have them and some do not, and a swarm goes out and lights up elsewhere.
- **Koi** swim in rivers, ponds and lakes and scatter when something lands in the water. **Frogs** sit on banks and lily pads and jump. **Birds** perch on trees, gates and roofs, hop, and fly off to another perch.

None of them can be hit, and pets do not run into them.

## Seasons

**Season (3D)** in **Spark · Pets** (`pixelPet.spark3dSeason`) follows the calendar at first. It can also stay in one season, let the year pass on the island with four minutes for each season, or show the maps as they were painted (`off`). A new choice comes softly, within about ten seconds.

| Season | Island | Spirits |
| --- | --- | --- |
| Spring | Blossoms on some of the trees, fresh grass with small flowers, petals in the wind | Picnic under the blossoms, fly kites |
| Summer | Deep green, seeds on the wind, more fireflies | Sparklers, nets for butterflies |
| Autumn | Every tree has its own red, orange or gold; fallen leaves lie below it | Sweep the leaves into heaps, watch the moon with rice cakes, harvest |
| Winter | Snow falls and settles on ground, trees and roofs; parts of the ponds and falls freeze, and the rest stays open | Build snowmen, throw snowballs, skate on the frozen ponds, sit at the great fires that burn at every fifth home |

`Ground` keeps a picture of the map from above with 256 × 256 cells: where snow is trodden down, where water freezes, where snow stays and where leaves lie. Pets leave tracks and break the ice, fires and scorched ground melt it, and new snow fills the tracks. Near falling water, whirlpools and lava nothing freezes. Frogs sleep in winter, butterflies stay away, and koi swim dimly below the ice. The drought of Groudon thins the snow of the whole map a little and melts it around itself.

### Small changes on the island

At dusk look for fireflies along the water. Butterflies stay by flower beds and take shelter in heavy rain. Koi swim and dive in the shallows. In Lantern Valley leaves drift along seven stretches of the stream and smoke curls above the houses. Walking on settled snow leaves alternating tracks which fill in over time. After a shower the temple bell roof drips for up to 16 seconds. A daylight rainbow fades over about half a minute. Loading a dry map does not trigger either effect.

The frame budget samples rendering cost and throughput every two seconds. Small details thin out under load, even on a fixed graphics preset. They return gradually after sustained headroom. Eco, reduced motion and background views use the smallest density. Session indicators stay visible.

## Reactions to the work

With **React to my work (3D)** (`pixelPet.spark3dReactions`, on by default) the island follows the project:

| Work | Island |
| --- | --- |
| Codex or Claude is working | Motes of light gather over the middle of the map |
| Checks are running | A blue seal turns on the ground |
| Everything that ran has passed | A pillar of light; every pet that is free roars once |
| You send a prompt to Codex or Claude | The temple bell answers with one soft stroke and blue light |
| Codex or Claude has finished a task | The circles above the altar call a legend, and the wave of its arrival rings the temple bell in gold |
| A check failed | Clouds cover the sky until the checks pass, at most ten minutes |

The island can still show a pulse at the temple when reactions are off. The mixer controls whether you hear it.

`ProjectMonitor` sees VS Code build and test tasks and the checks that Codex or Claude run (`checks.ts` lists the commands). A command with a pipe or `;`, or one that Claude runs in the background, does not prove its result and is ignored. `work-mood.ts` turns this into a few flags and three counters, and only those reach the page: no names, commands or output. Nothing is watched while Spark is hidden, and Spark never starts a task.

### AI Sessions

Expand **✦ AI Sessions** on the 3D island to see recent activity for this trusted workspace. **React to my work (3D)** controls both this list and its lantern carriers. The panel folds on narrow screens and disappears when there is no evidence to show. A gold diamond counts requests that need your attention in the original assistant.

| Signal | Guide |
| --- | --- |
| Working | Walking with a green lantern |
| Testing | Blue rings around the guide during a recognised test command |
| Needs approval | Waiting by the temple with a gold light |
| Completed | One lantern rises for a newly observed completion |
| Failed | Soft orange light after a reported error or failed test |
| Idle | Seated near the water when the map has a shore |

Spark samples the 12 most recently modified Claude Code and Codex logs discovered in the workspace, including terminal sessions. Numbers are local labels. Entries expire after five minutes without a recognised event. This is recent activity, not a count of running processes. A quiet log is never enough to infer idle or approval. Some versions omit permission events, especially Claude transcripts. Codex can also report them through existing Direct hooks. Spark installs no new hooks and cannot approve or reject anything. The panel receives the provider, number, state, a completion counter, an opaque local key, timing and recognised model and effort metadata. Opening it does not replay old completions.

After building, run `node tools/codex/spark3d-sessions.mjs` to check the real webview with **Demo** data.

In a side bar or a low panel (up to 430 px wide or 330 px high) the buttons, the boxes and the letters over the island are smaller, and the closed panel shows only the star and the numbers: **✦ 3 ◆ 1**. Its tooltip says the rest. `node tools/codex/spark3d-compact.mjs` measures 18 sizes and reports every button that is cut off, leaves the island or lies over another one.

Select **Set name** or click an existing nickname to edit it. Enter saves, Escape cancels, and clearing the name restores the default. Select the star to pin a row above other recent sessions. The last 100 nickname and pin preferences stay in this webview’s local storage. They are associated with the session, even when its display number changes. A pin does not keep an inactive session alive.

Working and testing clocks show time since the start of the current turn. Approval and idle clocks show time in that state. A completion or failure freezes the turn duration. The model and reasoning effort come from structured session events. Missing details stay blank or show a dash, including when the turn started outside the recent log window (up to 4 MiB on opening). Spark does not generate task names from chat text.

### The altar, the circles and the bell

Every map has a rocky mountain with an altar on top. A stair winds up around the rock, and broken pieces of an older temple float around it (`debris.ts`). In the valley the mountain stands on the hill behind the great hall, elsewhere `site` finds a free spot near the middle that hides no landmark; `raise` clears trees and stones from the way up. Two troops of spirits live at its foot, climb, kneel and come down again (`pilgrims.ts`). `divine.ts` adds the light: shafts of sun or moon that wander over the land with feathers in them, a halo and clouds.

A seal sleeps on the altar. When a turn of Codex or Claude ends, or when somebody prays, the circles of magic open (`magic.ts`, `CARD.circle`): nine lie one above the other up into the sky, three around the mountain, eight stand around the altar, and small ones come and go everywhere between them. They take the colours of the legend that is called. It is born in the middle of them in the way of its story (`advents.ts`), hangs there for a moment and comes down in one long arc. The wave of its birth runs over the whole island and strikes the bell, which hangs in a gate on a floating rock beside the altar. A finished task calls a visitor. On a map where everybody is present, one of them leaves and comes again.

The bell sounds once for each task. A ring of gold runs over land, water and houses to the far shore; the spirits bow and then let their lanterns go. When no legend is ready within nine seconds, for example because its model still loads, the circles break without one, so the news is never late. A tap on the bell rings it as well.

When you send a prompt, the bell answers with one stroke, too: its light is blue and a little fainter, and the spirits listen but keep their lanterns for the end of the task.

`turns.ts` reads what is added to the session logs of this workspace every two seconds, for up to twelve sessions at once and also for those in a terminal, not only for the one the pet follows. It looks only at the kind of each record: what a person sent, not results of tools, notes of the program or tasks of subagents. No text is kept. A turn that was interrupted, failed or belongs to a subagent does not count, nor does one that ended more than 90 seconds ago. Nothing is read while Spark is hidden, so the bell rings only while the island can be seen.

**Bell** in **Spark · Pets → Sound · 3D** chooses All events, AI completion only, or Off. The blue prompt stroke is softer than the golden completion stroke. Completion only excludes prompts, prayers, manual taps, celebrations and discoveries. Changing a slider never triggers a bell. Silent preserves the visual cues.

## Choosing pets

The house beside a pet in **Spark · Pets**, or **Keep here** on its card, makes it a resident (`pixelPet.residentPets`). There is no limit, and **Keep all** settles everybody who is shown. Residents arrive before any visitor in the valley and the arena, never travel home, and do not merge into another pet by themselves or on request. Their own changes of form go on.

The picker in **Spark · Pets** (`pixelPet.hiddenPets`) applies to both islands. `catalogId` in `lore.ts` maps the pets of the 3D maps to its entries; both Mewtwo and both Calyrex riders share one. In the valley and the arena a pet that is switched off walks away when it is free, and the others stay. A generation opens anew without it. A map without pets leaves the menu; the valley and the arena need at least three.

## Terapagos

Terapagos comes only in its strongest shape, the Stellar Form, and with a model of our own (`tools/codex/terapagos-model.mjs` builds `models/terapagos-stellar.glb`). A model that you import for its slot goes first. It joins once you have at least one model.

- **Arrival** (`Terastal.rise`): the ground lights up in the colours of eighteen types, jewels circle and close to a shell of crystal, and the shell breaks. Teraform Zero then runs outward and clears the weather.
- **Gifts**: up to four pets nearby Terastallize. Each takes one of its own types, wears the jewel of that type as a crown and has a faceted body for about half a minute, until the crystal breaks. Later it gives one more now and then. **Evolve** repeats Teraform Zero.
- **Tera Starstorm**: eighteen jewels feed one star, which comes down as a rain of light.
- **Spirits** stop to look, and some carry small shining stones for a while.

## Festivals and rare moments

`calendar` in `feasts.ts` reads the date of your computer. On New Year's Eve lanterns rise in waves and the bell rings at midnight. Over Lunar New Year the trees bloom pink and gold. Mid-Autumn night has lanterns for the full moon. Meteors fall on the nights of the Quadrantids, Perseids and Geminids. On other island nights a meteor shower (2 in 100) or, in winter, an aurora (3.5 in 100) may come. The lunar dates follow the Chinese calendar, which in rare years is a day off the Vietnamese one.

**Festivals and rare nights (3D)** in **Spark · Pets** (`pixelPet.spark3dFestivals`, on by default) turns them off. **Pixel Familiars: Preview a Spark 3D Festival** shows one now for two and a half minutes.

## Pet card

Double-click a pet, press its number, or press **I** (the ⓘ button) for a close-up with its card: types, official size, habitat, weather, power, moves, other forms and a short story in our own words. The arrows step to the next pet. The camera centres the pet in the part that the card leaves free. **I** hides the card, and the choice is remembered.

## Tour

**C** or the camera button starts a slow tour (`Director`). The camera glides on a wide rosette over the whole island and turns as it goes, once around in about five minutes. It never zooms by itself: the size stays as you left it, and pinching or **+** and **-** change it on the way without ending the tour. From afar, with the whole island in the picture, it mostly turns. The pets and spirits come along as they do anywhere.

It starts from rest where the camera is and joins its path over some seconds. **C** again lets it come to rest where it is; dragging or moving the camera ends it at once. `world3d-director.test.ts` fails when the size changes, when the speed changes by more than 0.004 half pictures per second within one frame, or when it leaves a part of the island out. With reduced motion the camera stays where it is.

## Sound

Open **Spark · Pets → Sound · 3D**. Choose a listening mode, then click the island if your browser needs a gesture to start playback. Press **M** or the speaker button to silence the entire mix, including the bell. Press it again to restore the last listening mode and your levels. The island pauses audio when hidden. The sound switch starts off.

| Mode | What you hear |
| --- | --- |
| Living World | Weather, wildlife, pets, combat and project events |
| Zen | A stream and light wind, with calls spaced at least 22 seconds apart |
| Deep Focus | Gentle surroundings and the completion bell if enabled |
| Rainy Day | Persistent rain and water with occasional distant thunder |
| Night | Insects, wind, quiet calls and a faint temple bell |
| Silent | Nothing, even when a task ends |

**Master** controls everything. Adjust Brook & sea, Wind & leaves, Rain & storm, Wildlife, Pets, Combat and Temple bell independently. Wildlife includes birds, insects and wind chimes. Turn off Combat for peaceful listening in Living World. The other listening modes already suppress combat. These are audio settings only, so Rainy Day does not change the sky. Each mode scales the saved levels. Older bell settings above 100% are capped at playback and the mixer adjusts the bell for quiet pet levels.

Walking and riding use the traveller's position and heading. Streams, waterfalls and woodland sounds move across the stereo field. Shrines have occasional wind chimes. Coastal maps add surf near the sea. Snow dampens the landscape. Overhead solid surfaces give short reflections and the mouths of the caves in Kanto and Johto give longer reflections. These locations use the existing scenery without adding rooms or walkable cave interiors.

Audio runs locally via Web Audio. The bundled recordings are the bell and brook. Use **Pixel Familiars: Import Spark 3D Cry** to choose local pet voices. Missing recordings stay silent. All channels share a compressor and soft peak limit. A reserved notification slot keeps combat from blocking a bell.

Run `node tools/codex/spark3d-mixer.mjs` after the build for the panel checks and offline listening examples under `dist/Spark-Audio`. Pass a single local cry file as the optional argument to include it in the examples. `node tools/codex/spark3d-sound.mjs` checks individual sounds, optionally with a folder of imported cries.

## Camera

The camera has a block of buttons of its own. The camera button or **K** folds and unfolds it, and the page remembers which. It holds turn, forward and back, zoom, tilt, slow turn, tour, watch and home. Turn, travel, zoom and tilt go on while you hold the button. **T** hides the other tools and leaves this block alone.

The pets come to the camera instead, unless you let them roam the whole map; see [In the picture](#in-the-picture). The camera stands still, as in 2D: the map fills the height of the panel, and neither pets nor duels move it. Only you do, unless you start the tour.

| Input | Effect |
| --- | --- |
| Drag, arrow keys | Turn and tilt |
| Two-finger trackpad swipe | Swipe down to move the view up, up to move it down. Horizontal swipes move the view in the same direction. |
| Two-finger touchscreen drag, Shift-drag, middle-drag, Shift and arrow keys | Move the camera in that direction |
| Pinch, Ctrl or Cmd and wheel, mouse wheel, **+** and **-** | Fingers together zoom out, apart zoom in, towards the pointer |
| Hold **W** / **S** or **▲** / **▼**; Option (Alt) and two fingers up or down | Travel forward or back |
| Hold **A** / **D** | Move the view to the left or to the right; around the pet in a close-up or while watching |
| **X** or **Duel** | Start a duel |
| **R** or **⟳** | Turn slowly around the spot in the middle, or stop |
| **V** or the eye button | Watch one pet, or stop |
| **F** or the four arrows | Let the pets roam the whole map, or call them back into the picture (`pixelPet.spark3dRoam`, off by default) |
| **T** or the button in the top right corner | Show or hide the map picker and all other buttons. They start hidden, and the choice is remembered. Every key works either way |
| **C** or the camera button | Tour the island slowly, or stop |
| **0**, Escape, Home | Back to the opening view |
| Number key | Close-up of a pet; leaving it restores the view from before |

Travelling forward first brings the middle of the picture closer, then carries the camera on over the map in the direction it looks (`approach` in `scene.ts`). The slow turn is off by default. It keeps the tilt, the zoom and the spot, takes about two minutes for a circle, and waits while you drag. The page remembers the choice (`spark-3d-spin`).

### Watching a pet

**V** or the eye button lets the camera float along with one pet, as in an aquarium. The bar at the bottom names it: **‹** and **›** (or **B** and **N**) go to the previous and next pet, and a tap on any other pet goes over to that one. Drag to look around it and zoom as usual. When a tree or a building covers the pet for a while, the camera floats slowly round to an open side, unless you turned it yourself in the last ten seconds. When the pet leaves the island or is absorbed, the camera drifts on to another one. **V**, Escape or **×** glides back to the view from before; moving the camera away with two fingers ends it and leaves the picture where it is.

Each map remembers its own view in the storage of the page (`spark-3d-views`).

### Walking on the island

A small traveller stands on every map. The walking button, **P**, or a click on the traveller brings the camera down into its eyes; **Esc** or **P** flies back to the view from before.

| Input | On foot |
| --- | --- |
| **W A S D**, **↑ ↓** | Walk; with **Shift** run |
| **← →**, drag, two fingers | Look around |
| **Space** | Jump; hold it to rise under the paper umbrella, let go to float down |
| **R** or a click on a pet nearby | Ride it, or get off |
| **G** at the altar | Pray |
| **F**, pinch, wheel | Through its own eyes, or from behind and how far |
| **E**, **Enter** | Call to the closest pet within 22 m, which turns and answers |

The camera buttons work as well: forward and back walk, turn and tilt look. The bar at the bottom names the closest pet, its distance and its direction. The traveller is 1.6 m tall on the scale of the pets, so a giant looks like one.

`Hero` climbs ledges up to 3.4 units by itself, swims, slides past trunks and walls, and is pushed aside gently by pets. `Solids` is built from the triangles that are drawn, so bridges, beams of gates, roofs and stairs carry it, and it can walk through a gate. Where nothing leaves a way out it is lifted on top after a moment. Over the void and over lava the air carries it and blows it home, so it cannot fall off the map.

**Riding.** **R**, or **Ride** in the bar at the bottom, takes the traveller up on a pet that is a few steps away. The pet goes where you look: **W** forward, **Shift** faster, **Space** up and **Q** down for those that fly, a leap for those on land. Kyogre stays in the water. **E** lets it roar. It neither fights nor leaves meanwhile. Mewtwo, Deoxys, Hoopa, Necrozma in its own form, Terapagos, Eternamax and both Calyrex riders carry nobody. `node tools/codex/spark3d-ride.mjs <models dir> <output.png> [pets]` draws riders in their seats.

**Praying.** Climb the stair and press **G** before the altar. The traveller kneels, the circles open, and a legend that is away comes through them. It stays for good. Pray again as soon as it is there, as often as you like; a prayer that is said earlier follows by itself. When everybody is there already, one of them leaves and comes again. `node tools/codex/spark3d-stage.mjs` draws arrivals, the circles, relics, moves and the altar as contact sheets.

**Relics.** Every legend has left something on the island (`relics.ts`): the Rusted Sword of Zacian in its stone, the Azure Flute of Arceus, the Light Stone, a broken capsule. All 34 lie in the valley and in the arena, and each generation has those of its own pets. Walk up to one and press **G**, or click it from above, to wake it: the circle of its legend opens around it, and its legend answers with a roar, or comes through the circles above the altar when it is away. The page remembers which ones you have found. The star button, or **L**, sets a light over the next one that is missing. Whoever finds the last one lights all of them.

While somebody walks, the pets no longer keep to the picture (`World.roam`): one after the other they step into light and appear somewhere on the map, far from each other, and then prefer distant places. When fewer than two are within 24 units of the traveller, the next one appears nearby, so nobody walks for long without meeting anyone. Back above the map they gather in the picture again.

The camera over the map is orthographic; the traveller sees through a lens (`perspective`). `Shot.lens` joins the two: a very long lens shows the same as the still camera, so the glide only shortens it. Outlines, sky, rain and light columns have their own rules through a lens. `node tools/codex/spark3d-walk.mjs [models dir] [party] [season]` walks through the built page and takes pictures in `dist/`.

## Who lives where

`LINEUPS` in `evolution.ts` follows the stories, so a map holds as many pets as its story has. Choose Gen 1–9 in the island menu; the numbered ⇄ button switches between the two groups of Gen 4.

| Gen | Pets | Changes of form |
| --- | --- | --- |
| 1 | Mewtwo ♂, Mewtwo ♀ | ♂ to Mega Mewtwo X, ♀ to Mega Mewtwo Y |
| 2 | Lugia, Ho-Oh | – |
| 3 | Groudon, Kyogre, Rayquaza, Mega Latias, Mega Latios, Deoxys | Primal Groudon, Primal Kyogre, Mega Rayquaza, four Deoxys formes |
| 4 | Dialga, Palkia, Giratina, Arceus | Origin Forme of the first three |
| 4 (2) | Regigigas, Heatran | – |
| 5 | Reshiram, Zekrom, Kyurem | Kyurem absorbs one partner and becomes White or Black Kyurem |
| 6 | Xerneas, Yveltal, Zygarde Complete, Hoopa | Mega Zygarde |
| 7 | Solgaleo, Lunala, Necrozma | Dusk Mane or Dawn Wings with a partner, then Ultra Necrozma |
| 8 | Zacian, Zamazenta, Eternatus, both Calyrex riders | Eternamax Eternatus |
| 9 | Koraidon and Miraidon, always ready for battle (Apex Build, Ultimate Mode); Terapagos in its Stellar Form | Tera Jewels, given by Terapagos |

Koraidon and Miraidon use their other form (`spare`) only when the model of the battle form is missing.

One pet transforms every 15 to 30 seconds, and only one at a time. **Evolve** or G starts one now, for the pet in the close-up if there is one. The button glows while the change or the duel you asked for is on its way, and the line at the bottom says why when none is possible. Each kind of change has its own ceremony (`Rite`): the rainbow shell and sign of Mega Evolution, magma and Ω, a waterspout and α, meteorites and Δ, clockwork for Dialga, torn space for Palkia, shadow for Giratina, and so on. After about half a minute the pet returns, and an absorbed partner steps out of the light. Deoxys keeps moving between its formes. A pet without a second model in the collection has an awakening instead (`AWAKENINGS`): a ceremony and an aura for 15 seconds, on the same body.

Files reach the page as buffers (as text only in the native miniplayer). To keep the picture moving, `imported.ts` reads only the clips that a pet uses, sends textures to the GPU in strips, and shares one pair of shaders between all models. Models load one at a time. The map opens when the ordinary forms are ready, and the other forms follow in the background; a form can be taken only after its model has loaded. Both Mewtwo share one file and get a model each, because a model holds one pose. Leaving a map releases its GPU resources. A form without a file is not offered, and a pet without any is skipped.

### Overdrive and Active Mode

Five pets have two states, and their bodies show which one they are in:

| Pet | At rest | In full power |
| --- | --- | --- |
| Reshiram | White, the turbine in the tail is grey | The turbine burns orange, the ends of the mane and the tail turn red |
| Zekrom | The tail and the crest are dark | The tail and the crest shine blue |
| White Kyurem | White, no tubes | Burning tubes from the shoulders into the tail, glowing bands, red plume and wing |
| Black Kyurem | Dark, no tubes | Blue tubes, a blue tail with discharges, blue light on the arm and the horn |
| Xerneas | Neutral Mode: pale blue antlers | Active Mode: golden antlers with shining colours |

The power wakes when the pet prepares or uses a move, holds a beam in a duel or is awakened (**Evolve** or G), and for the dragons also while they fly, because the tail is their engine. Kyurem has it for 14 seconds after a fusion. It goes out 8 seconds after the last effort. The parts light up one after another, and the tubes grow from the shoulders to the tail.

The parts are found by their number of corners, because the files do not name them. Another file for the same pet is drawn as it is, without the two states. `tools/codex/spark3d-overdrive.mjs` renders both states side by side.

## Moves

A pet that is hit shows it (`reel.ts`): it is bent away from the blow, swings back on its feet and comes to rest, the air cracks like glass where it was struck, light in the colour of the move runs over the body, and dust is thrown up behind it. `Vfx.wound` draws space that breaks: cracks, then a gash with another sky behind it, then splinters. Spacial Rend, the scenes of Palkia and Giratina, and every transformation use it.

A pet first turns until it faces its target, keeps facing it while the move lasts, and the target looks back. It picks only a target in its line of sight that nobody else is busy with, and only a move that can reach it: blades of rock do not chase a pet high in the air. A target may step aside. The move then flies on past it, strikes the ground behind, and leaves the target alone. `world3d-calm.test.ts` fails when a move starts off its line or a dodged one hurts.

Moves touch the island. Fire scorches, ice freezes ground and water, blows crack the earth and throw stones, beams draw dust or spray along their way, wind bends grass, and some moves let plants bloom or wither. The marks (`Scars`, at most six) fade after a while and answer each other: water puts out embers, fire melts frost, lightning runs through wet ground, and Roar of Time turns them back.

Each form knows the same moves as in 2D ([list](SPARK-SKILLS.md)); a test compares the two. The first move is the signature and comes up most often. A move is a function of its progress, so it looks the same at any frame rate: `fly` draws it on the way and `hit` after it lands. `touch` moves the user: it rushes, leaps, dives, vanishes and comes back behind the target, or steps back to make room for a beam. The camera comes closer for signature moves and transformations unless you have zoomed.

`node tools/codex/spark3d-show.mjs <models folder> <output.jpg> moves|forms <page> <pet id|all>` draws film strips of moves or transformations.

Eternamax Eternatus does not move its body in a fight, as in the story. It stays level in black clouds with red lightning, and only the hand with five fingers turns to the target, closes around the light in its palm and opens to fire.

## Pet geometry

All pets face local +Z. Dialga, Palkia, Giratina and its Origin Forme, Primal Groudon and Primal Kyogre have procedural bodies for an empty collection. Every other pet and form needs its GLB.

Run `node tools/codex/spark3d-cosmic.mjs --video` to capture a rotating view of the trio.

Their bones follow the simulation heading. Camera rotation only changes projection. Run `node tools/codex/spark3d-angles.mjs` to inspect each model on a plain background from four angles at a fixed pose in `dist/spark3d-angles.png`.

Drag vertically or use the up and down arrows to tilt the view. Home resets both angles. Double-click a pet or press its number with the canvas focused for a live close-up from the reference angle. Drag to inspect it and press Escape to return. The same mesh, skeleton, simulation and materials run in both views.

The renderer builds closed cross sections and smooths shared normals on curved parts. Each eye, claw, tooth and fin has geometry. The material shader computes the patterns in local coordinates before lighting. Eye movement, wrist bends and tail motion use the same joints in both render passes. Reference images are used only by the comparison tool.

Run `node tools/codex/spark3d-review.mjs groudon.jpg kyogre.jpg --video` with two local reference images to capture the comparison and a scripted motion study. Neither the reference images nor the study are packaged.

## Check it

After building, run `npm run test:spark` for offline audio, the Chromium island, repeated map swaps, collection settings and audio preview. CI runs these checks with Playwright Chromium. For a longer run, use `node tools/codex/spark3d-memory.mjs 60`. Each cycle loads the fixture twice on different maps, checks the live WebGL object counts and samples collected JS heap plus backing storage. The final sample must be within 12 MiB of the second cycle. This checks retained memory, not peak GPU bytes.

Run `node tools/codex/spark3d-poses.mjs <models folder> <output.png> [slot numbers] [yaw]` to draw imported pets in seven fixed poses. It only reads the GLB files.

`npm test` covers every map, pet proportions, habitats, line-ups, moves, transformations, models, bounds and a long simulation. `node tools/codex/spark3d-smoke.mjs` runs the built page in Chromium with the panel's security policy, including both fallbacks. Set `PIXEL_PET_BROWSER` to choose a browser. It needs a GPU and writes `dist/spark3d.png`.

The native Windows miniplayer reads the setting when it opens; 3D has not been tested there yet.

Run `node tools/codex/spark3d-dialga.mjs` to inspect the head, cheek guards and stance at three angles in `dist/dialga-study.png`.

### Three seals in Lantern Valley

Stones rise from the central lake and assemble into a bell shrine that floats above the water. The Valley camera and traveller stay in place. Sunwake appears at 05:30–05:50 and Moonwell at 21:30–21:50 local time. The first visit also shows a three-minute preview. Tap the cluster of floating lights in the centre of the lake to summon it again, or choose either preview in **Settings → World** while viewing Valley.

Tap the bell when it flashes gold. Each successful beat lights one seal. Misses keep your progress. The third seal calls nearby spirits to bow and release lanterns. The sky glows for about 28 seconds. Then the shrine separates into stones that rise and fade over 4.5 seconds. Finishing a ritual keeps that scheduled appearance quiet until the next window. Tap the lights on the lake to summon it again at any time after it disappears. With reduced motion, the shrine appears fully built and the bell accepts three taps without timing. Lantern Valley requires at least three enabled pets.

**Resonance.** Open the small selector at the lower left of the Valley before the first successful strike. Pick up to three pets from the current visitors, then press **Done**. Auto completes the numbered slots, preferring a matching trio. The first seal remembers the three voices for this ritual even if someone leaves or changes form. The pets remain free to roam.

| Voices in any order | Blessing |
| --- | --- |
| Dialga, Palkia, Giratina | Time Rift opens two portals and briefly slows the scene. |
| Groudon, Kyogre, Rayquaza | Stormbreak sends up spirals of fire and water that clear into a rainbow. |
| Ho-Oh, Lugia, Xerneas | Rebirth brings a shower of blossoms, leaves and feathers. |
| Other groups | Lantern Night colours the lanterns with the pets’ own colours. |

Only pets available in the current 3D collection can take part. Stormbreak and Rebirth require imported models. Reduced motion skips the time slowdown and screen distortion.

Turn off **Snow & ice sparkles** (`pixelPet.spark3dGlitter`) to hide the flickering white points on snowy surfaces and ice. This preserves snow cover, snowfall and the seasonal activities.

### Ancients

Behind Lantern Valley lies a range of mountains with an old temple, gates, waterfalls and a glowing seal. It is a god that was bound there. From time to time the seal breaks and the mountains stand up: the first time after about four minutes, then about every 25 minutes. The first and so far only one is the **Stone Ancient**, with a white mask, a sun for an eye, a broken halo, and a lost city on its back. The whole story takes about 117 seconds and needs no input. A line below the picture says what happens:

1. The seal on the mountains cracks. Light breaks out of the ground, animals flee, and spirits gather.
2. Two hands of stone rise out of the mist and take hold of the edge, one finger after the other.
3. The mountains stand up in three heaves. The highest peak turns out to be a head. A great circle is written behind it, the ten pieces of its halo form on it in pairs from below upwards, and the eye opens.
4. It digs out rocks, winds up with them in its palm and throws them. Then it looks at the Valley with the heat of a sun. The pets break the rocks and hold one shield of all their emblems.
5. **The strike.** The hand that throws no rocks closes beside the head. The shoulder rises over the Valley and the fist falls like a meteor, with shoulder, arm and fist in one straight line. The other hand holds on to the edge. The pets hold five barriers in its way, bowls of light that are real shapes in space. Each is larger than the one before and built differently: a honeycomb, turning squares, a flower of circles, a broken lock, and the great one with bands of runes. Four of them break. Each costs the fist speed, so it needs longer to the next one, which also holds longer. The last one cracks; the pets gather their power, set it right, and throw the fist back.
6. **The sealing.** The emblem of each pet flies out and nails a chain of light into the stone. The Ancient fights the chains while a great seal opens in the sky and falls around it. When it lands, the eye goes dark, the ban is stamped on the mask, and the giant is forced back into the mountains. The seal stays on them until the next time.

- **The camera** keeps its angle, but steps back while the Ancient stands there. *Wake the Stone Ancient now* also turns the camera to the mountains and brings it back afterwards; whoever moves the camera meanwhile keeps their own view. The slow rotation (R) pauses. By itself the Ancient only wakes while the camera looks towards the mountains.
- **Sound.** Enable sound (M) and choose **Living World**. The Combat slider controls the Ancient, independently of the weather and temple bell. The eye opens with a distant call and a close roar. The brook and wind drop under heavy blows and return as the echo fades. The eight local mono clips in `audio/ancient-*.wav` were edited from six original Sound effects (call, roar, stone, beam, iron and glass). The halo combines ringing links with glass fragments and the mountain grinds with overlapping shards of rock. The still portrait is silent.
- **From the other side** the range would stand in front of the island, so there the haze hides it while it sleeps. The giant itself is closed on every side, and the seal belongs to it, not to the camera.
- **Settings:** *Let an Ancient wake by itself* (`pixelPet.spark3dAncients`, on by default) and *Wake the Stone Ancient now* in **Spark · World**. Switching it off during a visit sends the Ancient back.
- **Reduced motion:** it never wakes by itself. Called by hand, it stands still for a while and is a range of mountains again.
- **Code:** `colossus-body.ts` (the body, its shader), `colossus-pose.ts` (its joints, and `Weight`, which moves them like heavy stone), `colossus.ts` (the story), `colossus-view.ts` (WebGL, and the sleeping range), `ancient.ts` (when it wakes). About 113,000 triangles in one mesh, made in slices after the Valley has loaded and removed with it. `spark3d-ancient.mjs` plays the whole visit.

### Disasters of the legends

Seven legends can change the whole of Lantern Valley for less than a minute. Everything returns to how it was afterwards. A line below the picture says what happens.

| Legend | What happens | Seconds |
| --- | --- | --- |
| **Dialga** | A great dial of light appears over the Valley and time stops: pets, water, rain and leaves stand still, colours fade, and only Dialga keeps its own. Then the last eight seconds run backwards, and forwards again until the present is reached. | 30 |
| **Palkia** | Lines of light cut the island into seven pieces with open sides of earth and stone. They drift apart in a violet space, with whatever stands on them, and find their places again. | 37 |
| **Giratina** | The Distortion World opens and a second Valley hangs upside down in the sky. It mirrors the real one, without its warmth. Stones and water rise and fall between the two. | 41 |
| **Groudon** | The ground splits open from where it stands. Lava looks for the lowest way down to the lake, runs over the terraces and boils the water. It cools into black stone, and grass closes over it. | 46 |
| **Kyogre** | The sea rises over the village, the bridges and the lower courts and falls over the edge of the island. Only the high courts stand above it. | 45 |
| **Rayquaza** | A storm closes around the island and the Valley lies in its eye, with lightning, rain and wind that bends the trees. Rayquaza opens it again. | 41 |
| **Arceus** | Heavenly light comes down. The land goes back into light and is shaped again from the middle outwards, greener and full of flowers, until the season takes over again. | 43 |

- **When:** the first after about nine minutes, then about every half hour, if one of the seven is there and nothing else is going on. Fights, the Ancient, the Seal Tower and the shrine wait for each other.
- **By hand:** choose one under *Disasters of the legends* in **Spark · World** and click *Call it now*, or run **Pixel Familiars: Call a Disaster of the Legends (Spark 3D)**. A legend that is not in the Valley is called by the altar first.
- **Settings:** *Let a legend change the Valley by itself* (`pixelPet.spark3dDisasters`, on by default). Switching it off while a disaster is under way lets the Valley heal at once.
- **The camera** keeps its angle and its zoom. For Giratina and Rayquaza it steps back, so the sky fits into the picture, and comes back by itself.
- **Nothing is changed for good.** The simulation keeps the real map all the time; the shaders move and colour what is drawn. Only the flood tells the pets how high the water is, and only the stopped time stops them.
- **Reduced motion:** the disasters rest, by hand as well.
- **Code:** `cataclysm.ts` (the stories), `cataclysm-view.ts` (chart of the land, shaders, sea, clouds, cut walls, and the tape for time, at most 72 MB and only while time stands still), `disasters.ts` (when they come). What they need on the graphics card is made in slices during the omen and removed afterwards. `spark3d-disasters.mjs` plays all seven.

### Ruins of the lost age

Five buildings of a forgotten civilisation can appear over Lantern Valley for about a minute, at changing places. Each does something else with the pets that are there, and nothing of it stays. A line below the picture says what happens.

| Ruin | Where | What it does | Seconds |
| --- | --- | --- | --- |
| **Celestial Gate** | Between clouds: in the sky behind the island, beside it, or in front of its edge | The emblems of the pets fly into its seats and are its keys. The doors and two wings of marble open, a stair comes down, birds of light circle over the island, and every pet is blessed. | 56 |
| **Court of Judgement** | Over open water, in the sky behind the island, or in front of its edge | A sword in stone carries a pair of scales, with eight hooded judges around it. Up to three pairs of pets step on the pans, in their true size. The beam leans to the side with the higher sum of base stats, the line names both numbers, and the heaviest of all is crowned. Pets that are too large or busy send their emblem. | 35 to 62 |
| **Void Tomb** | Over the courts, high above the island, or in front of its edge | A coffin of stone hangs in nine chains. Something inside pulls: five to eight chains break in a different order every time, and the lid opens. The ninth always holds. The pets forge the others anew, and the tomb goes back into the void. | 61 |
| **Star Observatory** | Over the island or in front of its edge | Each pet has a star above it. Five rings turn until each runs through the stars of two pets, and follow them as they walk. Twice the observatory reads the figure that the pets make: the Lone Star, the Twin Stars, the Hearth, the Serpent, the Crown, the Twin Camps or the Wide Sky. Then the rings stand in one line and the stars fall to their pets. | 57 |
| **World Tree** | Out of one of eight places with open water | It grows in a few breaths. Fourteen roots creep over the land, around whatever stands there and first towards the pets. It blossoms, a fruit ripens for each pet, the leaves turn to gold, and everything draws back into the water. | 57 |

- **When:** the first after about six minutes, then about every twenty. All five come before one comes again.
- **Where:** every ruin has several places (`settle` in `ruin.ts`), seen from the viewer and moved inwards in a narrow panel until the ruin fits. It takes one that is far from where the last two stood in the picture.
- **Meanwhile:** Fights, the Ancient, the disasters, the Seal Tower and the shrine wait for each other.
- **By hand:** choose one under *Ruins of the lost age* in **Spark · World** and click *Raise it now*, or run **Pixel Familiars: Raise a Ruin of the Lost Age (Spark 3D)**. Whoever looks at something close sees the whole Valley until the ruin has gone.
- **Settings:** *Let ruins appear by themselves* (`pixelPet.spark3dRuins`, on by default). Switching it off while a ruin is there sends it away.
- **The camera** keeps its angle and steps back if the ruin is higher than the picture.
- **Nothing is changed for good.** Only while the World Tree stands, pets go around its trunk.
- **Reduced motion:** no ruin appears, by hand as well.
- **Code:** `ruin.ts` (what all share: stones, chains, light, guests), `ruin-gate.ts`, `ruin-court.ts`, `ruin-tomb.ts`, `ruin-stars.ts`, `ruin-tree.ts` (one story each), `ruin-stone.ts` (tools for building), `ruin-view.ts` (WebGL), `ruins.ts` (when they come). The mesh is on the graphics card only while its ruin lasts. `spark3d-ruins.mjs` plays all five.

### Rare signs in the sky

Seven signs can come over Lantern Valley, for about a minute each. They are so rare that a viewer may wait for days. A sign repaints the sky, changes the light and the weather of the whole Valley, and every pet answers it.

| Sign | Rarity | What happens | What it may bring |
| --- | --- | --- | --- |
| **Rain of soul stars** | Rare | Stars fall as souls, rise again as small flames and look for the legends they knew. | The World Tree |
| **Red moon** | Rare | The moon rises like blood. Old grudges wake, and fights come sooner. | The Void Tomb |
| **Total eclipse** | Very rare | The moon covers the sun, the stars come out by day, and a diamond shines on the ring. | The Star Observatory |
| **Two moons** | Very rare | A second, blue moon rises. The lake lifts to both of them in drops, and a pale bow joins them. | The Celestial Gate |
| **Nine worlds in line** | Legendary | Nine worlds find one line. Their light goes through all nine into the lake, and each pet gets a share of it. | Arceus makes the land anew if it is there, otherwise the Court of Judgement |
| **The sky torn in two** | Legendary | The sky cracks like glass and tears from side to side. Another one looks in, and leaves and water fall upwards. | Giratina or Palkia reaches through, otherwise the Celestial Gate |
| **The last day of the Valley** | Mythic | A burning world falls. All pets, whoever they were to each other, stand together and break it. Morning follows. | The Ancient of the mountains |

- **When:** luck is asked for the first time after eight minutes and then every five, only while the Valley is quiet. In an hour of watching, a rare sign comes with a chance of 20 % for each kind, a very rare one with 7 %, a legendary one with 2 % and the mythic one with 0.6 % (`ODDS` in `choices.ts`). Legends whose story belongs to a sign make it three times as likely.
- **What follows:** a few seconds after a sign has ended it calls the next event, if the viewer lets such events happen. After a rare one that came by itself this is a matter of luck.
- **The almanac:** *My collection* in **Spark · System** lists what has been seen, when for the first time, and how often.
- **By hand:** choose one under *Rare signs in the sky* in **Spark · World** and click *Show it now*, or run **Pixel Familiars: Show a Rare Sign in the Sky (Spark 3D)**.
- **Settings:** *Let signs come by themselves* (`pixelPet.spark3dSigns`, on by default). Switching it off while a sign is there sends it away.
- **The camera** keeps its angle and shows more of the sky while a sign is there.
- **Reduced motion:** no sign appears, by hand as well.
- **Code:** `sign.ts` (the seven stories and what they do over the land), `sign-sky.ts` (the shader of the sky), `signs.ts` (when they come and what follows), `wonder.ts` (what signs and ruins share). `spark3d-signs.mjs` plays all seven.

### The will of the legends

The legends know each other. What they feel begins with their stories (`TIES` in `bond-book.ts`): Latias and Latios stand by each other, Groudon and Kyogre are enemies, Reshiram and Zekrom keep away from Kyurem. From there it grows with what happens on this island.

- **They remember.** Every fight counts for both. Whoever lost the last one may set out to even the score; the line below the picture names it.
- **They stand by their friends.** Friends do not fight each other. A friend that is near holds its power over the one who is about to be hit, so only 30 % of the blow gets through. It steps into a clash on that side, and comes to whoever lies on the ground.
- **They hold ground of their own.** A pet that likes a place can claim it. When somebody else settles there, it comes to defend it, or gives it up to one that it fears.
- **They keep away from the strong**: from one that has harmed them in their story, that has beaten them again and again, or that is far heavier in base stats. With a friend at its side a pet stays.
- **They make peace.** Rayquaza ends most fights between Groudon and Kyogre, Zygarde those between Xerneas and Yveltal, Arceus those between Dialga and Palkia. A danger that all have shared, such as the Ancient, brings them closer.
- **What is kept:** the feelings, the score of each pair and who holds which place are part of the journal, so they outlast VS Code and are in the backup. No story is ever turned around: rivals may respect each other, but do not become friends.
- **Where to see it:** the card in a close-up tells *Stands by*, *Against* and *Will not forget*. *Bonds of the legends* under *My collection* in **Spark · System** lists the strongest and lets them forget everything.
- **Settings:** *Legends remember and choose for themselves* (`pixelPet.spark3dWills`, on by default).
- **Code:** `bond-book.ts` (plain data, also checked by the extension), `bonds.ts` (what they do and what can be seen of it).

### What the legends do to the ruins and the Ancient

The powers that are in the Valley also touch what comes to it (`influence.ts`). Rain, sun, frost and lightning, from the weather or from a legend, wet, heat, freeze and charge the stone of the Ancient. Worn stone gives way sooner: its fist presses less, and the last barrier throws it back earlier.

| Ruin | Power | What it does |
| --- | --- | --- |
| **Celestial Gate** | Space (Palkia, Hoopa) | Turns the lock, and another world lies behind the doors. |
| **Court of Judgement** | All of them | Each pan answers the pet that steps on it with its own element. |
| **Void Tomb** | Void (Giratina), time (Dialga), forge (Arceus) | Pulls at the chains so they break sooner; stops one in the moment in which it breaks; forges all nine at once. |
| **Star Observatory** | Sun (Solgaleo), moon (Lunala), darkness (Necrozma) | Burns or rises in the middle of the rings; drinks the light of all stars. |
| **World Tree** | Rain (Kyogre), sun (Groudon), death (Yveltal), life (Xerneas) | Wakes a thousand blossoms; turns the leaves to gold before their time; withers a part of the crown; gives it back. |

### Isles and chains around the Valley

Twenty isles hang in the air around the island (`moorings.ts`). Four of them carry a tall stone with the old ban, and the chains of the Ancient are nailed to these. Nobody lives there. They tremble when the Ancient pulls. Who zooms in can move the picture up and to the sides beyond the edge of the island, so its face can be seen in a low panel as well (`beyond` in `scene.ts`).

### Seal Tower

Open the Valley tools (T) and click the gold diamond to call a floating astrolabe over the western channel. Right-click the diamond to open the constellation journal or switch automatic appearances on and off. The first automatic visit is due after three minutes of Valley simulation and the next is due twelve minutes after each summon. Automatic visits wait while the bell shrine, journal, film, walk or pet view is open.

Existing journeys, spells, transformations and duels finish first. Once the entire active roster is free, the pets rise together into the ring. The tower holds the roster steady through the ritual, traces a constellation and releases everyone. It dissolves within five more seconds. Release cancels early. Changing maps or removing a participant cancels the ritual. A 45-second timeout also releases everyone if the group cannot settle.

The rings expand to fit the current model dimensions, including changes to the pet size slider. Pet scale stays the same during capture, resistance and release. Large groups can extend beyond the view, so zoom out to see the outer rings. The tower does not move the camera.

**How it rises.** The altar is written on the water first: two circles of magic, light that runs in from all sides, and a column. Then 128 stones come out of the lake in one wide whirl, course by course: a torn piece of land, three round steps, a lotus, four broken pillars that hang in the air, a cord with folded paper, and the great ring, which closes from the top down both sides with a spark for every stone. The last one is the seal, a clear stone in golden leaves. `seal-stone.ts` builds the stones and holds their shader; every stone turns around its own middle. This takes 6.4 seconds.

**How the pets answer.** No two legends share an effect. Each has an emblem of its own (`sigils.ts`), a night sky in its colour, an answer out of its story (`POWERS` in `seal-powers.ts`), and its own beam. Time stops and ticks backwards around Dialga, Giratina reaches out with six arms among islands that hang upside down, Lugia keeps its three treasures, the moon goes through her faces around Lunala, Regigigas pulls at the ropes that moved continents. Stronger forms add to the answer of their kind (`FORMS`). A test compares what is drawn for all 34. The auras of everyday life use the same emblems where several pets used to share a picture.

**How it goes.** When the seal opens, the great ring becomes a window on the night, and the chart is drawn in it star by star. Then the stones turn to gold dust, from the seal outwards, and `afterglow.ts` takes over for 21 seconds: the chart stays over the Valley, petals fall, a circle fades on the water, and a light goes from the stars to each pet and gives it its emblem. Nobody fights or changes form during the first 14 seconds. If the ritual is called off, the stones sink back into the lake instead. Reduced motion skips the flight, the pull and all of the moving lights.

Every distinct set of pet IDs earns a chart in **Stars**. Order and evolution do not change the chart. The drawing is generated from all the IDs. Names and the six mark families can repeat. Dialga, Palkia and Giratina together yield Eclipse, the Hoenn trio yields Aurora, Ho-Oh and Lugia yield Moon garden, and Groudon with Kyogre yield Twin flame, in that order of precedence. Other groups can yield any family, including Frost crown and Sunfall.

When auras are enabled, each pet wears its own emblem above it, in a thin hoop of the colour of its latest group. Charts, marks and the automatic appearance setting are local to the webview when storage is available.

### Beyond the Valley

- In Lantern Valley press **P** to explore. Hold **Space** to rise, **Shift** for speed and **Q** to dive beyond the shore. The traveller and flying mounts can cross the valley rim. The outer limit is 135 units from the centre and the flight ceiling is 86 units.
- **B** catches a current up to the landing on the Stone Ancient’s right shoulder. Steer to break away, or press **B** again to cancel. On the mountain or on a mount, **B** turns the camera towards the heart or its landing. Follow the inlaid floor on foot. **G** by the crystal wakes the mountain, including during the bell shrine. Use **G** again there to calm it. The head, shoulders and back carry the traveller as the body rises. The open eye follows a nearby traveller and accepts **G** within 16 units.
- **R** mounts or dismounts a nearby available pet. **1–4** use the first four moves of that form where available. Aim with the camera. Targets in a forward cone take priority over the distant aim point. Against the risen Ancient, aim for the eye or chest. Three hits normally end the visit early. Self-directed moves do not add hits.
- During a visit, **H** calls an eclipse (two hits), **Shift+H** a blood moon (five), or **J** the World Tree (roots take one hit off the requirement from 18 to 48 seconds). The soul rain sign can also be selected in World. Choose one overlap at a time. A lit seal at the lake shrine reduces the requirement by one, down to a minimum of one. Other events still wait for a quiet valley.
- The playable surfaces come from the existing stone mesh, indexed in the local coordinates of each moving part. The animated arms, fingers and halo are outside the walking surfaces. The vault is part of the same scene. Run `node tools/codex/spark3d-beyond.mjs` after building to check the flight, vault, eclipse and return.

### Usage on the phone

**Spark: Kết nối điện thoại** shows a code for Spark on Android. One scan is enough: the phone keeps the key in the Android Keystore and VS Code keeps it in its secret storage, for up to four phones. From then on a window in which the extension is active, because one of its panels was shown or one of its commands was run, listens on one fixed port of the local network, TCP for the numbers and UDP for a phone that looks for the Mac after an address change. Every frame is sealed with AES-GCM, and only a device with a key gets an answer. Without a remembered phone no port is open. Of all windows, the one that made the code answers; another takes over when it closes. **Spark: Quên điện thoại đã ghép** removes every key. Only usage numbers, model names, CPU and RAM and the state of the work are sent: the counters of finished turns and sent prompts, and for each session its tool, number, model, state and times. Names, prompts and answers never leave the computer, and the phone cannot control a session. The phone rings the bell for a finished turn and names the session. In the background it does so only when the user turns on the watch, a foreground service with its own notification that stops when the game opens.
