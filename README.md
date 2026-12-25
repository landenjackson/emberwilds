# EMBERWILDS

*a charred frontier, waiting to be rekindled* — an original open-world exploration game
for the desktop browser, built with vanilla JS on Canvas 2D. No libraries, no build step,
no network: the whole world is seeded and generated from a fixed seed at boot.

[![Competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/landenjackson/emberwilds/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/landenjackson/emberwilds/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

## The expedition

Four ruined beacons went dark four seasons ago. Rekindle all four:

- **A 6144×6144px seeded world** in five biomes — Ashflats, Emberwood, Glass Dunes,
  Frostreach and the Sunken Mire — each with its own palette, decorations, ferals and hazards.
- **A weighted character**: the ember-walker walks with acceleration, friction and a
  stamina-bought dash; melee is an aimed ember swipe (left click).
- **A mount**: tame the cinder strider at Cindermoot's stable, then gallop at 2.5× speed —
  it crosses the mire, dune vents and frost that slow and scorch a walker.
- **Landmarks**: four beacons, two villages with quest-giving NPCs, attuning standing
  stones, a stable, campfire rest points, glowcaps, emberberries and cinder caches.
- **A survey map** (M) with fog-of-war, landmark icons and a dashed route to the current
  objective; a corner minimap always on. The map is drawn from the same biome grid as the
  ground, so it matches the world.
- **Quests**: the main beacon chain plus three villager side quests (gather / hunt / explore),
  a quest log (Q), waypoint arrows and toasts.
- **Combat**: six enemy species, damage numbers, knockback, ember drops, an economy that
  feeds the beacon flames.
- **Day/night** with lantern lighting, **WebAudio-synthesised** ambience, music and effects
  (N toggles music), save/rest at campfires (localStorage), toasts, screen shake, particles,
  vignette, and a title screen with full controls (H).

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in desktop Chrome and click to begin.

## Hand-in layout

- `game/` — the playable game, plain static files (index.html + ES modules)
- `screenshots/` — four real in-game captures (title, emberwood, survey map, strider)
- `main.ts` — copies `game/` + `screenshots/` to `$MAKEFUN_OUTPUT_DIR` (default `/output`)
  and writes `dossier.json` via the kit's `vendor/makefun-game.ts`
- `serve.ts`, `vendor/makefun-game.ts` — kit files, used as handed out

## Controls

| key | action |
| --- | ------ |
| W A S D / arrows | walk |
| mouse | aim |
| left click | ember swipe |
| right click / space | dash |
| E | interact (talk, rekindle, gather, attune, rest) |
| F | mount / dismount the strider |
| M | survey map |
| Q / I / H | quest log / satchel / help |
| N | music on/off |
| Esc | pause |

MIT licensed. Original code, art, names, sounds and music.
