// Terrain rendering: the world is drawn in cached 512px chunks, one canvas per chunk,
// painted once from the biome grid and seeded decoration scatter, then blitted by the camera.
// Decorations get real silhouettes — emberwood canopies, glass shards, frost crystals, mire
// pools — so terrain reads as a place, not a checkerboard.

import { TILE, CHUNK_TILES, CHUNK_PX, WORLD_TILES, WORLD_PX, BIOME_DEFS, B_ASHFLATS, B_EMBERWOOD, B_DUNES, B_FROST, B_MIRE } from './config.js';
import { hash2, mulberry32, rand, randInt } from './rng.js';

const T = WORLD_TILES;

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

/** Paint one tile's ground colour with broad low-frequency mottling so terrain reads as
 *  rolling ground rather than a checkerboard; per-tile variance is kept whisper-subtle. */
function paintGround(ctx, bx, by, biome, tx, ty) {
  const def = BIOME_DEFS[biome];
  const large = hash2(Math.floor(tx / 6), Math.floor(ty / 6), 313) * 0.22
    + hash2(Math.floor(tx / 3), Math.floor(ty / 3), 727) * 0.12;
  const mottle = large + 0.84 + hash2(tx, ty, 911) * 0.05;
  ctx.fillStyle = shade(def.ground, mottle);
  ctx.fillRect(bx, by, TILE, TILE);
  // sparse darker speckle for texture
  const specks = 2;
  for (let i = 0; i < specks; i++) {
    const hx = hash2(tx * 7 + i, ty * 13 + i, 577);
    const hy = hash2(tx * 11 + i, ty * 5 + i, 733);
    if (hx < 0.3) {
      ctx.fillStyle = shade(def.groundAlt, 1);
      ctx.globalAlpha = 0.18;
      ctx.fillRect(bx + hx * TILE, by + hy * TILE, 5 + hx * 9, 4 + hy * 7);
      ctx.globalAlpha = 1;
    }
  }
}

// ---- per-biome decoration painters, all coordinates chunk-local ----

function drawCharredRock(ctx, x, y, rng) {
  const s = 5 + rng() * 7;
  ctx.fillStyle = '#2e2b2c';
  ctx.beginPath();
  ctx.moveTo(x - s, y + s * 0.5);
  ctx.lineTo(x - s * 0.4, y - s * 0.7);
  ctx.lineTo(x + s * 0.5, y - s * 0.5);
  ctx.lineTo(x + s, y + s * 0.5);
  ctx.closePath();
  ctx.fill();
  if (rng() < 0.5) { // ember vein
    ctx.fillStyle = '#ff8c42';
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x - 1.5, y - s * 0.4, 3, s * 0.6);
    ctx.globalAlpha = 1;
  }
}

function drawEmberTree(ctx, x, y, rng, def) {
  const trunkH = 10 + rng() * 8;
  const canopy = 16 + rng() * 14;
  ctx.strokeStyle = def.trunk;
  ctx.lineWidth = 4 + rng() * 2;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x + (rng() - 0.5) * 6, y - trunkH);
  ctx.stroke();
  const lobes = 4 + randInt(rng, 0, 2);
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + rng();
    const lx = x + Math.cos(a) * canopy * 0.38;
    const ly = y - trunkH + Math.sin(a) * canopy * 0.3 - canopy * 0.25;
    ctx.fillStyle = i % 2 ? def.leafDark : def.leafMid;
    ctx.beginPath();
    ctx.arc(lx, ly, canopy * (0.32 + rng() * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = def.leafLit;
  ctx.beginPath();
  ctx.arc(x, y - trunkH - canopy * 0.3, canopy * 0.3, 0, Math.PI * 2);
  ctx.fill();
  // ember flecks in the canopy
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = def.emberDot;
    ctx.globalAlpha = 0.7 + rng() * 0.3;
    ctx.fillRect(x + (rng() - 0.5) * canopy, y - trunkH - canopy * 0.5 + rng() * canopy * 0.6, 2.5, 2.5);
    ctx.globalAlpha = 1;
  }
}

