// Landmark placement: the four ruined beacons (the main quest), two villages with NPCs,
// attuning obelisks, the strider stable, campfire rest points and emberwood glowcaps.
// Placement scans the generated biome grid so landmarks sit in the biome their story wants.

import { WORLD_TILES, TILE, WORLD_PX, BIOME_DEFS } from './config.js';
import { mulberry32, rand, dist2, dist } from './rng.js';

const T = WORLD_TILES;

/** Find the tile nearest to (tx,ty) whose biome matches `biome`, searching in widening rings. */
function findBiomeTile(biomeGrid, biome, tx, ty, rng, minGapTiles = 0, taken = []) {
  for (let r = 2; r < T; r += 2) {
    const candidates = [];
    for (let dy = -r; dy <= r; dy += 2) {
      for (let dx = -r; dx <= r; dx += 2) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; // ring perimeter only
        const x = tx + dx, y = ty + dy;
        if (x < 4 || y < 4 || x >= T - 4 || y >= T - 4) continue;
        if (biomeGrid[y * T + x] !== biome) continue;
        let ok = true;
        for (const p of taken) {
          if (dist2(x, y, p.x, p.y) < minGapTiles * minGapTiles) { ok = false; break; }
        }
        if (ok) candidates.push({ x, y });
      }
    }
    if (candidates.length > 0) return candidates[Math.floor(rng() * candidates.length)];
  }
  return { x: tx, y: ty };
}

/** True when no other landmark of any kind sits within `gap` tiles. */
function clearOf(taken, x, y, gap) {
  for (const p of taken) {
    if (dist2(x, y, p.x, p.y) < gap * gap) return false;
  }
  return true;
}

/**
 * Place every landmark from the fixed world seed. Returns arrays the rest of the game reads:
 * beacons, villages (with NPCs), obelisks, stable, campfires, glowcaps.
 */
export function placeLandmarks(biomeGrid, worldSeed) {
  const rng = mulberry32(worldSeed ^ 0x0beac0);
  const taken = [];
  const px = (t) => t * TILE + TILE / 2;

  // The four beacons: one per far corner/edge region, each in the biome of its quadrant.
  // Emberwood NE, Glass Dunes SE, Frostreach N, Sunken Mire W.
  const beaconTargets = [
    { biome: 1, tx: 66, ty: 26 },  // Emberwood Beacon  — north-east forest
    { biome: 2, tx: 68, ty: 70 },  // Dunes Beacon      — south-east glass sea
    { biome: 3, tx: 48, ty: 14 },  // Frostreach Beacon — the cold north
    { biome: 4, tx: 18, ty: 52 },  // Mire Beacon       — the drowned west
  ];
  const beacons = beaconTargets.map((t, i) => {
    const spot = findBiomeTile(biomeGrid, t.biome, t.tx, t.ty, rng, 18, taken);
    taken.push(spot);
    return {
      id: 'beacon' + i,
      name: BIOME_DEFS[t.biome].name + ' Beacon',
      biome: t.biome,
      x: px(spot.x), y: px(spot.y),
      lit: false,
      glowPhase: rng() * Math.PI * 2,
    };
  });

  // Two villages on the ashflats near the world's centre, spread apart.
  const villages = [];
  for (const target of [{ tx: 46, ty: 48 }, { tx: 58, ty: 62 }]) {
    const spot = findBiomeTile(biomeGrid, 0, target.tx, target.ty, rng, 14, taken);
    taken.push(spot);
    villages.push({
      id: 'village' + villages.length,
      name: villages.length === 0 ? 'Cindermoot' : 'Hearthfall',
      x: px(spot.x), y: px(spot.y),
      huts: 3 + Math.floor(rng() * 2),
      bannerHue: villages.length === 0 ? '#ff8c42' : '#d8a85c',
    });
  }

  // The strider stable beside the first village — the mount is tamed there.
  const stableSpot = findBiomeTile(biomeGrid, 0, villages[0].x / TILE + 5, villages[0].y / TILE + 3, rng, 8, taken);
  taken.push(stableSpot);
  const stable = { x: px(stableSpot.x), y: px(stableSpot.y), striderTamed: false, striderHere: true };

  // Four attuning obelisks, one per outlying region (they tear holes in the map fog).
  const obeliskTargets = [
    { tx: 30, ty: 20 }, { tx: 78, ty: 46 }, { tx: 44, ty: 80 }, { tx: 14, ty: 78 },
  ];
  const obelisks = obeliskTargets.map((t, i) => {
    const spot = findBiomeTile(biomeGrid, biomeGrid[t.ty * T + t.tx], t.tx, t.ty, rng, 16, taken);
    taken.push(spot);
    return { id: 'obelisk' + i, name: 'Standing Stone ' + 'ABCD'[i], x: px(spot.x), y: px(spot.y), attuned: false };
  });

  // Campfire rest points: one near each village and one strung along the road between landmarks.
  const campfires = [];
  const fireTargets = [
    { tx: 50, ty: 52 }, { tx: 40, ty: 40 }, { tx: 62, ty: 40 }, { tx: 58, ty: 76 },
    { tx: 34, ty: 64 }, { tx: 30, ty: 34 }, { tx: 70, ty: 58 }, { tx: 20, ty: 44 },
  ];
  for (const t of fireTargets) {
    const spot = findBiomeTile(biomeGrid, biomeGrid[t.ty * T + t.tx], t.tx, t.ty, rng, 9, taken);
    taken.push(spot);
    campfires.push({ x: px(spot.x), y: px(spot.y), burn: true });
  }

  // Glowcap mushrooms: side-quest pickups scattered through the emberwood.
  const glowcaps = [];
  for (let i = 0; i < 9 && glowcaps.length < 5; i++) {
    const spot = findBiomeTile(biomeGrid, 1, 56 + (i % 3) * 6, 30 + i * 5, rng, 12, taken);
    taken.push(spot);
    glowcaps.push({ x: px(spot.x), y: px(spot.y), taken: false, bob: rng() * Math.PI * 2 });
  }

  // Emberberry shrubs in the mire: small forage pickups that restore health.
  const berries = [];
  for (let i = 0; i < 10; i++) {
    const spot = findBiomeTile(biomeGrid, 4, 24 + (i % 4) * 8, 46 + i * 3, rng, 8, taken);
    taken.push(spot);
    berries.push({ x: px(spot.x), y: px(spot.y), taken: false, bob: rng() * Math.PI * 2 });
  }

  return { beacons, villages, stable, obelisks, campfires, glowcaps, berries };
}
