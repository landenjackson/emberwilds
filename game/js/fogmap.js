// Fog of war and the survey map: a per-tile reveal mask the player's presence, obelisks and
// lit beacons widen; a corner minimap redrawn a few times a second; a fullscreen survey map
// (M) that shows the same biomes the ground is made of, landmark icons, waypoints and the
// dashed route line to the current objective.

import { WORLD_TILES, TILE, WORLD_PX, BIOME_DEFS, VIEW_W, VIEW_H, FOG_WALK_RADIUS, FOG_OBELISK_RADIUS } from './config.js';
import { clamp, dist } from './rng.js';

const T = WORLD_TILES;

export class Fog {
  constructor(world) {
    this.revealed = new Uint8Array(T * T);
    this.world = world;
    this.dirty = true; // minimap needs a repaint
  }

  reveal(tx, ty, radiusTiles) {
    const r2 = radiusTiles * radiusTiles;
    let changed = false;
    const x0 = Math.max(0, tx - radiusTiles), x1 = Math.min(T - 1, tx + radiusTiles);
    const y0 = Math.max(0, ty - radiusTiles), y1 = Math.min(T - 1, ty + radiusTiles);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - tx, dy = y - ty;
        if (dx * dx + dy * dy > r2) continue;
        const i = y * T + x;
        if (!this.revealed[i]) { this.revealed[i] = 1; changed = true; }
      }
    }
    if (changed) this.dirty = true;
  }

  revealRadius(px, py, radiusTiles) {
    this.reveal(Math.floor(px / TILE), Math.floor(py / TILE), radiusTiles);
  }

  /** Per-frame reveal around the player, plus a pulse around lit beacons. */
  update(g) {
    const p = g.player;
    this.revealRadius(p.x, p.y, FOG_WALK_RADIUS + (p.mounted ? 2 : 0));
    if (Math.floor(g.time * 2) !== Math.floor((g.time - 0.5) * 2)) {
      for (const b of g.world.landmarks.beacons) {
        if (b.lit) this.revealRadius(b.x, b.y, FOG_OBELISK_RADIUS - 4);
      }
    }
  }

  isRevealed(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= T || ty >= T) return false;
    return this.revealed[ty * T + tx] === 1;
  }
}

/** The always-on corner minimap, painted to an offscreen canvas ~3 times a second. */
export class Minimap {
  constructor(fog) {
    this.fog = fog;
    this.size = 172;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.ctx = this.canvas.getContext('2d');
    this.scale = this.size / WORLD_PX;
    this.acc = 99;
  }

  update(g, dt) {
    this.acc += dt;
    if (this.acc < 0.33 && !this.fog.dirty) return;
    this.acc = 0;
    this.fog.dirty = false;
    const c = this.ctx, s = this.size;
    c.clearRect(0, 0, s, s);
    // revealed terrain
    for (let ty = 0; ty < T; ty++) {
      for (let tx = 0; tx < T; tx++) {
        if (!this.fog.isRevealed(tx, ty)) continue;
        c.fillStyle = BIOME_DEFS[g.world.biomeAt(tx, ty)].map;
        c.fillRect(tx * (s / T), ty * (s / T), s / T + 0.5, s / T + 0.5);
      }
    }
    // landmarks
    for (const b of g.world.landmarks.beacons) {
      c.fillStyle = b.lit ? '#ffd9a0' : '#8a6a4a';
      c.fillRect(b.x * this.scale - 2, b.y * this.scale - 2, 4.5, 4.5);
    }
    for (const v of g.world.landmarks.villages) {
      c.fillStyle = '#ff8c42';
      c.fillRect(v.x * this.scale - 2, v.y * this.scale - 2, 4, 4);
    }
    for (const o of g.world.landmarks.obelisks) {
      if (!o.attuned) continue;
      c.fillStyle = '#7fd8e8';
      c.fillRect(o.x * this.scale - 1.5, o.y * this.scale - 1.5, 3, 3);
    }
    // viewport rectangle
    const cam = g.camera;
    c.strokeStyle = 'rgba(255,235,200,0.5)';
    c.lineWidth = 1;
    c.strokeRect(cam.offsetX * this.scale, cam.offsetY * this.scale, VIEW_W * this.scale, VIEW_H * this.scale);
    // player arrow
    const p = g.player;
    const px = p.x * this.scale, py = p.y * this.scale;
    c.fillStyle = '#fff0c8';
    c.beginPath();
    c.arc(px, py, 3, 0, Math.PI * 2);
    c.fill();
    // objective dot pulse
    const obj = g.quests.mainObjective();
    if (obj.x !== undefined) {
      c.strokeStyle = `rgba(255,179,92,${0.5 + Math.sin(g.time * 4) * 0.4})`;
      c.beginPath();
      c.arc(obj.x * this.scale, obj.y * this.scale, 4.5, 0, Math.PI * 2);
      c.stroke();
    }
  }

  draw(ctx, x, y) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = 'rgba(16,12,9,0.85)';
    ctx.fillRect(x - 4, y - 4, this.size + 8, this.size + 8);
    ctx.strokeStyle = '#7a5a3a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4, y - 4, this.size + 8, this.size + 8);
    ctx.drawImage(this.canvas, x, y);
    ctx.restore();
  }
}

