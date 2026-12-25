// Scenery: drawing the landmarks that make the frontier readable from a distance —
// ruined beacons with fire columns, villages, attuning obelisks, the strider stable,
// campfires, glowcaps, emberberries and cinder caches — plus interaction prompts.

import { VIEW_W, VIEW_H, BEACON_COSTS } from './config.js';
import { dist } from './rng.js';

/** Which interactable, if any, is within reach of the player; used by prompts and E handling. */
export function findInteraction(g) {
  const p = g.player;
  const reach = 64;
  const lm = g.world.landmarks;
  let best = null;
  let bestD = reach;
  const consider = (x, y, kind, data) => {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = { kind, data, x, y }; }
  };
  for (const b of lm.beacons) consider(b.x, b.y, 'beacon', b);
  for (const n of g.npcs) consider(n.x, n.y, 'npc', n);
  for (const f of lm.campfires) consider(f.x, f.y, 'campfire', f);
  for (const o of lm.obelisks) consider(o.x, o.y, 'obelisk', o);
  consider(lm.stable.x, lm.stable.y, 'stable', lm.stable);
  for (const c of lm.glowcaps) if (!c.taken) consider(c.x, c.y, 'glowcap', c);
  for (const b of lm.berries) if (!b.taken) consider(b.x, b.y, 'berry', b);
  for (const c of g.world.caches) if (!c.taken) consider(c.x, c.y, 'cache', c);
  return best;
}

/** The prompt text for an interaction, or null when there is nothing to say. */
export function interactionPrompt(g, hit) {
  const p = g.player;
  switch (hit.kind) {
    case 'beacon': {
      if (hit.data.lit) return 'The beacon burns bright.';
      const cost = BEACON_COSTS[g.quests.mainStage];
      const isNext = g.world.landmarks.beacons[g.quests.mainStage] === hit.data;
      if (!isNext) return 'A dark beacon. The wilds are not ready for its flame.';
      return p.embers >= cost ? `[E] Rekindle the ${hit.data.name} — ${cost} embers` : `The ${hit.data.name} needs ${cost} embers (you carry ${p.embers})`;
    }
    case 'npc': {
      if (hit.data.questState === 'offered') return `[E] Talk to ${hit.data.name} (!)`;
      if (hit.data.questState === 'active') return `[E] Talk to ${hit.data.name} (?)`;
      if (hit.data.questState === 'complete') return `[E] Claim your reward from ${hit.data.name}`;
      return `[E] Talk to ${hit.data.name}`;
    }
    case 'campfire': return '[E] Rest & save at the campfire';
    case 'obelisk': return hit.data.attuned ? 'The stone hums, attuned.' : '[E] Attune the standing stone';
    case 'stable': {
      if (g.strider.tamed) return g.player.mounted ? null : '[F] Mount the cinder strider';
      return `[E] Tame the cinder strider — ${25} embers`;
    }
    case 'glowcap': return '[E] Pick the glowcap';
    case 'berry': return '[E] Gather emberberries';
    case 'cache': return '[E] Dig through the cinder cache';
  }
  return null;
}

