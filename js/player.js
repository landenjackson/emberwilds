// The ember-walker: the player character. Movement has real weight — acceleration, friction,
// stamina-bought dashes — and a facing that tracks the mouse for aimed melee.

import { PLAYER, B_MIRE, B_DUNES, B_FROST, WORLD_PX } from './config.js';
import { clamp, dist } from './rng.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    facing: 0,
    hp: PLAYER.maxHp,
    maxHp: PLAYER.maxHp,
    stamina: PLAYER.maxStamina,
    maxStamina: PLAYER.maxStamina,
    staminaDelay: 0,
    attackTimer: 0,
    swingA: 0,          // swing animation progress 0..1
    swingDir: 0,
    dashTimer: 0,
    hurtTimer: 0,
    invuln: 0,
    mounted: false,
    stepPhase: 0,       // walk-cycle animation phase
    embers: 0,
    glowcaps: 0,
    whistle: false,     // earned by taming the strider
    staminaUpgrades: 0,
  };
}

/** Apply movement, hazards, stamina and timers for one frame. */
export function updatePlayer(g, dt) {
  const p = g.player;
  const input = g.input;
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.swingA = Math.max(0, p.swingA - dt / 0.18);

  // Facing follows the mouse cursor for aimed combat.
  if (!p.mounted || true) {
    p.facing = Math.atan2(
      g.input.mouse.y + g.camera.offsetY - p.y,
      g.input.mouse.x + g.camera.offsetX - p.x,
    );
  }

  // Mounted movement is handled by the strider's update; this is the on-foot body.
  if (p.mounted) { updateStamina(p, dt, false); return; }

  const axis = input.moveAxis();
  const biome = g.world.biomeTileAtPx(p.x, p.y);
  const hazard = biome === B_MIRE
    ? { slow: 0.55, sting: 0 }
    : biome === B_DUNES
      ? { slow: 0.05, sting: 4 }
      : biome === B_FROST
        ? { slow: 0.12, sting: 1.2 }
        : { slow: 0, sting: 0 };

  // Hazards bite slowly over time on foot (the strider ignores them entirely).
  if (hazard.sting > 0) {
    p.hazardTick = (p.hazardTick || 0) + hazard.sting * dt;
    if (p.hazardTick > 6) { p.hazardTick = 0; damagePlayer(g, 3, null); }
  }

  const maxSpeed = PLAYER.walkSpeed * (1 - hazard.slow);
  p.vx += axis.x * PLAYER.accel * dt;
  p.vy += axis.y * PLAYER.accel * dt;

  // Friction: exponential damping gives starts and stops real weight.
  const damp = Math.exp(-PLAYER.friction * dt);
  p.vx *= damp;
  p.vy *= damp;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > maxSpeed) { p.vx *= maxSpeed / sp; p.vy *= maxSpeed / sp; }

  p.x = clamp(p.x + p.vx * dt, 20, WORLD_PX - 20);
  p.y = clamp(p.y + p.vy * dt, 20, WORLD_PX - 20);

  p.stepPhase += sp * dt * 0.05;
  updateStamina(p, dt, sp > 40);
}

function updateStamina(p, dt, moving) {
  p.staminaDelay = Math.max(0, p.staminaDelay - dt);
  if (p.staminaDelay <= 0) {
    const bonus = 1 + p.staminaUpgrades * 0.35;
    p.stamina = Math.min(p.maxStamina * bonus, p.stamina + PLAYER.staminaRegen * bonus * dt * (moving ? 0.55 : 1));
  }
}

export function staminaMax(p) { return p.maxStamina * (1 + p.staminaUpgrades * 0.35); }

/** Dash: a burst of velocity with brief invulnerability, paid for in stamina. */
export function tryDash(g) {
  const p = g.player;
  if (p.mounted || p.dashTimer > 0 || p.stamina < PLAYER.dashStamina) return;
  p.stamina -= PLAYER.dashStamina;
  p.staminaDelay = PLAYER.staminaRegenDelay;
  const axis = g.input.moveAxis();
  const a = (axis.x || axis.y) ? Math.atan2(axis.y, axis.x) : p.facing;
  p.vx = Math.cos(a) * PLAYER.dashImpulse;
  p.vy = Math.sin(a) * PLAYER.dashImpulse;
  p.dashTimer = 0.22;
  p.invuln = 0.3;
  g.audio.play('dash');
  g.particles.burst(p.x, p.y, 10, '#ffb35c', 120);
}

/** Melee swipe toward the mouse: an arc hitbox resolved by combat.js. */
export function tryAttack(g) {
  const p = g.player;
  if (p.attackTimer > 0) return;
  p.attackTimer = PLAYER.attackCooldown;
  p.swingA = 1;
  p.swingDir = p.facing;
  g.audio.play('swing');
  g.combat.resolveSwipe(g, p.x, p.y, p.facing);
}

