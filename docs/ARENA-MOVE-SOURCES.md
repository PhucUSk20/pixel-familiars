# Spark Arena movement references

## Coverage and reproduction

Shrine and Random combine historical learnsets for 46 represented forms. The data contains 438 different move names before battle substitutions. This does not represent a legal four-move build in any single game. Auto uses the damaging subset for free encounters. Cinematic duels keep their scripted attacks.

Run `node tools/codex/import-arena-moves.mjs` from the repository root to build the offline dataset. The importer caches the [PokéAPI CSV tables](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv) in `dist/arena-data`. Each input hash is recorded in `extensions/codex/arena-move-data.ts`. Run `node --import tsx tools/codex/arena-catalog.mjs` for a searchable local catalog. No network requests are made by Arena.

The [learnset table](https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/pokemon_moves.csv) provides species and form membership. [Move metadata](https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/move_meta.csv) and [move flags](https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/move_flag_map.csv) inform shared visual effects. The simulation uses continuous timers and does not reproduce every secondary effect, stat, ability, item requirement or official battle rule.

The local rotation includes the [Crowned form substitutions](https://bulbapedia.bulbagarden.net/wiki/Game-exclusive_move), [Mega Zygarde's Nihil Light](https://bulbapedia.bulbagarden.net/wiki/Nihil_Light), and [Ultra Necrozma's Z-Move](https://bulbapedia.bulbagarden.net/wiki/Light_That_Burns_the_Sky). [Kyurem](https://bulbapedia.bulbagarden.net/wiki/Kyurem_(Pok%C3%A9mon)) and [Necrozma](https://bulbapedia.bulbagarden.net/wiki/Necrozma_(Pok%C3%A9mon)) have separate lists for each fusion. Changing forms on an island is automatic and does not consume items or partners.

Additional visual references include [Thousand Arrows](https://bulbapedia.bulbagarden.net/wiki/Thousand_Arrows), [Thousand Waves](https://bulbapedia.bulbagarden.net/wiki/Thousand_Waves), [Ice Burn](https://bulbapedia.bulbagarden.net/wiki/Ice_Burn), [Freeze Shock](https://bulbapedia.bulbagarden.net/wiki/Freeze_Shock), [Fusion Bolt](https://bulbapedia.bulbagarden.net/wiki/Fusion_Bolt), [Fusion Flare](https://bulbapedia.bulbagarden.net/wiki/Fusion_Flare), [Photon Geyser](https://bulbapedia.bulbagarden.net/wiki/Photon_Geyser) and [Prismatic Laser](https://bulbapedia.bulbagarden.net/wiki/Prismatic_Laser).

Island field effects draw on [Primordial Sea](https://bulbapedia.bulbagarden.net/wiki/Primordial_Sea_(Ability)), [Desolate Land](https://bulbapedia.bulbagarden.net/wiki/Desolate_Land_(Ability)), [Hadron Engine](https://bulbapedia.bulbagarden.net/wiki/Hadron_Engine_(Ability)), [Orichalcum Pulse](https://bulbapedia.bulbagarden.net/wiki/Orichalcum_Pulse_(Ability)) and [Teraform Zero](https://bulbapedia.bulbagarden.net/wiki/Teraform_Zero_(Ability)). The spotlight, weather duration and impact scale are local presentation choices.

## Body sprites and attack references

The body loops are the project's local 128 px sprites. The eight visitor sheets rebuilt by `tools/codex/import-visitor-loops.py` retain all 160 frames at 50 ms each. The three Origin skill sheets have their own supplied attack frames. Other moves combine existing bodies and original effects. A move description does not establish a frame-by-frame pose. No remote artwork is bundled.

The links below document the move or visual cue used for comparison. Regular and alternate forms are distinguished where the reference differs.

| Arena visitor | Move reference | Scope |
| --- | --- | --- |
| Mega Rayquaza | [Dragon Ascent](https://bulbapedia.bulbagarden.net/wiki/Dragon_Ascent_%28move%29) | Green dive aura |
| Primal Groudon | [Precipice Blades](https://bulbapedia.bulbagarden.net/wiki/Precipice_Blades_%28move%29) | Lava glow and rising rock blades |
| Primal Kyogre | [Origin Pulse](https://bulbapedia.bulbagarden.net/wiki/Origin_Pulse_%28move%29) | Blue spheres surrounding the body release beams |
| Deoxys | [Psycho Boost](https://bulbapedia.bulbagarden.net/wiki/Psycho_Boost_%28move%29) | Energy gathered at the chest |
| Arceus | [Judgment](https://bulbapedia.bulbagarden.net/wiki/Judgment_%28move%29) | Light rises before falling on the target |
| Palkia | [Spacial Rend](https://bulbapedia.bulbagarden.net/wiki/Spacial_Rend_%28move%29) | Shoulder and forearm charge, cutting wave |
| Dialga | [Roar of Time](https://bulbapedia.bulbagarden.net/wiki/Roar_of_Time_%28move%29) | Chest glow and mouth beam |
| Giratina | [Shadow Force](https://bulbapedia.bulbagarden.net/wiki/Shadow_Force_%28move%29) | Vanish and reappear behind the target |
| Lunala | [Moongeist Beam](https://bulbapedia.bulbagarden.net/wiki/Moongeist_Beam_%28move%29) | Blue circular field |
| Solgaleo | [Sunsteel Strike](https://bulbapedia.bulbagarden.net/wiki/Sunsteel_Strike_%28move%29) | Solar charge and body rush |
| Ultra Necrozma | [Light That Burns the Sky](https://bulbapedia.bulbagarden.net/wiki/Light_That_Burns_the_Sky_%28move%29) | Game move only, no matching animation section |
| Reshiram | [Blue Flare](https://bulbapedia.bulbagarden.net/wiki/Blue_Flare_%28move%29) | Blue flame from the mouth |
| Zekrom | [Bolt Strike](https://bulbapedia.bulbagarden.net/wiki/Bolt_Strike_%28move%29) | Electric charge before contact |
| Kyurem | [Glaciate](https://bulbapedia.bulbagarden.net/wiki/Glaciate_%28move%29) | Game description of freezing air |
| Xerneas | [Moonblast](https://bulbapedia.bulbagarden.net/wiki/Moonblast_%28move%29) | Moon energy, move reference only |
| Yveltal | [Oblivion Wing](https://bulbapedia.bulbagarden.net/wiki/Oblivion_Wing_%28move%29) | Violet sphere with electricity |
| Zygarde Complete | [Core Enforcer](https://bulbapedia.bulbagarden.net/wiki/Core_Enforcer_%28move%29) | Blue charge with green aura |
| Zacian Crowned | [Behemoth Blade](https://bulbapedia.bulbagarden.net/wiki/Behemoth_Blade_%28move%29) | Blue slash |
| Zamazenta Crowned | [Behemoth Bash](https://bulbapedia.bulbagarden.net/wiki/Behemoth_Bash_%28move%29) | Red shield charge |
| Eternatus | [Eternabeam](https://bulbapedia.bulbagarden.net/wiki/Eternabeam_%28move%29) | Multiple beams shown for Eternamax |
| Ho-Oh | [Sacred Fire](https://bulbapedia.bulbagarden.net/wiki/Sacred_Fire_%28move%29) | Golden fire |
| Lugia | [Aeroblast](https://bulbapedia.bulbagarden.net/wiki/Aeroblast_%28move%29) | Blue glow and mouth charge |
| Mega Mewtwo Y | [Psystrike](https://bulbapedia.bulbagarden.net/wiki/Psystrike_%28move%29) | Expanding psychic wave |
| Calyrex Ice Rider | [Glacial Lance](https://bulbapedia.bulbagarden.net/wiki/Glacial_Lance_%28move%29) | Game description of an ice lance |
| Calyrex Shadow Rider | [Astral Barrage](https://bulbapedia.bulbagarden.net/wiki/Astral_Barrage_%28move%29) | Game description of multiple ghosts |
| Mega Heatran | [Magma Storm](https://bulbapedia.bulbagarden.net/wiki/Magma_Storm_%28move%29) | Spiral of fire, regular Heatran reference |
| Terapagos Stellar | [Tera Starstorm](https://bulbapedia.bulbagarden.net/wiki/Tera_Starstorm_%28move%29) | Shell charge, Terastal reference |
| Hoopa Unbound | [Hyperspace Fury](https://bulbapedia.bulbagarden.net/wiki/Hyperspace_Fury_%28move%29) | Six portals around the target |
| Mega Latias | [Mist Ball](https://bulbapedia.bulbagarden.net/wiki/Mist_Ball_%28move%29) | Game description of mist, move reference only |
| Mega Latios | [Luster Purge](https://bulbapedia.bulbagarden.net/wiki/Luster_Purge_%28move%29) | Sparkles gathering into a pink beam, regular Latios reference |
| Koraidon | [Collision Course](https://bulbapedia.bulbagarden.net/wiki/Collision_Course_%28move%29) | Red glow and rush |
| Miraidon | [Electro Drift](https://bulbapedia.bulbagarden.net/wiki/Electro_Drift_%28move%29) | Blue electric rush |
| Mega Mewtwo X | [Aura Sphere](https://bulbapedia.bulbagarden.net/wiki/Aura_Sphere_%28move%29) | Move reference only, no X-specific attack clip |

### Additional attacks

The available move lists for [Mewtwo](https://pokemondb.net/pokedex/mewtwo), [Palkia](https://pokemondb.net/pokedex/palkia), [Dialga](https://pokemondb.net/pokedex/dialga) and [Giratina](https://pokemondb.net/pokedex/giratina) support the additional attacks. Alternating Mega X and Mega Y during a visit is an Arena rule. Automatic arrival times and transformations are also local gameplay choices.

Shrine opens by default. Auto retains the volcano and schedules the first portal group after 5–11 seconds, the rider group after 13–20 seconds and the first free-roaming Space group after 24–35 seconds when available. Random and Shrine shuffle these visitors in groups at the start of each rotation. Each visiting Space pet independently has a 48% chance to change form. Only the Origin Trio cinematic from Summon forces the encounter sequence.

Move-specific effects use [Swift](https://bulbapedia.bulbagarden.net/wiki/Swift_(move)), [Ice Beam](https://bulbapedia.bulbagarden.net/wiki/Ice_Beam_(move)), [Thunderbolt](https://bulbapedia.bulbagarden.net/wiki/Thunderbolt_(move)), [Flamethrower](https://bulbapedia.bulbagarden.net/wiki/Flamethrower_(move)), [Hyper Beam](https://bulbapedia.bulbagarden.net/wiki/Hyper_Beam_(move)), [Shadow Claw](https://bulbapedia.bulbagarden.net/wiki/Shadow_Claw_(move)), [Protect](https://bulbapedia.bulbagarden.net/wiki/Protect_(move)) and [Blizzard](https://bulbapedia.bulbagarden.net/wiki/Blizzard_(move)) as references. These effects do not supply new character poses.