/** Perform the interaction under the cursor's reach when E is pressed. */
export function doInteraction(g, hit) {
  const p = g.player;
  switch (hit.kind) {
    case 'beacon': {
      if (hit.data.lit) return;
      const isNext = g.world.landmarks.beacons[g.quests.mainStage] === hit.data;
      const cost = BEACON_COSTS[g.quests.mainStage];
      if (!isNext) { g.hud.toast('The wilds are not ready for this flame — light the beacons in their order.'); g.audio.play('deny'); return; }
      if (p.embers < cost) { g.hud.toast(`You need ${cost} embers to rekindle this beacon.`); g.audio.play('deny'); return; }
      p.embers -= cost;
      g.quests.rekindleBeacon(g, hit.data);
      g.fog.revealRadius(hit.data.x, hit.data.y, 9);
      break;
    }
    case 'npc': talkTo(g, hit.data); break;
    case 'campfire': {
      import('./save.js').then((save) => save.restAtCampfire(g));
      break;
    }
    case 'obelisk': {
      if (hit.data.attuned) return;
      hit.data.attuned = true;
      g.fog.revealRadius(hit.data.x, hit.data.y, 13);
      g.audio.play('quest');
      g.hud.toast(`The ${hit.data.name} hums — the survey map opens around it.`);
      // exploring an obelisk can complete the cartographer's quest
      const q = g.quests.sideById('farstone');
      if (q && q.state === 'active' && hit.data.name.includes('A')) {
        q.state = 'complete';
        g.hud.toast('The Far Stone is attuned. Return to Sil.');
      }
      break;
    }
    case 'stable': {
      if (g.strider.tamed) return;
      if (p.embers < 25) { g.hud.toast('The stablemaster wants 25 embers to gentle the strider.'); g.audio.play('deny'); return; }
      p.embers -= 25;
      g.strider.tamed = true;
      p.whistle = true;
      g.audio.play('mount');
      g.hud.toast('Strider tamed! Press F near it to mount — it crosses every hazard.');
      break;
    }
    case 'glowcap': {
      hit.data.taken = true;
      p.glowcaps += 1;
      g.quests.onGlowcapsChanged(p.glowcaps);
      g.audio.play('pickup');
      g.hud.toast(`Glowcap gathered (${p.glowcaps}).`);
      break;
    }
    case 'berry': {
      hit.data.taken = true;
      p.hp = Math.min(p.maxHp, p.hp + 18);
      g.audio.play('pickup');
      g.hud.toast('Emberberries: warmth spreads through you. (+18 health)');
      break;
    }
    case 'cache': {
      hit.data.taken = true;
      for (let i = 0; i < hit.data.embers; i++) g.particles.spawnPickup(hit.data.x, hit.data.y, 'ember');
      g.audio.play('pickup');
      break;
    }
  }
}

/** NPC conversation: offers, progress chatter, turn-ins — shown as a dialogue box. */
function talkTo(g, npc) {
  const q = g.quests.sideById(npc.quest.id);
  if (npc.questState === 'offered') {
    npc.questState = 'active';
    g.quests.activate(npc.quest.id);
    g.hud.dialogue(npc.name, npc.lines);
    g.audio.play('quest');
  } else if (npc.questState === 'active') {
    g.hud.dialogue(npc.name, [npc.quest.desc, npc.quest.hint]);
  } else if (npc.questState === 'complete') {
    g.quests.turnIn(g, q);
    npc.questState = 'done';
    g.hud.dialogue(npc.name, npc.doneLines);
  } else {
    g.hud.dialogue(npc.name, [npc.doneLines[0] ?? 'May your fires burn long, walker.']);
  }
}

// ---- drawing ----

export function drawScenery(ctx, g) {
  const cam = g.camera;
  const t = g.time;
  const x0 = cam.offsetX - 200, y0 = cam.offsetY - 200;
  const x1 = x0 + VIEW_W + 400, y1 = y0 + VIEW_H + 400;
  const vis = (x, y) => x > x0 && x < x1 && y > y0 && y < y1;
  const lm = g.world.landmarks;

  // ground-level first: campfires, caches, glowcaps, berries, stable, huts
  for (const f of lm.campfires) if (vis(f.x, f.y)) drawCampfire(ctx, f, t);
  for (const c of g.world.caches) if (!c.taken && vis(c.x, c.y)) drawCache(ctx, c, t);
  for (const gc of lm.glowcaps) if (!gc.taken && vis(gc.x, gc.y)) drawGlowcap(ctx, gc, t);
  for (const b of lm.berries) if (!b.taken && vis(b.x, b.y)) drawBerry(ctx, b, t);
  if (vis(lm.stable.x, lm.stable.y)) drawStable(ctx, lm.stable, t);
  for (const v of lm.villages) if (vis(v.x, v.y)) drawVillage(ctx, v, t);
  for (const o of lm.obelisks) if (vis(o.x, o.y)) drawObelisk(ctx, o, t);
  // beacons last: they are the tallest silhouettes
  for (const b of lm.beacons) if (vis(b.x, b.y)) drawBeacon(ctx, b, t);
}

