// World generation: the seeded biome map of the Emberwilds.
// Five biomes emerge from layered value noise (cold, dryness, wetness, vegetation) laid over
// gentle directional gradients, so Frostreach sits north, Glass Dunes south-east, the Sunken
// Mire west, Emberwood forests break up the central Ashflats — the same map every run.

import { WORLD_TILES, WORLD_PX, TILE, WORLD_SEED, WORLD_ENEMY_COUNT, BIOME_ENEMIES, B_ASHFLATS, B_EMBERWOOD, B_DUNES, B_FROST, B_MIRE } from './config.js';
import { fbm, mulberry32, hash2, clamp, dist2, rand, randInt } from './rng.js';
import { placeLandmarks } from './landmarks.js';

const T = WORLD_TILES;

/** Raw biome fields at a tile: cold / dry / wet / vegetation, each roughly [0,1]. */
export function biomeFields(tx, ty) {
  const nx = tx / T, ny = ty / T;
  // Directional gradients: north is cold, south-east dry, west wet.
  const north = clamp((0.42 - ny) / 0.42, 0, 1);
  const southeast = clamp((nx - 0.55) / 0.45, 0, 1) * 0.7 + clamp((ny - 0.55) / 0.45, 0, 1) * 0.7;
  const west = clamp((0.45 - nx) / 0.45, 0, 1);
  const cold = fbm(tx * 0.05 + 7, ty * 0.05 + 7, WORLD_SEED + 31, 4) * 0.55 + north * 0.62;
  const dry = fbm(tx * 0.06 + 41, ty * 0.06 + 41, WORLD_SEED + 57, 4) * 0.55 + southeast * 0.55;
  const wet = fbm(tx * 0.07 + 83, ty * 0.07 + 83, WORLD_SEED + 71, 4) * 0.55 + west * 0.5;
  const veg = fbm(tx * 0.045 + 11, ty * 0.045 + 11, WORLD_SEED + 97, 4);
  return { cold, dry, wet, veg };
}

/** Biome id at a tile — priority: frost > dunes > mire > emberwood > ashflats. */
export function biomeAt(tx, ty) {
  const { cold, dry, wet, veg } = biomeFields(tx, ty);
  return cold > 0.78 ? B_FROST
    : dry > 0.7 ? B_DUNES
    : wet > 0.7 ? B_MIRE
    : veg > 0.55 ? B_EMBERWOOD
    : B_ASHFLATS;
}

/**
 * Generate the whole world once at boot: biome grid, landmarks, enemy spawns, forage.
 * Deterministic for WORLD_SEED.
 */
export function generateWorld() {
  const biomeGrid = new Uint8Array(T * T);
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) biomeGrid[y * T + x] = biomeAt(x, y);
  }

  const landmarks = placeLandmarks(biomeGrid, WORLD_SEED);

  // Enemy populations, seeded per biome away from villages, the stable and the spawn.
  const spawn = { x: WORLD_PX / 2, y: WORLD_PX / 2 };
  const rng = mulberry32(WORLD_SEED ^ 0x5eed);
  const enemies = [];
  const safe = [
    ...landmarks.villages.map((v) => ({ x: v.x, y: v.y, r: 480 })),
    { x: landmarks.stable.x, y: landmarks.stable.y, r: 380 },
    { x: spawn.x, y: spawn.y, r: 420 },
  ];
  let guard = 0;
  while (enemies.length < WORLD_ENEMY_COUNT && guard++ < WORLD_ENEMY_COUNT * 30) {
    const x = rng() * WORLD_PX;
    const y = rng() * WORLD_PX;
    const biome = biomeGrid[Math.floor(y / TILE) * T + Math.floor(x / TILE)];
    let ok = true;
    for (const s of safe) {
      if (dist2(x, y, s.x, s.y) < s.r * s.r) { ok = false; break; }
    }
    if (!ok) continue;
    const kinds = BIOME_ENEMIES[biome];
    const species = kinds[rng() < 0.78 ? 0 : 1];
    enemies.push({ x, y, species, homeX: x, homeY: y, wanderA: rng() * Math.PI * 2, wanderT: 0, cooldown: 0, hp: -1, hurt: 0, vx: 0, vy: 0 });
  }

  // Ember pickups do not pre-exist: they drop from enemies and from cinder caches.
  // Cinder caches: small glowing debris piles that hold a few embers, scattered on the ashflats.
  const caches = [];
  for (let i = 0; i < 26; i++) {
    const x = rand(rng, 0, WORLD_PX), y = rand(rng, 0, WORLD_PX);
    const biome = biomeGrid[Math.floor(y / TILE) * T + Math.floor(x / TILE)];
    if (biome !== B_ASHFLATS) continue;
    let ok = true;
    for (const s of safe) if (dist2(x, y, s.x, s.y) < s.r * s.r * 0.5) ok = false;
    if (ok) caches.push({ x, y, embers: randInt(rng, 3, 6), taken: false });
  }

  const world = {
    seed: WORLD_SEED,
    biomeGrid,
    landmarks,
    enemies,
    caches,
    spawn,
    biomeAt: (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= T || ty >= T) return B_ASHFLATS;
      return biomeGrid[ty * T + tx];
    },
    biomeTileAtPx: (x, y) => {
      const tx = clamp(Math.floor(x / TILE), 0, T - 1);
      const ty = clamp(Math.floor(y / TILE), 0, T - 1);
      return biomeGrid[ty * T + tx];
    },
  };
  return world;
}
