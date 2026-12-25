// The cinder strider: a tall ember-feathered bird-beast tameable at the stable.
// Mounted it gallops 2.5x the walker's speed and crosses mire, vents and chill unbothered —
// the vehicle half of "crossed on foot or by vehicle".

import { MOUNT, WORLD_PX } from './config.js';
import { clamp, dist, angleLerp } from './rng.js';

/** The stable's strider, before taming; afterwards it follows the player. */
export function createStrider(stable) {
  return {
    x: stable.x, y: stable.y + 40,
    homeX: stable.x, homeY: stable.y + 40,
    vx: 0, vy: 0,
    facing: 0,
    tamed: false,
    mounted: false,
    stepPhase: 0,
    peck: 0,
  };
}

export function updateStrider(g, dt) {
  const s = g.strider;
  const p = g.player;
  s.peck = Math.max(0, s.peck - dt);
  if (s.mounted) {
    // Gallop: strong acceleration toward the held direction, generous top speed.
    const axis = g.input.moveAxis();
    const accel = 2400;
    s.vx += axis.x * accel * dt;
    s.vy += axis.y * accel * dt;
    const damp = Math.exp(-4.6 * dt);
    s.vx *= damp;
    s.vy *= damp;
    const sp = Math.hypot(s.vx, s.vy);
    const maxSp = MOUNT.followSpeed * 1.4;
    if (sp > maxSp) { s.vx *= maxSp / sp; s.vy *= maxSp / sp; }
    s.x = clamp(s.x + s.vx * dt, 20, WORLD_PX - 20);
    s.y = clamp(s.y + s.vy * dt, 20, WORLD_PX - 20);
    if (sp > 30) s.facing = angleLerp(s.facing, Math.atan2(s.vy, s.vx), 1 - Math.exp(-10 * dt));
    s.stepPhase += sp * dt * 0.03;
    // Keep the rider glued to the saddle.
    p.x = s.x;
    p.y = s.y;
    p.vx = s.vx;
    p.vy = s.vy;
    if (sp > 250 && Math.random() < dt * 14) g.particles.ember(s.x, s.y + 4, '#ff9d45');
  } else if (s.tamed) {
    // Loyal follow at a heel distance.
    const d = dist(s.x, s.y, p.x, p.y);
    if (d > 90) {
      const a = Math.atan2(p.y - s.y, p.x - s.x);
      const speed = Math.min(MOUNT.followSpeed, (d - 60) * 3.2);
      s.vx = Math.cos(a) * speed;
      s.vy = Math.sin(a) * speed;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.facing = angleLerp(s.facing, a, 1 - Math.exp(-8 * dt));
      s.stepPhase += speed * dt * 0.03;
    } else {
      s.vx *= 0.8; s.vy *= 0.8;
    }
  } else {
    // Untamed: paces the paddock and pecks at cinders.
    s.wanderT = (s.wanderT || 0) - dt;
    if (s.wanderT <= 0) {
      s.wanderT = 2 + Math.random() * 3;
      s.wanderA = Math.random() * Math.PI * 2;
      if (Math.random() < 0.3) s.peck = 0.8;
    }
    s.vx = Math.cos(s.wanderA || 0) * 30;
    s.vy = Math.sin(s.wanderA || 0) * 30;
    s.x = clamp(s.x + s.vx * dt, s.homeX - 120, s.homeX + 120);
    s.y = clamp(s.y + s.vy * dt, s.homeY - 100, s.homeY + 100);
    if (s.peck <= 0) s.facing = angleLerp(s.facing, s.wanderA || 0, 1 - Math.exp(-3 * dt));
    s.stepPhase += 30 * dt * 0.03;
  }
}

export function mountStrider(g) {
  const s = g.strider;
  const p = g.player;
  if (!s.tamed || s.mounted || dist(s.x, s.y, p.x, p.y) > 90) return false;
  s.mounted = true;
  p.mounted = true;
  g.audio.play('mount');
  g.hud.toast('You mount the cinder strider. Hazards cannot touch you now.');
  return true;
}

export function dismountStrider(g) {
  const s = g.strider;
  const p = g.player;
  if (!s.mounted) return false;
  s.mounted = false;
  p.mounted = false;
  s.x = p.x + 26;
  s.y = p.y + 12;
  g.audio.play('mount');
  return true;
}

/** Draw the strider: long ember-plumed legs, dark plumage, glowing crest. */
export function drawStrider(ctx, s, time) {
  const bob = Math.sin(s.stepPhase) * 3;
  const x = s.x, y = s.y;
  const face = s.facing;
  const fx = Math.cos(face);

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(face + Math.PI / 2); // body drawn facing -Y, rotated toward facing
  ctx.scale(1.25, 1.25);

  // warm saddle blanket so a rider reads clearly on the back
  if (s.mounted) {
    ctx.fillStyle = '#8a4a28';
    ctx.beginPath();
    ctx.ellipse(0, -6, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffcf7a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // legs (two visible pairs with a stride gait)
  ctx.strokeStyle = '#3a241a';
  ctx.lineWidth = 3.4;
  for (const side of [-1, 1]) {
    const phase = s.stepPhase * 0.35 + (side > 0 ? 0 : Math.PI);
    const lift = Math.max(0, Math.sin(phase)) * 6;
    ctx.beginPath();
    ctx.moveTo(side * 8, -4);
    ctx.lineTo(side * 11, 8 + lift * 0.4);
    ctx.lineTo(side * 9, 18 - lift);
    ctx.stroke();
  }

  // body
  const grad = ctx.createLinearGradient(0, -22, 0, 12);
  grad.addColorStop(0, '#5a3524');
  grad.addColorStop(1, '#33201a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, -2 + bob * 0.3, 13, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // neck + head
  ctx.fillStyle = '#4a2c1e';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(4, -30, 2, -38);
  ctx.lineTo(7, -36);
  ctx.quadraticCurveTo(7, -26, 6, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2018';
  ctx.beginPath();
  ctx.ellipse(4.5, -38 + bob * 0.4, 5, 4, 0.4, 0, Math.PI * 2);
  ctx.fill();
  // beak
  ctx.fillStyle = '#d8a85c';
  ctx.beginPath();
  ctx.moveTo(8, -40);
  ctx.lineTo(15, -37.5);
  ctx.lineTo(8, -35);
  ctx.closePath();
  ctx.fill();
  // ember eye
  ctx.fillStyle = '#ffcf7a';
  ctx.fillRect(5, -40 + bob * 0.4, 2.4, 2.4);

  // ember plume crest
  ctx.strokeStyle = '#ff8c42';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(1, -42);
  ctx.quadraticCurveTo(-4, -50, -2 + Math.sin(time * 3) * 2, -55);
  ctx.stroke();
  ctx.strokeStyle = '#ffcf7a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(3, -43);
  ctx.quadraticCurveTo(2, -50, 6 + Math.sin(time * 3 + 1) * 2, -54);
  ctx.stroke();

  // tail plumage
  for (let i = -1; i <= 1; i++) {
    ctx.strokeStyle = i === 0 ? '#ff9d45' : '#c9541f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.quadraticCurveTo(i * 8, 26, i * 13, 34 + Math.sin(time * 2.5 + i) * 2);
    ctx.stroke();
  }

  ctx.restore();

  if (!s.tamed) {
    // a timid question mark of embers above the untamed beast
    ctx.fillStyle = '#ffcf7a';
    ctx.globalAlpha = 0.6 + Math.sin(time * 2) * 0.3;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('?', x - 3, y - 62);
    ctx.globalAlpha = 1;
  }
}