function drawBeacon(ctx, b, t) {
  const x = b.x, y = b.y;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // stone spire
  const grad = ctx.createLinearGradient(x - 18, y, x + 18, y);
  grad.addColorStop(0, '#4a4442');
  grad.addColorStop(0.5, '#5e5754');
  grad.addColorStop(1, '#39332f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 20, y + 8);
  ctx.lineTo(x - 12, y - 78);
  ctx.lineTo(x + 12, y - 78);
  ctx.lineTo(x + 20, y + 8);
  ctx.closePath();
  ctx.fill();
  // rune bands
  ctx.strokeStyle = b.lit ? '#ffcf7a' : '#6a5f56';
  ctx.lineWidth = 2.4;
  for (const ry of [-30, -48]) {
    ctx.beginPath();
    ctx.moveTo(x - 15 + ry * -0.05, y + ry);
    ctx.lineTo(x + 15 + ry * 0.05, y + ry);
    ctx.stroke();
  }
  // brazier bowl
  ctx.fillStyle = '#2e2824';
  ctx.beginPath();
  ctx.ellipse(x, y - 82, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (b.lit) {
    // flame column + ember sparks
    const flick = Math.sin(t * 9 + b.glowPhase) * 4;
    const fgrad = ctx.createRadialGradient(x, y - 96, 4, x, y - 96, 60 + flick);
    fgrad.addColorStop(0, '#fff0c8');
    fgrad.addColorStop(0.35, '#ffb35c');
    fgrad.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = fgrad;
    ctx.beginPath();
    ctx.arc(x, y - 96, 60 + flick, 0, Math.PI * 2);
    ctx.fill();
    // visible light column into the sky
    const cgrad = ctx.createLinearGradient(x, y - 200, x, y - 60);
    cgrad.addColorStop(0, 'rgba(255,190,110,0)');
    cgrad.addColorStop(1, 'rgba(255,190,110,0.3)');
    ctx.fillStyle = cgrad;
    ctx.fillRect(x - 9, y - 210, 18, 150);
  } else {
    // cold smoke wisp
    ctx.strokeStyle = 'rgba(150,140,130,0.3)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - 86);
    ctx.quadraticCurveTo(x + 6 + Math.sin(t * 1.5 + b.glowPhase) * 5, y - 108, x - 2, y - 128);
    ctx.stroke();
  }
}

function drawVillage(ctx, v, t) {
  const N = v.huts;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const hx = v.x + Math.cos(a) * 58;
    const hy = v.y + Math.sin(a) * 44;
    // hut: round wall with a conical thatch
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 12, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3c30';
    ctx.beginPath();
    ctx.arc(hx, hy + 2, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e4a36';
    ctx.beginPath();
    ctx.moveTo(hx - 19, hy + 2);
    ctx.lineTo(hx, hy - 20);
    ctx.lineTo(hx + 19, hy + 2);
    ctx.closePath();
    ctx.fill();
    // warm doorway
    ctx.fillStyle = '#ff8c42';
    ctx.fillRect(hx - 3, hy + 2, 6, 8);
  }
  // village banner pole at centre
  ctx.strokeStyle = '#3a2e24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(v.x, v.y + 6);
  ctx.lineTo(v.x, v.y - 34);
  ctx.stroke();
  ctx.fillStyle = v.bannerHue;
  const wave = Math.sin(t * 3) * 2;
  ctx.beginPath();
  ctx.moveTo(v.x, v.y - 34);
  ctx.quadraticCurveTo(v.x + 12, v.y - 32 + wave, v.x + 22, v.y - 28 + wave);
  ctx.lineTo(v.x + 20, v.y - 20 + wave);
  ctx.quadraticCurveTo(v.x + 10, v.y - 24 + wave, v.x, v.y - 24);
  ctx.closePath();
  ctx.fill();
}

function drawObelisk(ctx, o, t) {
  const x = o.x, y = o.y;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3c444c';
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 6);
  ctx.lineTo(x - 6, y - 58);
  ctx.lineTo(x + 6, y - 58);
  ctx.lineTo(x + 10, y + 6);
  ctx.closePath();
  ctx.fill();
  // runes
  const glow = o.attuned ? 0.9 : 0.35 + Math.sin(t * 2) * 0.15;
  ctx.strokeStyle = `rgba(127,216,232,${glow})`;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const ry = -18 - i * 12;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + ry);
    ctx.lineTo(x + 4, y + ry - 4);
    ctx.stroke();
  }
  if (o.attuned) {
    const grad = ctx.createRadialGradient(x, y - 30, 2, x, y - 30, 44);
    grad.addColorStop(0, 'rgba(127,216,232,0.35)');
    grad.addColorStop(1, 'rgba(127,216,232,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - 30, 44, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStable(ctx, s, t) {
  const x = s.x, y = s.y;
  // fence
  ctx.strokeStyle = '#4a3826';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 70, y - 46, 140, 100);
  for (const fx of [-70, 70]) {
    ctx.beginPath();
    ctx.moveTo(x + fx, y - 46);
    ctx.lineTo(x + fx, y + 54);
    ctx.stroke();
  }
  // shed roof
  ctx.fillStyle = '#5a4630';
  ctx.beginPath();
  ctx.moveTo(x - 34, y + 6);
  ctx.lineTo(x - 22, y - 30);
  ctx.lineTo(x + 22, y - 30);
  ctx.lineTo(x + 34, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6a5438';
  ctx.fillRect(x - 26, y - 34, 52, 6);
  // feeding trough with embers
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(x - 40, y + 30, 30, 10);
  ctx.fillStyle = '#ff8c42';
  ctx.fillRect(x - 36, y + 31, 22, 3);
}

function drawCampfire(ctx, f, t) {
  const x = f.x, y = f.y;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // ring of stones
  ctx.fillStyle = '#3c3632';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 13, y + Math.sin(a) * 7, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // logs
  ctx.strokeStyle = '#2e241c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 2); ctx.lineTo(x + 8, y - 2);
  ctx.moveTo(x - 6, y - 2); ctx.lineTo(x + 7, y + 3);
  ctx.stroke();
  // flame
  const flick = Math.sin(t * 11) * 2;
  const grad = ctx.createRadialGradient(x, y - 8, 1, x, y - 8, 18 + flick);
  grad.addColorStop(0, '#fff0c8');
  grad.addColorStop(0.4, '#ffb35c');
  grad.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y - 8, 18 + flick, 0, Math.PI * 2);
  ctx.fill();
  // smoke
  ctx.strokeStyle = 'rgba(160,150,140,0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 16);
  ctx.quadraticCurveTo(x + 4 + Math.sin(t * 2) * 4, y - 30, x - 2, y - 44);
  ctx.stroke();
}

