// Enemies: six species across the five biomes (one native per biome plus wandering cinder
// wisps), each with its own silhouette, wander/aggro/chase behaviour and ember drops.

import { ENEMY_SPECIES, WORLD_PX } from './config.js';
import { clamp, dist2, dist, rand } from './rng.js';

/** Bring enemies to full HP on first proximity (they are stored half-born to save boot time). */
function ensureBorn(e) {
  if (e.hp < 0) e.hp = ENEMY_SPECIES[e.species].hp;
}

/** Update enemies near the camera; far enemies idle in place. */
export function updateEnemies(g, dt) {
  const p = g.player;
  const r2 = 1300 * 1300;
  for (const e of g.world.enemies) {
    if (dist2(e.x, e.y, g.camera.x, g.camera.y) > r2) continue;
    ensureBorn(e);
    if (e.hp <= 0) continue;
    const spec = ENEMY_SPECIES[e.species];
    e.hurt = Math.max(0, e.hurt - dt);
    e.cooldown = Math.max(0, e.cooldown - dt);
    const dPlayer = dist(e.x, e.y, p.x, p.y);
    const mountedBonus = p.mounted ? 1.25 : 1; // the strider's heat scatters them slightly

    if (dPlayer < spec.aggro * mountedBonus) {
      // chase, with a light orbit so packs don't stack into one dot
      const a = Math.atan2(p.y - e.y, p.x - e.x) + Math.sin(g.time * 2 + e.wanderA) * 0.25;
      const keep = spec.radius + 16;
      const speed = spec.speed * (dPlayer < keep ? 0.4 : 1);
      e.vx = Math.cos(a) * speed;
      e.vy = Math.sin(a) * speed;
      // contact damage
      if (dPlayer < spec.radius + 14 && e.cooldown <= 0) {
        e.cooldown = 0.95;
        g.combat.hitPlayer(g, spec.damage, e);
      }
    } else {
      // idle wander around home
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = rand(Math.random, 1.5, 4);
        e.wanderA = Math.random() * Math.PI * 2;
        e.moving = Math.random() < 0.6;
      }
      const sp = e.moving ? spec.speed * 0.28 : 0;
      e.vx = Math.cos(e.wanderA) * sp;
      e.vy = Math.sin(e.wanderA) * sp;
      if (dist2(e.x, e.y, e.homeX, e.homeY) > 180 * 180) {
        const a = Math.atan2(e.homeY - e.y, e.homeX - e.x);
        e.vx = Math.cos(a) * sp;
        e.vy = Math.sin(a) * sp;
      }
    }
    e.x = clamp(e.x + e.vx * dt, 10, WORLD_PX - 10);
    e.y = clamp(e.y + e.vy * dt, 10, WORLD_PX - 10);
  }
}

export function damageEnemy(g, e, amount, kx, ky) {
  const spec = ENEMY_SPECIES[e.species];
  if (e.hp < 0) e.hp = spec.hp; // an unborn enemy has full health when first struck
  e.hp -= amount;
  e.hurt = 0.25;
  e.vx += kx;
  e.vy += ky;
  g.hud.damageNumber(e.x, e.y - 18, amount, amount > PLAYER_CRIT);
  g.particles.burst(e.x, e.y, 5, spec.glow, 110);
  if (e.hp <= 0) killEnemy(g, e);
}

const PLAYER_CRIT = 18;

function killEnemy(g, e) {
  const spec = ENEMY_SPECIES[e.species];
  // scatter ember drops
  const n = Math.floor(rand(Math.random, spec.embers[0], spec.embers[1] + 1));
  for (let i = 0; i < n; i++) {
    g.particles.spawnPickup(e.x + rand(Math.random, -10, 10), e.y + rand(Math.random, -10, 10), 'ember');
  }
  g.particles.burst(e.x, e.y, 14, spec.glow, 180);
  g.audio.play('kill');
  g.camera.addShake(2.5);
  g.quests.onEnemyKilled(e.species);
  e.hp = 0;
  e.respawnT = 45; // populations recover slowly
}

export function drawEnemies(ctx, g) {
  const cam = g.camera;
  const x0 = cam.offsetX - 80, y0 = cam.offsetY - 80;
  const x1 = x0 + 1280 + 160, y1 = y0 + 720 + 160;
  for (const e of g.world.enemies) {
    if (e.x < x0 || e.x > x1 || e.y < y0 || e.y > y1) continue;
    ensureBorn(e);
    if (e.hp <= 0) continue;
    drawEnemy(ctx, e, g.time);
  }
}

