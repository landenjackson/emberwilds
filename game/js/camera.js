// Camera: smooth follow with velocity lookahead, world clamping and impact shake.
// The lookahead leans the frame into the direction of travel so the player sees where
// they are going — the "camera that frames the distance" the frontier deserves.

import { WORLD_PX, VIEW_W, VIEW_H } from './config.js';
import { clamp, lerp } from './rng.js';

export class Camera {
  constructor() {
    this.x = WORLD_PX / 2;
    this.y = WORLD_PX / 2;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shake = 0;
  }

  snapTo(x, y) {
    this.x = x;
    this.y = y;
  }

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  follow(target, vx, vy, dt) {
    // Lead the camera a third of a second ahead of the velocity vector.
    const leadX = target.x + vx * 0.32;
    const leadY = target.y + vy * 0.32;
    const smooth = 1 - Math.exp(-6 * dt);
    this.x = lerp(this.x, leadX, smooth);
    this.y = lerp(this.y, leadY, smooth);
    // Keep the view inside the world bounds.
    this.x = clamp(this.x, VIEW_W / 2, WORLD_PX - VIEW_W / 2);
    this.y = clamp(this.y, VIEW_H / 2, WORLD_PX - VIEW_H / 2);
    // Decay shake and rebuild its offset.
    this.shake = Math.max(0, this.shake - dt * 26);
    const s = this.shake;
    this.shakeX = (Math.random() - 0.5) * 2 * s;
    this.shakeY = (Math.random() - 0.5) * 2 * s;
  }

  /** World-space to screen-space translate for a frame's render. */
  get offsetX() { return Math.round(this.x - VIEW_W / 2 + this.shakeX); }
  get offsetY() { return Math.round(this.y - VIEW_H / 2 + this.shakeY); }
}
