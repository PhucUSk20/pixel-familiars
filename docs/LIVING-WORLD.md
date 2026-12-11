# Living world: implementation and art direction

Version 0.40.0 introduces a first simulation layer. It does **not** claim complete eight-direction artwork or convert every legacy cinematic skill into a physical object.

## Available now

- Auto and Duel keep advancing while pets visit the desktop; the departed body is hidden. Rest still pauses intentionally.
- Random is the third active mode. Individual visitors arrive from a shuffled roster, with independently randomized lifetimes and cooldowns. Up to twelve visitors can be present; there is no encounter-group requirement. The Summon group menu remains for Auto/Duel.
- Random and desktop use the same SocialWorld rules: greet, play, charge, recover, random nearby partners and three elementary projectile patterns. These are harmless reactions, not a health/damage combat system. Desktop pets also react to touch and dragging.
- Projectiles use swept collision tests, including height, so two shots crossing between simulation steps can clash. Water/fire creates steam, matching elements create a merge burst, other pairs create a burst. A merge is currently an effect, not a stronger continuing projectile.
- Random projects a ground plane with flight height, shadows and depth ordering. Existing images animate and mirror; mirroring is not a real side/back view.
- Returning visitors receive a fresh lifetime. Retired visitor snapshots and interaction caches are released.

The scripted Auto/Duel signature effects retain their existing timelines. They have not all been migrated to SocialWorld colliders, and effects associated with a departed scripted actor can still occur in those cinematics. Random and desktop are separate spatial scenes using shared rules; shots do not travel between the Arena and desktop through a portal.

## What established open-source projects show

[Flare's animation/power reference](https://github.com/flareteam/flare-engine/wiki/Attribute-Reference) explicitly stores direction, individual frames, offsets and active attack frames. Its [Blender workflow discussion](https://github.com/flareteam/flare-game/discussions/896) describes rendering assets in eight directions. This is a relevant example of producing directional sprites from 3D source artwork.

[OpenRA's sprite sequences](https://docs.openra.net/en/playtest/sprite-sequences/) define facings, frame layout, shadows and depth parameters. They demonstrate that direction and depth are explicit asset/runtime data. These examples support the approach; they are not evidence that one art pipeline is the most common across the whole industry.

## Chosen production pipeline

Use Blender models and rigs, render at a fixed orthographic angle in eight azimuths, then clean the pixel output by hand. Prefer modeled organic forms for these creatures; voxel modeling is optional for a deliberately blocky style. Keep the rig/model as the source of truth and export transparent sprites for the Canvas/Electron renderers. A true 3D runtime is unnecessary for a fixed camera with eight displayed directions.

Each pet needs genuinely different N, NE, E, SE, S, SW, W, NW silhouettes. Rotating a flat image or generating unrelated pictures does not provide consistent anatomy, light, equipment or motion. Symmetric poses may share approved mirrored frames; asymmetric pets must retain distinct sides.

The atlas contract should specify: cell size; direction order; named action clips and timing; foot pivot for every frame; muzzle/hand sockets; flight height; ground footprint and body collider; active skill frames; shadow; palette and source/license. Actions start with idle, walk/fly, turn, greet, stroke reaction, charge, cast, recoil and rest. Logical world coordinates, hit volumes and animation artwork remain separate.

## Next acceptance stages

1. Produce one ground pet and one flying pet as complete eight-direction atlases. Validate pivots, cast sockets, turns, takeoff/landing, and hand-cleaned pixels before expanding the roster.
2. Add directional clip selection and turn transitions to both renderers. Depth ordering must include actors, effects and scenery; flight height changes the shadow without changing ground depth. Add obstacle avoidance and social approach/retreat so greeting is more than a reaction marker.
3. Convert legacy skills into data-driven projectile, beam, cone and area volumes. Define swept hits, beam duration, collision priority, element responses, owner/team rules and effect budgets. A visible crossing without overlapping height/volume must not count as a clash.
4. Give species separate weighted behaviors, preferred distance, curiosity, play frequency and cooldowns. Keep unpredictability readable: wind-up, actual cast, impact, recovery. Preserve a reproducible seed for testing.
5. Validate long-running mixed scenes, repeated portal trips, all roster pairs, overlapping skills, multiple displays/DPI, narrow Arena layouts and sustained frame-time/memory budgets. Only then call the full world and roster complete.

No eight-direction model/rig library is bundled in this version. The new simulation is the first working foundation for this production path, not the completed visual target.