/** The fullscreen survey map (M). */
export function drawSurveyMap(g, ctx) {
  // dim the world behind
  ctx.fillStyle = 'rgba(10,7,5,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const mapSize = 600;
  const mx = (VIEW_W - mapSize) / 2;
  const my = 64;
  const tile = mapSize / T;

  // panel
  ctx.fillStyle = 'rgba(24,17,12,0.96)';
  ctx.fillRect(mx - 26, my - 44, mapSize + 52, mapSize + 92);
  ctx.strokeStyle = '#7a5a3a';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx - 26, my - 44, mapSize + 52, mapSize + 92);

  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERWILDS — SURVEY OF THE FRONTIER', VIEW_W / 2, my - 14);

  // terrain (only revealed tiles), from the same biome grid the ground renders from
  for (let ty = 0; ty < T; ty++) {
    for (let tx = 0; tx < T; tx++) {
      if (!g.fog.isRevealed(tx, ty)) continue;
      ctx.fillStyle = BIOME_DEFS[g.world.biomeAt(tx, ty)].map;
      ctx.fillRect(mx + tx * tile, my + ty * tile, tile + 0.6, tile + 0.6);
    }
  }
  // unexplored haze
  ctx.fillStyle = 'rgba(12,9,7,0.88)';
  for (let ty = 0; ty < T; ty++) {
    for (let tx = 0; tx < T; tx++) {
      if (!g.fog.isRevealed(tx, ty)) ctx.fillRect(mx + tx * tile - 0.5, my + ty * tile - 0.5, tile + 1, tile + 1);
    }
  }

  // route: dashed line from the player to the current objective
  const obj = g.quests.mainObjective();
  const p = g.player;
  const toX = (wx) => mx + (wx / WORLD_PX) * mapSize;
  const toY = (wy) => my + (wy / WORLD_PX) * mapSize;
  if (obj.x !== undefined && !obj.done) {
    ctx.save();
    ctx.strokeStyle = '#ffb35c';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -g.time * 22;
    ctx.beginPath();
    ctx.moveTo(toX(p.x), toY(p.y));
    ctx.lineTo(toX(obj.x), toY(obj.y));
    ctx.stroke();
    ctx.restore();
    // waypoint ring
    const pulse = 5 + Math.sin(g.time * 5) * 2.5;
    ctx.strokeStyle = '#ffb35c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(toX(obj.x), toY(obj.y), pulse + 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // landmark icons
  const icon = (wx, wy, color, glyph, size = 7) => {
    const x = toX(wx), y = toY(wy);
    ctx.fillStyle = color;
    if (glyph === 'tri') {
      ctx.beginPath();
      ctx.moveTo(x, y - size);
      ctx.lineTo(x + size, y + size * 0.7);
      ctx.lineTo(x - size, y + size * 0.7);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, size * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  for (const b of g.world.landmarks.beacons) {
    icon(b.x, b.y, b.lit ? '#ffd9a0' : '#9a8264', 'tri', 8);
    if (b.lit) {
      ctx.fillStyle = '#ffcf7a';
      ctx.beginPath();
      ctx.arc(toX(b.x), toY(b.y), 3 + Math.sin(g.time * 6) * 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const v of g.world.landmarks.villages) icon(v.x, v.y, '#ff8c42', 'dot', 6);
  for (const o of g.world.landmarks.obelisks) if (o.attuned) icon(o.x, o.y, '#7fd8e8', 'dot', 5);
  for (const f of g.world.landmarks.campfires) icon(f.x, f.y, 'rgba(255,140,66,0.55)', 'dot', 4);
  for (const s of g.world.landmarks.stable ? [g.world.landmarks.stable] : []) icon(s.x, s.y, '#e0b878', 'dot', 5);

  // player
  ctx.fillStyle = '#fff0c8';
  ctx.beginPath();
  ctx.arc(toX(p.x), toY(p.y), 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1a0e08';
  ctx.lineWidth = 1;
  ctx.stroke();

  // legend + footer
  ctx.textAlign = 'left';
  ctx.font = '13px Georgia, serif';
  let ly = my + mapSize + 22;
  const legend = [
    ['#ffd9a0', 'lit beacon', '#9a8264', 'dark beacon'],
    ['#ff8c42', 'village', '#7fd8e8', 'attuned stone'],
    ['rgba(255,140,66,0.55)', 'campfire', '#e0b878', 'strider stable'],
  ];
  let lx = mx - 26;
  for (const [c1, l1, c2, l2] of legend) {
    ctx.fillStyle = c1; ctx.fillRect(lx, ly - 8, 8, 8);
    ctx.fillStyle = '#d8c8a8'; ctx.fillText(l1, lx + 13, ly);
    ctx.fillStyle = c2; ctx.fillRect(lx + 110, ly - 8, 8, 8);
    ctx.fillStyle = '#d8c8a8'; ctx.fillText(l2, lx + 123, ly);
    lx += 210;
  }
  ctx.fillStyle = '#a8907a';
  ctx.textAlign = 'center';
  ctx.fillText('M or Esc — close the map   ·   the dashed line is your route to the current beacon', VIEW_W / 2, my + mapSize + 66);
  ctx.textAlign = 'left';
}