export function damagePlayer(g, amount, source) {
  const p = g.player;
  if (p.invuln > 0) return;
  p.hp -= amount;
  p.invuln = 0.6;
  p.hurtTimer = 0.35;
  g.camera.addShake(6);
  g.audio.play('hurt');
  g.particles.burst(p.x, p.y, 8, '#ff5a3a', 140);
  if (source) {
    const a = Math.atan2(p.y - source.y, p.x - source.x);
    p.vx += Math.cos(a) * 180;
    p.vy += Math.sin(a) * 180;
  }
  if (p.hp <= 0) {
    p.hp = 0;
    g.events.playerDied = true;
  }
}

/** Draw the ember-walker: hooded charcoal cloak with ember trim, plus swing arc when attacking.
 *  Mounted, only the rider's hooded upper body is drawn, sitting in the strider's saddle. */
export function drawPlayer(ctx, p, time) {
  const bob = Math.sin(p.stepPhase) * 2.2;
  const x = p.x, y = p.y + (p.mounted ? -30 : 0);

  if (p.mounted) {
    // compact rider: hood, shoulders, ember eyes — the strider body carries the silhouette
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2f28';
    ctx.beginPath();
    ctx.ellipse(x, y - 2, 9, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241c18';
    ctx.beginPath();
    ctx.arc(x, y - 11, 6.5, 0, Math.PI * 2);
    ctx.fill();
    const fx = Math.cos(p.facing) * 2.2;
    const fy = Math.sin(p.facing) * 1.8;
    ctx.fillStyle = '#ffb35c';
    ctx.fillRect(x - 2.6 + fx, y - 12 + fy, 2.2, 2.2);
    ctx.fillRect(x + 1 + fx, y - 12 + fy, 2.2, 2.2);
    // swing arc still shows while mounted
    if (p.swingA > 0) drawSwipe(ctx, p, x, y);
    return;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.3, 1.3);
  ctx.translate(-x, -y);

  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, p.y + 12, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.hurtTimer > 0 && Math.floor(time * 20) % 2 === 0) {
    ctx.globalAlpha = 0.5; // hurt flash
  }

  // cloak
  const grad = ctx.createLinearGradient(x, y - 20, x, y + 10);
  grad.addColorStop(0, '#4a3c34');
  grad.addColorStop(1, '#2e2420');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 10 + bob * 0.4);
  ctx.quadraticCurveTo(x - 12, y - 8, x, y - 16 + bob * 0.5);
  ctx.quadraticCurveTo(x + 12, y - 8, x + 10, y + 10 + bob * 0.4);
  ctx.closePath();
  ctx.fill();

  // hood + face shadow
  ctx.fillStyle = '#241c18';
  ctx.beginPath();
  ctx.arc(x, y - 13 + bob * 0.5, 7.5, 0, Math.PI * 2);
  ctx.fill();
  // ember eyes under the hood
  ctx.fillStyle = '#ffb35c';
  const fx = Math.cos(p.facing) * 2.4;
  const fy = Math.sin(p.facing) * 2;
  ctx.fillRect(x - 3 + fx, y - 14 + fy + bob * 0.5, 2.4, 2.4);
  ctx.fillRect(x + 1 + fx, y - 14 + fy + bob * 0.5, 2.4, 2.4);

  // ember-trim scarf trailing opposite of movement
  const trail = Math.atan2(-p.vy, -p.vx);
  ctx.strokeStyle = '#ff7b3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 8);
  ctx.quadraticCurveTo(
    x + Math.cos(trail) * 10, y - 8 + Math.sin(trail) * 8,
    x + Math.cos(trail) * 18, y - 4 + Math.sin(trail) * 14,
  );
  ctx.stroke();

  ctx.globalAlpha = 1;

  // attack swipe arc
  if (p.swingA > 0) drawSwipe(ctx, p, x, y);

  ctx.restore();
}

/** The aimed swipe arc shared by the standing and riding poses. */
function drawSwipe(ctx, p, x, y) {
  const t = 1 - p.swingA;
  const sweep = PLAYER.attackArc;
  const a0 = p.swingDir - sweep / 2 + sweep * Math.max(0, t * 1.4 - 0.2);
  ctx.strokeStyle = `rgba(255,179,92,${0.85 * p.swingA})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER.attackRange * 0.8, a0, a0 + sweep * 0.55);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,240,200,${0.5 * p.swingA})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER.attackRange * 0.65, a0, a0 + sweep * 0.55);
  ctx.stroke();
}
