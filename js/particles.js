// Particles: embers, dust, hit bursts, ambient ash drift and magnetised pickups.
// One pooled system; cheap enough to keep the world feeling alive at all times.

export class Particles {
  constructor() {
    this.sparks = [];   // short-lived burst particles
    this.pickups = [];  // ember drops that fly to the player
    this.ambient = [];  // drifting ash / snow / pollen
  }

  burst(x, y, n, color, speed) {
    if (g && g.lite) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.sparks.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
        life: 0.4 + Math.random() * 0.5, maxLife: 0.9,
        size: 1.5 + Math.random() * 2.5, color,
      });
    }
  }

  ember(x, y, color) {
    this.sparks.push({
      x, y,
      vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 50,
      life: 0.8 + Math.random() * 0.8, maxLife: 1.6,
      size: 1.5 + Math.random() * 2, color,
      gravity: -30, // embers rise
    });
  }

  /** A pickup drop (ember / glowcap shard) that waits, then homes to the player. */
  spawnPickup(x, y, kind) {
    this.pickups.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, kind, age: 0 });
  }

  update(g, dt) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) { this.sparks.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const g0 = s.gravity !== undefined ? s.gravity : 220;
      s.vy += g0 * dt;
      s.vx *= 1 - 1.6 * dt;
    }
    // pickups: scatter, then magnet to the player
    const p = g.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const u = this.pickups[i];
      u.age += dt;
      const d = Math.hypot(p.x - u.x, p.y - u.y);
      if (u.age > 0.35 && d < 130) {
        const a = Math.atan2(p.y - u.y, p.x - u.x);
        const pull = 340 + (130 - d) * 4;
        u.vx = Math.cos(a) * pull;
        u.vy = Math.sin(a) * pull;
        if (d < 18) {
          this.pickups.splice(i, 1);
          if (u.kind === 'ember') {
            p.embers += 1;
            g.audio.play('pickup');
          }
          continue;
        }
      } else {
        u.vx *= 1 - 3 * dt;
        u.vy *= 1 - 3 * dt;
      }
      u.x += u.vx * dt;
      u.y += u.vy * dt;
    }
    // ambient drift: ash in most biomes, snow in the frost
    const lite = g.lite === true;
    const cap = lite ? 16 : 40;
    const rate = lite ? 8 : 20;
    const biome = g.world.biomeTileAtPx(g.camera.x, g.camera.y);
    if (this.ambient.length < cap && Math.random() < dt * rate) {
      const cam = g.camera;
      this.ambient.push({
        x: cam.offsetX + Math.random() * 1300,
        y: cam.offsetY - 20,
        vx: -12 - Math.random() * 20,
        vy: biome === 3 ? 40 + Math.random() * 30 : 14 + Math.random() * 18,
        size: biome === 3 ? 1.6 + Math.random() * 1.6 : 1 + Math.random() * 1.6,
        color: biome === 3 ? 'rgba(220,235,245,0.8)' : 'rgba(255,160,90,0.5)',
      });
    }
    for (let i = this.ambient.length - 1; i >= 0; i--) {
      const a = this.ambient[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.y > g.camera.offsetY + 740 || a.x < g.camera.offsetX - 30) this.ambient.splice(i, 1);
    }
  }

  draw(ctx) {
    // pickups glow
    for (const u of this.pickups) {
      const pulse = 0.7 + Math.sin(u.age * 8) * 0.3;
      const grad = ctx.createRadialGradient(u.x, u.y, 0, u.x, u.y, 9);
      grad.addColorStop(0, '#ffe8c0');
      grad.addColorStop(0.5, '#ff9d45');
      grad.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.globalAlpha = pulse;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(u.x, u.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // sparks
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    // ambient drift
    for (const a of this.ambient) {
      ctx.fillStyle = a.color;
      ctx.fillRect(a.x, a.y, a.size, a.size);
    }
  }
}
