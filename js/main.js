// EMBERWILDS main module: boot the world, run the game loop, and route input between
// the play state and the overlays (map, quest log, satchel, help, pause, victory).

import { VIEW_W, VIEW_H, WORLD_PX, DAY_LENGTH, FOG_WALK_RADIUS, MOUNT } from './config.js';
import { generateWorld } from './world.js';
import { installBiomeLookup } from './chunks.js';
import { ChunkCache } from './chunks.js';
import { Camera } from './camera.js';
import { Input } from './input.js';
import { AudioSys } from './audio.js';
import { createPlayer, updatePlayer, tryDash, tryAttack, drawPlayer, staminaMax } from './player.js';
import { createStrider, updateStrider, drawStrider, mountStrider, dismountStrider } from './mount.js';
import { updateEnemies, drawEnemies } from './enemies.js';
import { createNpcs, updateNpcs, drawNpcs } from './npcs.js';
import { Combat } from './combat.js';
import { Particles } from './particles.js';
import { Lighting } from './lighting.js';
import { Quests } from './quests.js';
import { Fog, Minimap, drawSurveyMap } from './fogmap.js';
import { Hud } from './hud.js';
import { findInteraction, interactionPrompt, doInteraction, drawScenery } from './scenery.js';
import { drawTitle, drawPause, drawHelp, drawQuestLog, drawSatchel, drawVictory } from './screens.js';
import { saveGame, hasSave, loadGame, restAtCampfire } from './save.js';
import { isTouchDevice, installTouch } from './touch.js';
import { mulberry32, dist } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---- world boot (deterministic) ----
const world = generateWorld();
installBiomeLookup(world.biomeAt);

const g = {
  world,
  time: 0,
  dayT: 0.32,                 // start mid-morning
  state: 'title',             // title | play | paused | map | help | questlog | satchel | victory
  prevState: 'play',
  events: { playerDied: false, victory: false },
  audio: new AudioSys(),
  camera: new Camera(),
  input: new Input(canvas),
  player: createPlayer(world.spawn.x, world.spawn.y),
  strider: createStrider(world.landmarks.stable),
  npcs: createNpcs(world.landmarks),
  combat: new Combat(),
  particles: new Particles(),
  lighting: new Lighting(),
  quests: new Quests(world.landmarks),
  fog: new Fog(world),
  hud: new Hud(),
  chunks: new ChunkCache(),
  currentInteraction: null,
  titleEmbers: [],
};

// NPCs hand their side quests to the log as soon as they exist.
for (const n of g.npcs) g.quests.registerSide(n);
g.hud.onDamageNumber = (x, y, amount, crit) => g.combat.number(x, y, String(amount), crit);

// title-screen ember field
{
  const rng = mulberry32(77);
  for (let i = 0; i < 70; i++) {
    g.titleEmbers.push({
      x: rng() * VIEW_W,
      y: rng() * VIEW_H,
      vy: 14 + rng() * 30,
      drift: (rng() - 0.5) * 14,
      size: 1.4 + rng() * 2.4,
      life: 0.3 + rng() * 0.7,
      color: rng() < 0.7 ? '#ff9d45' : '#ffd9a0',
      seed: rng() * 100,
    });
  }
}

// ---- state helpers ----
function startGame(fromSave) {
  g.audio.start();
  if (fromSave && hasSave()) loadGame(g);
  else {
    g.fog.revealRadius(g.player.x, g.player.y, FOG_WALK_RADIUS + 3);
    g.hud.toast('The beacons went dark four seasons ago. Rekindle them — the first is the Emberwood Beacon, north-east.');
  }
  g.camera.snapTo(g.player.x, g.player.y);
  g.state = 'play';
}

function toggleOverlay(state) {
  if (g.state === 'play') g.state = state;
  else if (g.state === state || (g.state !== 'title' && state === 'play')) g.state = 'play';
}

// ---- update ----
function update(dt) {
  g.time += dt;
  g.dayT = (g.dayT + dt / DAY_LENGTH) % 1;

  const input = g.input;
  const inPlay = g.state === 'play';

  // Touch devices get a lighter render load (halved particles) and the touch UI.
  if (g.lite === undefined) {
    g.lite = isTouchDevice();
    if (g.lite) installTouch(input, canvas);
  }

  if (inPlay) {
    updatePlayer(g, dt);
    updateStrider(g, dt);
    updateEnemies(g, dt);
    updateNpcs(g, dt);
    g.combat.update(dt);
    g.fog.update(g);
    g.minimap.update(g, dt);
    g.particles.update(g, dt);
    g.hud.update(dt);
    g.camera.follow(g.player, g.player.vx, g.player.vy, dt);

    // current interaction prompt
    const hit = findInteraction(g);
    g.currentInteraction = hit ? { ...hit, prompt: interactionPrompt(g, hit) } : null;

    // actions
    if (input.pressedMouseOnce('left')) tryAttack(g);
    if (input.pressedMouseOnce('right') || input.pressed('Space')) tryDash(g);
    if (input.pressed('KeyE') && g.currentInteraction) doInteraction(g, g.currentInteraction);
    if (input.pressed('KeyF')) {
      if (g.player.mounted) dismountStrider(g);
      else if (!mountStrider(g)) g.hud.toast('Your strider must be beside you to mount it (tamed at Cindermoot\'s stable).');
    }
    if (g.events.victory) {
      g.events.victory = false;
      g.state = 'victory';
      saveGame(g);
    }
  } else {
    // overlays still tick the clock gently so the world breathes behind them
    g.hud.update(dt);
    g.particles.update(g, dt);
  }

  // global keys (work in play + overlays)
  if (input.pressed('KeyM')) toggleOverlay('map');
  if (input.pressed('KeyQ')) toggleOverlay('questlog');
  if (input.pressed('KeyI')) toggleOverlay('satchel');
  if (input.pressed('KeyH')) toggleOverlay('help');
  if (input.pressed('KeyN')) {
    const on = g.audio.toggleMusic();
    if (g.state === 'play') g.hud.toast(on ? 'Music on.' : 'Music off.');
  }
  if (input.pressed('Escape')) {
    if (g.state === 'play') g.state = 'paused';
    else if (g.state === 'victory') g.state = 'play';
    else g.state = 'play';
  }
  g.audio.updateMusic();
}