function drawGlassShard(ctx, x, y, rng, def) {
  const h = 9 + rng() * 16;
  const w = 4 + rng() * 6;
  ctx.fillStyle = rng() < 0.5 ? def.shard : def.shardDeep;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#dff8f8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawFrostCrystal(ctx, x, y, rng, def) {
  const h = 7 + rng() * 13;
  ctx.strokeStyle = def.crystal;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i - 1) * 0.45;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * h, y + Math.sin(a) * h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (rng() < 0.35) {
    ctx.fillStyle = def.snow;
    ctx.beginPath();
    ctx.arc(x + 6, y + 3, 3 + rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMirePool(ctx, x, y, rng, def) {
  const w = 26 + rng() * 30;
  const h = 14 + rng() * 14;
  ctx.fillStyle = def.poolRim;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.62, h * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.pool;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // reeds on the rim
  ctx.strokeStyle = def.reed;
  ctx.lineWidth = 1.6;
  const reeds = 3 + randInt(rng, 0, 3);
  for (let i = 0; i < reeds; i++) {
    const rx = x + (rng() - 0.5) * w * 1.2;
    const ry = y + (rng() - 0.5) * h;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(rx + 2, ry - 9, rx + 4 + rng() * 2, ry - 13 - rng() * 6);
    ctx.stroke();
  }
}

function drawDuneRidge(ctx, x, y, rng, def) {
  ctx.strokeStyle = shade(BIOME_DEFS[B_DUNES].ground, 0.86);
  ctx.lineWidth = 5 + rng() * 4;
  ctx.beginPath();
  ctx.moveTo(x - 40, y);
  ctx.quadraticCurveTo(x, y - 8 - rng() * 6, x + 40, y + (rng() - 0.5) * 8);
  ctx.stroke();
}

function drawSnowPatch(ctx, x, y, rng, def) {
  ctx.fillStyle = def.snow;
  ctx.globalAlpha = 0.32;
  ctx.beginPath();
  ctx.ellipse(x, y, 12 + rng() * 12, 7 + rng() * 6, rng() * Math.PI, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawDeadTree(ctx, x, y, rng, def) {
  ctx.strokeStyle = def.deadTrunk;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + 3);
  ctx.lineTo(x, y - 16 - rng() * 8);
  for (let i = 0; i < 2; i++) {
    const yy = y - 8 - rng() * 8;
    const dir = i ? 1 : -1;
    ctx.moveTo(x, yy);
    ctx.lineTo(x + dir * (5 + rng() * 6), yy - 4 - rng() * 4);
  }
  ctx.stroke();
}

function drawAshTuft(ctx, x, y, rng, def) {
  ctx.strokeStyle = def.tuft;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const dx = (rng() - 0.5) * 8;
    ctx.beginPath();
    ctx.moveTo(x + dx, y);
    ctx.lineTo(x + dx + (rng() - 0.5) * 3, y - 5 - rng() * 5);
    ctx.stroke();
  }
}

/** Decorate a chunk: deterministic scatter keyed by the chunk's world tile coordinates. */
function decorateChunk(ctx, cx, cy) {
  const rng = mulberry32((cx * 7349 + cy * 9151 + 1) >>> 0);
  const count = 26;
  for (let i = 0; i < count; i++) {
    const tx = cx * CHUNK_TILES + randInt(rng, 0, CHUNK_TILES - 1);
    const ty = cy * CHUNK_TILES + randInt(rng, 0, CHUNK_TILES - 1);
    if (tx >= T || ty >= T) continue;
    const biome = worldBiome(tx, ty);
    const x = (tx % CHUNK_TILES) * TILE + 8 + rng() * (TILE - 16);
    const y = (ty % CHUNK_TILES) * TILE + 8 + rng() * (TILE - 16);
    const def = BIOME_DEFS[biome].deco;
    const roll = rng();
    if (biome === B_ASHFLATS) {
      if (roll < 0.22) drawCharredRock(ctx, x, y, rng);
      else if (roll < 0.55) drawAshTuft(ctx, x, y, rng, def);
    } else if (biome === B_EMBERWOOD) {
      if (roll < 0.5) drawEmberTree(ctx, x, y, rng, def);
      else if (roll < 0.62) drawAshTuft(ctx, x, y, rng, BIOME_DEFS[B_ASHFLATS].deco);
    } else if (biome === B_DUNES) {
      if (roll < 0.4) drawDuneRidge(ctx, x, y, rng, def);
      else if (roll < 0.62) drawGlassShard(ctx, x, y, rng, def);
    } else if (biome === B_FROST) {
      if (roll < 0.35) drawSnowPatch(ctx, x, y, rng, def);
      else if (roll < 0.6) drawFrostCrystal(ctx, x, y, rng, def);
      else if (roll < 0.7) drawDeadTree(ctx, x, y, rng, def);
    } else if (biome === B_MIRE) {
      if (roll < 0.38) drawMirePool(ctx, x, y, rng, def);
      else if (roll < 0.6) {
        ctx.strokeStyle = def.reed;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 2, y - 8, x + 5, y - 14);
        ctx.stroke();
      }
    }
  }
}

// biome lookup shared with the world module, injected once at boot by installBiomeLookup().
let worldBiome = () => 0;
export function installBiomeLookup(fn) { worldBiome = fn; }

/** Get (and cache) the rendered canvas for a chunk, evicting far chunks to bound memory. */
export class ChunkCache {
  constructor(maxChunks = 42) {
    this.map = new Map();
    this.maxChunks = maxChunks;
  }
  get(cx, cy) {
    const key = cx * 1000 + cy;
    let canvas = this.map.get(key);
    if (canvas) {
      // refresh LRU order
      this.map.delete(key);
      this.map.set(key, canvas);
      return canvas;
    }
    canvas = document.createElement('canvas');
    canvas.width = CHUNK_PX;
    canvas.height = CHUNK_PX;
    const ctx = canvas.getContext('2d');
    const world = CHUNK_PX / TILE;
    for (let ty = 0; ty < world; ty++) {
      for (let tx = 0; tx < world; tx++) {
        const gx = cx * world + tx, gy = cy * world + ty;
        if (gx >= T || gy >= T) continue;
        paintGround(ctx, tx * TILE, ty * TILE, worldBiome(gx, gy), gx, gy);
      }
    }
    decorateChunk(ctx, cx, cy);
    this.map.set(key, canvas);
    if (this.map.size > this.maxChunks) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
    return canvas;
  }
}
