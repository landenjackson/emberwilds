// Day/night lighting: a darkness sheet with light holes cut for the player's lantern,
// campfires, glowing landmarks and lit beacons, plus a warm dusk tint.

import { DAY_LENGTH, VIEW_W, VIEW_H } from './config.js';

export class Lighting {
  constructor() {
    this.sheet = document.createElement('canvas');
    this.sheet.width = VIEW_W;
    this.sheet.height = VIEW_H;
    this.ctx = this.sheet.getContext('2d');
  }

  /** Ambient darkness 0 (noon) .. 1 (deep night) from the time of day. */
  darknessAt(dayT) {
    // day: 0.25..0.75 is bright; ramp to night at the edges
    if (dayT > 0.25 && dayT < 0.75) return 0.12;
    if (dayT >= 0.75 && dayT < 0.85) return 0.12 + ((dayT - 0.75) / 0.1) * 0.5;
    if (dayT >= 0.85 || dayT < 0.18) return 0.62;
    return 0.62 - ((dayT - 0.18) / 0.07) * 0.5;
  }

  draw(g, ctx) {
    const dayT = g.dayT;
    const dark = this.darknessAt(dayT);
    if (dark < 0.14) return;

    const c = this.ctx;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, VIEW_W, VIEW_H);
    c.fillStyle = `rgba(10,8,26,${dark})`;
    c.fillRect(0, 0, VIEW_W, VIEW_H);

    // cut light holes
    c.globalCompositeOperation = 'destination-out';
    const ox = g.camera.offsetX, oy = g.camera.offsetY;
    const cut = (wx, wy, radius, strength) => {
      const sx = wx - ox, sy = wy - oy;
      if (sx < -radius || sy < -radius || sx > VIEW_W + radius || sy > VIEW_H + radius) return;
      const grad = c.createRadialGradient(sx, sy, radius * 0.15, sx, sy, radius);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(sx, sy, radius, 0, Math.PI * 2);
      c.fill();
    };

    // the walker's own ember lantern
    cut(g.player.x, g.player.y, 190, 0.9);
    // campfires
    for (const f of g.world.landmarks.campfires) cut(f.x, f.y, 150, 0.85);
    // villages glow
    for (const v of g.world.landmarks.villages) cut(v.x, v.y, 220, 0.75);
    // lit beacons throw far light
    for (const b of g.world.landmarks.beacons) {
      if (b.lit) cut(b.x, b.y, 330, 0.95);
    }
    // emberwood canopy glow, softly, from tree-dense ground is too costly; ember flecks instead:
    c.globalCompositeOperation = 'source-over';

    ctx.drawImage(this.sheet, 0, 0);

    // warm dusk/night tint on top
    if (dayT >= 0.75 || dayT < 0.22) {
      ctx.fillStyle = 'rgba(30,20,60,0.16)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (dayT >= 0.68 && dayT < 0.75) {
      ctx.fillStyle = `rgba(255,110,40,${0.14 * ((dayT - 0.68) / 0.07)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }
}
