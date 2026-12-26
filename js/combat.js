// Combat: resolving the player's swipe against enemies, contact damage back,
// floating damage numbers and the kill feed that feeds the quests.

import { PLAYER, ENEMY_SPECIES } from './config.js';
import { dist2 } from './rng.js';
import { damagePlayer } from './player.js';
import { damageEnemy } from './enemies.js';

export class Combat {
  constructor() {
    this.numbers = []; // floating damage numbers {x,y,vy,text,crit,life}
  }

  /** The player's swing: damage every living enemy inside the aim arc. */
  resolveSwipe(g, x, y, facing) {
    const range = PLAYER.attackRange + 8;
    const halfArc = PLAYER.attackArc / 2;
    for (const e of g.world.enemies) {
      if (e.hp === 0) continue;
      const dx = e.x - x, dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 > range * range) continue;
      let a = Math.atan2(dy, dx) - facing;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      if (Math.abs(a) > halfArc) continue;
      const spec = ENEMY_SPECIES[e.species];
      const dmg = PLAYER.attackDamage + Math.floor(Math.random() * PLAYER.attackVariance) - Math.floor(spec.hp / 40);
      const kb = PLAYER.attackKnockback;
      damageEnemy(g, e, Math.max(6, dmg), (dx / Math.sqrt(d2 || 1)) * kb, (dy / Math.sqrt(d2 || 1)) * kb);
    }
  }

  hitPlayer(g, amount, source) {
    damagePlayer(g, amount, source);
    this.number(g.player.x, g.player.y - 26, `-${amount}`, true);
  }

  /** Queue a floating damage number in world space. */
  number(x, y, text, crit) {
    this.numbers.push({ x, y, vy: -34, text, crit, life: 0.9 });
  }

  update(dt) {
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i];
      n.life -= dt;
      n.y += n.vy * dt;
      n.vy *= 0.92;
      if (n.life <= 0) this.numbers.splice(i, 1);
    }
  }

  draw(ctx) {
    ctx.textAlign = 'center';
    for (const n of this.numbers) {
      ctx.globalAlpha = Math.min(1, n.life * 2);
      ctx.font = n.crit ? 'bold 15px Georgia, serif' : 'bold 13px Georgia, serif';
      ctx.fillStyle = '#1a0e08';
      ctx.fillText(n.text, n.x + 1, n.y + 1);
      ctx.fillStyle = n.crit ? '#ffd9a0' : '#ffb35c';
      ctx.fillText(n.text, n.x, n.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}