// ---- render ----
function drawWorld() {
  const cam = g.camera;
  const ox = cam.offsetX, oy = cam.offsetY;
  ctx.save();
  ctx.translate(-ox, -oy);

  // terrain chunks covering the view
  const c0x = Math.floor(ox / 512), c0y = Math.floor(oy / 512);
  for (let cy = c0y; cy <= c0y + Math.ceil(VIEW_H / 512); cy++) {
    for (let cx = c0x; cx <= c0x + Math.ceil(VIEW_W / 512); cx++) {
      if (cx < 0 || cy < 0 || cx * 512 >= WORLD_PX || cy * 512 >= WORLD_PX) continue;
      ctx.drawImage(g.chunks.get(cx, cy), cx * 512, cy * 512);
    }
  }

  // world entities and landmarks, in depth order
  drawScenery(ctx, g);
  drawNpcs(ctx, g);
  drawStrider(ctx, g.strider, g.time);
  drawEnemies(ctx, g);
  drawPlayer(ctx, g.player, g.time);
  g.particles.draw(ctx);
  g.combat.draw(ctx);
  ctx.restore();

  // lighting and atmosphere
  g.lighting.draw(g, ctx);
}

function render() {
  if (g.state === 'title') {
    drawTitle(ctx, g);
    return;
  }

  drawWorld();

  // screen-space UI
  g.hud.draw(ctx, g);
  g.minimap.draw(ctx, VIEW_W - 186, 20);

  if (g.state === 'map') drawSurveyMap(g, ctx);
  if (g.state === 'paused') drawPause(ctx, g);
  if (g.state === 'help') drawHelp(ctx, g);
  if (g.state === 'questlog') drawQuestLog(ctx, g);
  if (g.state === 'satchel') drawSatchel(ctx, g);
  if (g.state === 'victory') drawVictory(ctx, g);
}

// ---- main loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  g.input.endFrame();
  requestAnimationFrame(frame);
}

// ---- boot input: click to start ----
canvas.addEventListener('mousedown', () => {
  if (g.state === 'title') {
    startGame(true); // continue a saved expedition when one exists
  }
});

g.minimap = new Minimap(g.fog);
window.g = g; // debug handle for headless testing

// ---- reproducible screenshot scenes (?scene=emberwood|map|strider) ----
// Dev convenience for taking the entry's screenshots: the game itself positions the
// camera, reveals fog and (for the strider scene) tames and mounts the mount, then lets
// the normal renderer draw everything. All gameplay systems stay live.
function applyScene(name) {
  const p = g.player;
  g.dayT = 0.36;
  if (name === 'emberwood') {
    // set the scene where the emberwood's own ferals hunt: move the player to them
    const pack = world.enemies.filter((e) => e.hp !== 0 && world.biomeTileAtPx(e.x, e.y) === 1).slice(0, 12);
    const anchor = pack[0];
    if (anchor) {
      p.x = anchor.x; p.y = anchor.y;
      pack.slice(1, 4).forEach((e, i) => {
        const a = (i / 3) * Math.PI * 2 + 0.6;
        e.x = p.x + Math.cos(a) * (170 + i * 45);
        e.y = p.y + Math.sin(a) * (170 + i * 45);
      });
      p.embers = 9; p.glowcaps = 2;
      g.fog.revealRadius(p.x, p.y, 16);
      g.camera.snapTo(p.x, p.y);
    }
  } else if (name === 'map') {
    // a well-travelled survey: reveal around spawn, villages and two beacons
    g.fog.revealRadius(world.spawn.x, world.spawn.y, 18);
    for (const v of world.landmarks.villages) g.fog.revealRadius(v.x, v.y, 15);
    for (const o of world.landmarks.obelisks) { o.attuned = true; g.fog.revealRadius(o.x, o.y, 15); }
    const b0 = world.landmarks.beacons[0];
    b0.lit = true;
    g.quests.mainStage = 1;
    g.fog.revealRadius(b0.x, b0.y, 16);
    g.fog.revealRadius(world.landmarks.beacons[1].x, world.landmarks.beacons[1].y, 12);
    p.x = world.spawn.x; p.y = world.spawn.y;
    g.camera.snapTo(p.x, p.y);
    g.state = 'map';
  } else if (name === 'strider') {
    const beacon = world.landmarks.beacons[0];
    beacon.lit = true;
    g.quests.mainStage = 1;
    g.strider.tamed = true;
    p.whistle = true;
    p.mounted = true;
    g.strider.mounted = true;
    p.x = beacon.x + 150; p.y = beacon.y + 120;
    g.strider.x = p.x; g.strider.y = p.y;
    p.embers = 24;
    g.fog.revealRadius(p.x, p.y, 20);
    g.camera.snapTo(p.x, p.y);
  }
}

const scene = new URLSearchParams(location.search).get('scene');
if (scene) {
  applyScene(scene);
  g.state = scene === 'map' ? 'map' : 'play';
  g.hud.visible = true;
}

requestAnimationFrame(frame);