function drawGlowcap(ctx, gc, t) {
  const bob = Math.sin(t * 2 + gc.bob) * 2;
  const x = gc.x, y = gc.y;
  const grad = ctx.createRadialGradient(x, y - 8 + bob, 1, x, y - 8 + bob, 16);
  grad.addColorStop(0, 'rgba(127,224,160,0.55)');
  grad.addColorStop(1, 'rgba(127,224,160,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y - 8 + bob, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe8d8';
  ctx.fillRect(x - 1.5, y - 6 + bob, 3, 7);
  ctx.fillStyle = '#7fe0a0';
  ctx.beginPath();
  ctx.ellipse(x, y - 8 + bob, 6, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBerry(ctx, b, t) {
  const bob = Math.sin(t * 2 + b.bob) * 1.5;
  ctx.fillStyle = '#3c5040';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#ff6a4a';
    ctx.beginPath();
    ctx.arc(b.x - 4 + i * 3, b.y - 5 + bob + (i % 2), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCache(ctx, c, t) {
  ctx.fillStyle = '#2c2825';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#ff8c42';
    ctx.globalAlpha = 0.6 + Math.sin(t * 4 + i * 2) * 0.3;
    ctx.fillRect(c.x - 7 + i * 6, c.y - 3, 3, 3);
  }
  ctx.globalAlpha = 1;
}

/** An off-screen pointing arrow at the screen edge for the current objective. */
export function drawObjectiveArrow(ctx, g) {
  const obj = g.quests.mainObjective();
  if (obj.done || obj.x === undefined) return;
  const cam = g.camera;
  const sx = obj.x - cam.offsetX, sy = obj.y - cam.offsetY;
  if (sx > 40 && sx < VIEW_W - 40 && sy > 40 && sy < VIEW_H - 40) return; // on screen
  const cx = VIEW_W / 2, cy = VIEW_H / 2;
  const a = Math.atan2(sy - cy, sx - cx);
  const rx = Math.min(VIEW_W / 2 - 46, Math.abs(Math.cos(a)) > 0.001 ? Math.abs((VIEW_W / 2 - 46) / Math.cos(a)) : 1e9);
  const ry = Math.min(VIEW_H / 2 - 46, Math.abs(Math.sin(a)) > 0.001 ? Math.abs((VIEW_H / 2 - 46) / Math.sin(a)) : 1e9);
  const r = Math.min(rx, ry);
  const ax = cx + Math.cos(a) * r, ay = cy + Math.sin(a) * r;
  const dMeters = Math.round(dist(g.player.x, g.player.y, obj.x, obj.y) / 10);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(a);
  ctx.fillStyle = `rgba(255,179,92,${0.75 + Math.sin(g.time * 5) * 0.25})`;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${dMeters}m`, ax, ay + 24);
  ctx.textAlign = 'left';
}
