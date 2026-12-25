// Screens: the title screen with its ember field, the pause overlay, the controls/help
// overlay (H) and the victory screen. Everything is drawn on the game canvas.

import { VIEW_W, VIEW_H, GAME_TITLE, GAME_TAGLINE, BEACON_COSTS } from './config.js';
import { hasSave } from './save.js';

const CONTROLS = [
  ['W A S D / arrows', 'walk the wilds'],
  ['mouse', 'aim your ember swipe'],
  ['left click', 'ember swipe (melee)'],
  ['right click / space', 'dash (costs stamina)'],
  ['E', 'talk · rekindle · gather · attune'],
  ['F', 'mount / dismount the cinder strider'],
  ['M', 'survey map'],
  ['Q', 'quest log'],
  ['I', 'satchel'],
  ['H', 'controls & help'],
  ['N', 'music on/off'],
  ['Esc', 'pause'],
];

/** The title screen: wordmark over drifting embers, click to start, controls listed. */
export function drawTitle(ctx, g) {
  // ember field background
  const t = g.time;
  ctx.fillStyle = '#14100c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // distant ridge silhouette
  ctx.fillStyle = '#1e1712';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H * 0.72);
  for (let x = 0; x <= VIEW_W; x += 40) {
    ctx.lineTo(x, VIEW_H * 0.72 - Math.sin(x * 0.01 + 2) * 46 - Math.sin(x * 0.023) * 22);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();
  // nearer ridge
  ctx.fillStyle = '#241a13';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H * 0.84);
  for (let x = 0; x <= VIEW_W; x += 34) {
    ctx.lineTo(x, VIEW_H * 0.84 - Math.sin(x * 0.014 + 5) * 34);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();

  // rising embers
  for (const e of g.titleEmbers) {
    ctx.globalAlpha = e.life;
    ctx.fillStyle = e.color;
    ctx.fillRect(e.x, e.y, e.size, e.size);
  }
  ctx.globalAlpha = 1;

  // wordmark
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px Georgia, serif';
  const grad = ctx.createLinearGradient(0, VIEW_H * 0.3, 0, VIEW_H * 0.45);
  grad.addColorStop(0, '#ffe8c8');
  grad.addColorStop(0.55, '#ffb35c');
  grad.addColorStop(1, '#c9541f');
  ctx.fillStyle = grad;
  ctx.fillText(GAME_TITLE, VIEW_W / 2 + 2, VIEW_H * 0.42 + 2);
  ctx.fillStyle = '#1a0e08';
  ctx.fillText(GAME_TITLE, VIEW_W / 2 - 2, VIEW_H * 0.42 - 2);
  ctx.fillStyle = grad;
  ctx.fillText(GAME_TITLE, VIEW_W / 2, VIEW_H * 0.42);

  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#d8c8a8';
  ctx.fillText(GAME_TAGLINE, VIEW_W / 2, VIEW_H * 0.42 + 42);

  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = `rgba(255,232,200,${0.55 + Math.sin(t * 3) * 0.35})`;
  ctx.fillText(hasSave() ? 'click to continue your expedition' : 'click to begin the expedition', VIEW_W / 2, VIEW_H * 0.58);

  // controls, two columns
  ctx.font = '13.5px Georgia, serif';
  const colY = VIEW_H * 0.655;
  for (let i = 0; i < CONTROLS.length; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    const x = VIEW_W / 2 - 250 + col * 300;
    const y = colY + row * 21;
    ctx.fillStyle = '#ffb35c';
    ctx.textAlign = 'right';
    ctx.fillText(CONTROLS[i][0], x + 100, y);
    ctx.fillStyle = 'rgba(230,210,180,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(CONTROLS[i][1], x + 112, y);
  }

  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = 'rgba(200,180,150,0.55)';
  ctx.textAlign = 'center';
  ctx.fillText('rekindle the four beacons · tame a strider · cross every wild', VIEW_W / 2, VIEW_H - 24);
  ctx.textAlign = 'left';
}

/** Pause overlay (Esc). */
export function drawPause(ctx, g) {
  ctx.fillStyle = 'rgba(10,7,5,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#d8c8a8';
  ctx.fillText('Esc — resume   ·   H — controls   ·   M — survey map', VIEW_W / 2, VIEW_H / 2 + 18);
  ctx.textAlign = 'left';
}

/** Help / controls overlay (H). */
export function drawHelp(ctx, g) {
  ctx.fillStyle = 'rgba(10,7,5,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const px = VIEW_W / 2 - 330, py = 70, pw = 660, ph = 560;
  ctx.fillStyle = 'rgba(24,17,12,0.97)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#7a5a3a';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);

  ctx.textAlign = 'center';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillStyle = '#ffb35c';
  ctx.fillText('WALKER\'S FIELD GUIDE', VIEW_W / 2, py + 44);

  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#f0e0c8';
  let y = py + 84;
  ctx.textAlign = 'center';
  ctx.fillText('The four beacons of the Emberwilds went dark. Rekindle them all.', VIEW_W / 2, y); y += 22;
  ctx.fillText('Embers from fallen ferals pay each beacon\'s flame — hunt, or dig cinder caches.', VIEW_W / 2, y); y += 22;
  ctx.fillText('Villagers trade work for embers. Standing stones widen your survey map.', VIEW_W / 2, y); y += 22;
  ctx.fillText('The mire drowns and the dunes scorch a walker; a strider cares nothing for either.', VIEW_W / 2, y); y += 30;

  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('CONTROLS', px + 40, y); y += 24;
  ctx.font = '14px Georgia, serif';
  for (const [key, desc] of CONTROLS) {
    ctx.fillStyle = '#ffb35c';
    ctx.fillText(key, px + 40, y);
    ctx.fillStyle = '#d8c8a8';
    ctx.fillText(desc, px + 230, y);
    y += 22;
  }
  y += 8;
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#a8907a';
  ctx.fillText('Beacon flames cost 14 · 18 · 22 · 26 embers, in the order the wilds accept them.', px + 40, y);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d8c8a8';
  ctx.fillText('H or Esc — close', VIEW_W / 2, py + ph - 20);
  ctx.textAlign = 'left';
}

