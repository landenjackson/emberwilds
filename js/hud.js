// HUD: health & stamina bars, the ember/inventory strip, the quest tracker with distance,
// interaction prompts, dialogue box, toasts and the compass strip. Drawn over the world.

import { VIEW_W, VIEW_H, PLAYER, BIOME_NAMES } from './config.js';
import { staminaMax } from './player.js';
import { dist, compass } from './rng.js';
import { drawObjectiveArrow } from './scenery.js';

export class Hud {
  constructor() {
    this.toasts = [];    // {text, life}
    this.dialogue = null; // {name, lines, life}
    this.visible = true;
  }

  toast(text) {
    this.toasts.push({ text, life: 4 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  showDialogue(name, lines) {
    this.dialogue = { name, lines, life: 6.5 };
  }

  update(dt) {
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      this.toasts[i].life -= dt;
      if (this.toasts[i].life <= 0) this.toasts.splice(i, 1);
    }
    if (this.dialogue) {
      this.dialogue.life -= dt;
      if (this.dialogue.life <= 0) this.dialogue = null;
    }
  }

  damageNumber(x, y, amount, crit) {
    // damage numbers live in combat.js; the HUD delegates for API symmetry
    if (this.onDamageNumber) this.onDamageNumber(x, y, amount, crit);
  }

  draw(ctx, g) {
    if (!this.visible) return;
    const p = g.player;

    // ---- vitals, top-left ----
    this.bar(ctx, 24, 24, 240, 16, p.hp / p.maxHp, '#e2543a', '#8a2a1a', 'HEALTH');
    const sMax = staminaMax(p);
    this.bar(ctx, 24, 48, 200, 11, p.stamina / sMax, '#ffb35c', '#8a5a2a', 'STAMINA');

    // ---- biome + time, top-left under bars ----
    const biome = BIOME_NAMES[g.world.biomeTileAtPx(p.x, p.y)];
    const phase = g.dayT < 0.22 ? 'night' : g.dayT < 0.3 ? 'dawn' : g.dayT < 0.7 ? 'day' : g.dayT < 0.8 ? 'dusk' : 'night';
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = 'rgba(240,220,190,0.85)';
    ctx.fillText(`${biome} — ${phase}`, 24, 84);

    // ---- inventory strip, bottom-left ----
    const items = [
      { icon: '◆', color: '#ff9d45', label: 'embers', count: p.embers },
      { icon: '❁', color: '#7fe0a0', label: 'glowcaps', count: p.glowcaps },
    ];
    if (p.whistle) items.push({ icon: '♪', color: '#ffd9a0', label: 'strider', count: 1 });
    let ix = 24;
    const iy = VIEW_H - 46;
    for (const it of items) {
      ctx.fillStyle = 'rgba(20,14,10,0.78)';
      ctx.fillRect(ix, iy, 84, 30);
      ctx.strokeStyle = '#5a4432';
      ctx.lineWidth = 1;
      ctx.strokeRect(ix, iy, 84, 30);
      ctx.fillStyle = it.color;
      ctx.font = '16px Georgia, serif';
      ctx.fillText(it.icon, ix + 9, iy + 21);
      ctx.fillStyle = '#f0e0c8';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.fillText(String(it.count), ix + 30, iy + 20);
      ctx.font = '10px Georgia, serif';
      ctx.fillStyle = 'rgba(220,200,170,0.7)';
      ctx.fillText(it.label, ix + 9, iy + 28);
      ix += 92;
    }

    // ---- quest tracker, bottom-right ----
    const obj = g.quests.mainObjective();
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillStyle = '#1a0e08';
    ctx.fillText('EXPEDITION', VIEW_W - 214 + 1, VIEW_H - 96 + 1);
    ctx.fillStyle = '#ffb35c';
    ctx.fillText('EXPEDITION', VIEW_W - 214, VIEW_H - 96);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = '#f0e0c8';
    const lines = wrapText(ctx, obj.text, 300);
    let ty = VIEW_H - 74;
    for (const line of lines) {
      ctx.fillText(line, VIEW_W - 214, ty);
      ty += 17;
    }
    if (obj.x !== undefined && !obj.done) {
      const d = Math.round(dist(p.x, p.y, obj.x, obj.y) / 10);
      const dir = compass(obj.x - p.x, obj.y - p.y);
      ctx.fillStyle = '#d8c8a8';
      ctx.fillText(`${d}m ${dir}`, VIEW_W - 214, ty + 2);
    }
    // active side quest, if any
    const active = g.quests.side.find((q) => q.state === 'active' || q.state === 'complete');
    if (active) {
      ctx.font = '12px Georgia, serif';
      ctx.fillStyle = active.state === 'complete' ? '#7fe0a0' : '#c8b8a0';
      ctx.fillText(`${active.name} (${active.progress}/${active.goal})${active.state === 'complete' ? ' — return!' : ''}`, VIEW_W - 214, ty + 20);
    }
    ctx.textAlign = 'left';

    // ---- interaction prompt, bottom-centre ----
    if (g.currentInteraction && !p.mounted) {
      const prompt = g.currentInteraction.prompt;
      if (prompt) {
        ctx.font = '15px Georgia, serif';
        const w = ctx.measureText(prompt).width + 28;
        ctx.fillStyle = 'rgba(20,14,10,0.82)';
        ctx.fillRect(VIEW_W / 2 - w / 2, VIEW_H - 110, w, 30);
        ctx.strokeStyle = '#7a5a3a';
        ctx.strokeRect(VIEW_W / 2 - w / 2, VIEW_H - 110, w, 30);
        ctx.fillStyle = '#ffe8c8';
        ctx.textAlign = 'center';
        ctx.fillText(prompt, VIEW_W / 2, VIEW_H - 89);
        ctx.textAlign = 'left';
      }
    }

    // ---- objective arrow at screen edge ----
    drawObjectiveArrow(ctx, g);

    // ---- toasts, top-centre ----
    let toy = 66;
    ctx.textAlign = 'center';
    for (const t of this.toasts) {
      const alpha = Math.min(1, t.life);
      ctx.globalAlpha = alpha;
      ctx.font = '14px Georgia, serif';
      const w = ctx.measureText(t.text).width + 30;
      ctx.fillStyle = 'rgba(24,16,10,0.85)';
      ctx.fillRect(VIEW_W / 2 - w / 2, toy - 17, w, 26);
      ctx.strokeStyle = 'rgba(122,90,58,0.8)';
      ctx.strokeRect(VIEW_W / 2 - w / 2, toy - 17, w, 26);
      ctx.fillStyle = '#ffe8c8';
      ctx.fillText(t.text, VIEW_W / 2, toy);
      toy += 34;
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';

    // ---- dialogue box ----
    if (this.dialogue) {
      const d = this.dialogue;
      const bw = 560, bx = (VIEW_W - bw) / 2, by = VIEW_H - 210;
      ctx.globalAlpha = Math.min(1, d.life);
      ctx.fillStyle = 'rgba(20,14,10,0.92)';
      ctx.fillRect(bx, by, bw, 92);
      ctx.strokeStyle = '#7a5a3a';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, 92);
      ctx.fillStyle = '#ffb35c';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(d.name, bx + 18, by + 24);
      ctx.font = '13.5px Georgia, serif';
      ctx.fillStyle = '#f0e0c8';
      let dy = by + 46;
      for (const line of d.lines) {
        for (const wline of wrapText(ctx, line, bw - 36)) {
          ctx.fillText(wline, bx + 18, dy);
          dy += 18;
        }
      }
      ctx.globalAlpha = 1;
    }

    // ---- hurt vignette ----
    if (p.hurtTimer > 0) {
      const v = p.hurtTimer / 0.35;
      const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
      grad.addColorStop(0, 'rgba(180,30,10,0)');
      grad.addColorStop(1, `rgba(180,30,10,${0.45 * v})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  bar(ctx, x, y, w, h, frac, color, back, label) {
    frac = Math.max(0, Math.min(1, frac));
    ctx.fillStyle = 'rgba(20,14,10,0.78)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = back;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * frac, h);
    // tick marks
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (w / 4) * i, y);
      ctx.lineTo(x + (w / 4) * i, y + h);
      ctx.stroke();
    }
    ctx.font = 'bold 10px Georgia, serif';
    ctx.fillStyle = 'rgba(255,240,215,0.9)';
    ctx.fillText(label, x + 4, y + h - 3);
  }
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}