function drawEnemy(ctx, e, time) {
  const spec = ENEMY_SPECIES[e.species];
  const x = e.x, y = e.y;
  const bob = Math.sin(time * 5 + e.wanderA) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + spec.radius * 0.7, spec.radius * 0.9, spec.radius * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = e.hurt > 0;
  ctx.save();
  if (flash) ctx.globalAlpha = 0.75;
  switch (e.species) {
    case 'ashling': {
      // a hunched clinker of living ash with ember cracks
      ctx.fillStyle = flash ? '#a8887a' : spec.body;
      ctx.beginPath();
      ctx.moveTo(x - 13, y + 9);
      ctx.quadraticCurveTo(x - 15, y - 12 + bob, x, y - 15 + bob);
      ctx.quadraticCurveTo(x + 15, y - 12 + bob, x + 13, y + 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = spec.glow;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 4); ctx.lineTo(x - 2, y - 4);
      ctx.moveTo(x + 3, y + 6); ctx.lineTo(x + 6, y - 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd9a0';
      ctx.fillRect(x - 5, y - 9 + bob, 2.6, 2.6);
      ctx.fillRect(x + 3, y - 9 + bob, 2.6, 2.6);
      break;
    }
    case 'emberwisp':
    case 'cinderwisp': {
      // a floating flame with a trailing tail
      const r = spec.radius;
      const grad = ctx.createRadialGradient(x, y - 4 + bob, 1, x, y - 4 + bob, r + 6);
      grad.addColorStop(0, '#fff0c8');
      grad.addColorStop(0.45, spec.glow);
      grad.addColorStop(1, 'rgba(200,80,30,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y - 4 + bob, r + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = spec.body;
      ctx.beginPath();
      ctx.moveTo(x, y - r - 6 + bob);
      ctx.quadraticCurveTo(x + r, y + bob, x, y + r * 0.7 + bob);
      ctx.quadraticCurveTo(x - r, y + bob, x, y - r - 6 + bob);
      ctx.fill();
      break;
    }
    case 'glasssentinel': {
      // a tall fused-glass statue with a burning core
      ctx.fillStyle = flash ? '#dff8f8' : spec.body;
      ctx.globalAlpha = flash ? 0.95 : 0.88;
      ctx.beginPath();
      ctx.moveTo(x - 15, y + 12);
      ctx.lineTo(x - 10, y - 20 + bob);
      ctx.lineTo(x + 10, y - 20 + bob);
      ctx.lineTo(x + 15, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = spec.glow;
      ctx.beginPath();
      ctx.arc(x, y - 6 + bob, 5 + Math.sin(time * 4) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3f6a70';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 10); ctx.lineTo(x - 8, y - 16);
      ctx.moveTo(x + 8, y + 10); ctx.lineTo(x + 8, y - 16);
      ctx.stroke();
      break;
    }
    case 'frostshade': {
      // a ragged cold mist with pale eyes
      ctx.fillStyle = flash ? '#eef6fb' : spec.body;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 10);
      ctx.quadraticCurveTo(x - 18, y - 14 + bob, x - 4, y - 18 + bob);
      ctx.quadraticCurveTo(x, y - 26 + bob, x + 4, y - 18 + bob);
      ctx.quadraticCurveTo(x + 18, y - 14 + bob, x + 14, y + 10);
      ctx.quadraticCurveTo(x, y + 4, x - 14, y + 10);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e8f6ff';
      ctx.fillRect(x - 6, y - 12 + bob, 3, 3);
      ctx.fillRect(x + 3, y - 12 + bob, 3, 3);
      break;
    }
    case 'mirelurker': {
      // a low shell-backed lurker with stalk eyes
      ctx.fillStyle = flash ? '#6f9a80' : spec.body;
      ctx.beginPath();
      ctx.ellipse(x, y + bob * 0.5, 17, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2a3a30';
      ctx.lineWidth = 2.4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + s * 8, y + 8);
        ctx.lineTo(x + s * 13, y + 14);
        ctx.stroke();
      }
      // eye stalks
      ctx.strokeStyle = spec.glow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 8); ctx.lineTo(x - 6, y - 16 + bob);
      ctx.moveTo(x + 4, y - 8); ctx.lineTo(x + 6, y - 16 + bob);
      ctx.stroke();
      ctx.fillStyle = spec.glow;
      ctx.fillRect(x - 8, y - 18 + bob, 3, 3);
      ctx.fillRect(x + 5, y - 18 + bob, 3, 3);
      break;
    }
  }
  ctx.restore();

  // a sliver of health above the hurt
  if (e.hp < spec.hp) {
    const w = 30;
    ctx.fillStyle = 'rgba(20,12,8,0.7)';
    ctx.fillRect(x - w / 2, y - spec.radius - 14, w, 4);
    ctx.fillStyle = '#ff8c42';
    ctx.fillRect(x - w / 2, y - spec.radius - 14, w * Math.max(0, e.hp / spec.hp), 4);
  }
}
