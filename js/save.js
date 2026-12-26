// Save & load at campfires (localStorage). The world is seeded and fixed, so the save only
// needs the expedition's state: position, vitals, embers, quests, fog, beacons, strider.

import { SAVE_KEY, FOG_WALK_RADIUS, FOG_BEACON_RADIUS } from './config.js';

export function saveGame(g) {
  try {
    const data = {
      version: 1,
      x: g.player.x, y: g.player.y,
      hp: g.player.hp, embers: g.player.embers, glowcaps: g.player.glowcaps,
      whistle: g.player.whistle, staminaUpgrades: g.player.staminaUpgrades,
      dayT: g.dayT,
      mainStage: g.quests.mainStage,
      beaconsLit: g.world.landmarks.beacons.map((b) => b.lit),
      obelisks: g.world.landmarks.obelisks.map((o) => o.attuned),
      striderTamed: g.strider.tamed,
      glowcapsTaken: g.world.landmarks.glowcaps.map((c) => c.taken),
      sideStates: g.quests.side.map((q) => ({ id: q.id, state: q.state, progress: q.progress })),
      // fog packed as a compact run-length string of 0/1
      fog: packFog(g.fog.revealed),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
}

export function loadGame(g) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (d.version !== 1) return false;
    const p = g.player;
    p.x = d.x; p.y = d.y;
    p.hp = d.hp; p.embers = d.embers; p.glowcaps = d.glowcaps;
    p.whistle = d.whistle; p.staminaUpgrades = d.staminaUpgrades;
    g.dayT = d.dayT;
    g.quests.mainStage = d.mainStage;
    d.beaconsLit.forEach((lit, i) => { g.world.landmarks.beacons[i].lit = lit; });
    g.quests.mainDone = d.mainStage >= 4;
    d.obelisks.forEach((a, i) => { g.world.landmarks.obelisks[i].attuned = a; });
    g.strider.tamed = d.striderTamed;
    g.world.landmarks.glowcaps.forEach((c, i) => { if (d.glowcapsTaken[i]) c.taken = true; });
    for (const q of g.quests.side) {
      const s = d.sideStates.find((x) => x.id === q.id);
      if (s) { q.state = s.state; q.progress = s.progress; }
    }
    unpackFog(g.fog.revealed, d.fog);
    g.camera.snapTo(p.x, p.y);
    return true;
  } catch {
    return false;
  }
}

/** Rest at a campfire: heal fully, save, and reveal the map around the fire. */
export function restAtCampfire(g) {
  g.player.hp = g.player.maxHp;
  g.fog.revealRadius(g.player.x, g.player.y, FOG_BEACON_RADIUS);
  const ok = saveGame(g);
  g.audio.play('rest');
  g.hud.toast(ok ? 'Rested by the fire. Expedition saved.' : 'Rested. (Saving is unavailable in this browser.)');
}

// Fog is packed as base-36 tokens, one per run: token = run*2 + bit, so runs of any
// length round-trip without separators.
function packFog(revealed) {
  let out = '';
  let run = 0, bit = revealed[0] ? 1 : 0;
  for (let i = 0; i < revealed.length; i++) {
    const v = revealed[i] ? 1 : 0;
    if (v === bit) run++;
    else {
      out += (run * 2 + bit).toString(36) + '.';
      run = 1; bit = v;
    }
  }
  out += (run * 2 + bit).toString(36);
  return out;
}

function unpackFog(revealed, packed) {
  if (!packed) return;
  let idx = 0;
  for (const token of packed.split('.')) {
    if (!token) continue;
    const val = parseInt(token, 36);
    if (!Number.isFinite(val)) break;
    const run = Math.floor(val / 2);
    const v = val % 2;
    for (let k = 0; k < run && idx < revealed.length; k++) revealed[idx++] = v;
    if (idx >= revealed.length) break;
  }
}