/** Quest log overlay (Q). */
export function drawQuestLog(ctx, g) {
  ctx.fillStyle = 'rgba(10,7,5,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const px = VIEW_W / 2 - 310, py = 90, pw = 620;
  const rows = 1 + g.quests.side.length + 1;
  const ph = 130 + rows * 46;
  ctx.fillStyle = 'rgba(24,17,12,0.97)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#7a5a3a';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = '#ffb35c';
  ctx.fillText('EXPEDITION LOG', VIEW_W / 2, py + 42);

  let y = py + 80;
  ctx.textAlign = 'left';

  // main chain
  const obj = g.quests.mainObjective();
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('MAIN: The Four Beacons', px + 36, y);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#f0e0c8';
  y += 24;
  ctx.fillText(obj.text + (obj.done ? '' : `  (${g.quests.mainStage}/4 lit)`), px + 36, y);
  y += 18;
  ctx.fillStyle = '#a8907a';
  ctx.fillText('Each beacon eats embers for fuel: 14, then 18, then 22, then 26. The strider shortens every road.', px + 36, y);
  y += 34;

  for (const q of g.quests.side) {
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = q.state === 'offered' ? '#8a7a68' : q.state === 'turned-in' ? '#7a8a6a' : '#ffb35c';
    ctx.fillText(q.name, px + 36, y);
    ctx.font = '13.5px Georgia, serif';
    ctx.fillStyle = q.state === 'offered' ? '#9a8a78' : '#d8c8a8';
    let line = q.desc;
    if (q.state === 'active') line += `  (${q.progress}/${q.goal})`;
    if (q.state === 'complete') line += '  — return to ' + q.npc.name + '!';
    if (q.state === 'turned-in') line = 'Complete.';
    if (q.state === 'offered') line += '  — seek ' + q.npc.name + ' at ' + q.npc.villageName + '.';
    ctx.fillText(line, px + 36, y + 19);
    y += 46;
  }

  ctx.textAlign = 'center';
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#d8c8a8';
  ctx.fillText('Q or Esc — close the log', VIEW_W / 2, py + ph - 18);
  ctx.textAlign = 'left';
}

/** Satchel overlay (I). */
export function drawSatchel(ctx, g) {
  ctx.fillStyle = 'rgba(10,7,5,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const px = VIEW_W / 2 - 260, py = 140, pw = 520, ph = 340;
  ctx.fillStyle = 'rgba(24,17,12,0.97)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#7a5a3a';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = '#ffb35c';
  ctx.fillText('SATCHEL', VIEW_W / 2, py + 42);

  const p = g.player;
  const rows = [
    ['◆', '#ff9d45', 'Embers', `${p.embers}`, 'the fuel of beacons; dropped by ferals and caches'],
    ['❁', '#7fe0a0', 'Glowcaps', `${p.glowcaps}`, 'Mira\'s remedy mushrooms, gathered under the ember trees'],
    ['♪', '#ffd9a0', 'Strider whistle', p.whistle ? 'earned' : '—', p.whistle ? 'press F near your strider to mount' : 'tame a strider at the stable for this'],
  ];
  let y = py + 92;
  ctx.textAlign = 'left';
  for (const [icon, color, name, count, note] of rows) {
    ctx.fillStyle = color;
    ctx.font = '22px Georgia, serif';
    ctx.fillText(icon, px + 40, y);
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = '#f0e0c8';
    ctx.fillText(`${name} × ${count}`, px + 78, y);
    ctx.font = '12.5px Georgia, serif';
    ctx.fillStyle = '#a8907a';
    ctx.fillText(note, px + 78, y + 19);
    y += 56;
  }
  ctx.textAlign = 'center';
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#d8c8a8';
  ctx.fillText('I or Esc — close the satchel', VIEW_W / 2, py + ph - 22);
  ctx.textAlign = 'left';
}

/** Victory screen after the fourth beacon. */
export function drawVictory(ctx, g) {
  ctx.fillStyle = 'rgba(8,6,4,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px Georgia, serif';
  const grad = ctx.createLinearGradient(0, VIEW_H * 0.35, 0, VIEW_H * 0.5);
  grad.addColorStop(0, '#ffe8c8');
  grad.addColorStop(1, '#ff8c42');
  ctx.fillStyle = grad;
  ctx.fillText('THE WILDS REKINDLE', VIEW_W / 2, VIEW_H * 0.42);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#f0e0c8';
  ctx.fillText('Four flames climb the dark. The Emberwilds breathe again — and they remember you.', VIEW_W / 2, VIEW_H * 0.42 + 46);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#d8c8a8';
  ctx.fillText(`embers carried: ${g.player.embers}   ·   strider: ${g.strider.tamed ? 'yours' : 'wild'}`, VIEW_W / 2, VIEW_H * 0.42 + 78);
  ctx.fillText('Esc — keep wandering the frontier', VIEW_W / 2, VIEW_H * 0.42 + 108);
  ctx.textAlign = 'left';
}
