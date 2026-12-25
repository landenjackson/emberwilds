// Quests: the main beacon chain — rekindle all four ruins — plus the villagers' side quests,
// with waypoint tracking, progress and turn-ins. The tracker is what the HUD quotes.

import { BEACON_COSTS } from './config.js';
import { dist } from './rng.js';

export class Quests {
  constructor(landmarks) {
    this.landmarks = landmarks;
    this.mainStage = 0; // how many beacons are lit; target is beacons[this.mainStage]
    this.mainDone = false;
    this.side = [];     // filled in when NPCs are created (activateSideQuest)
    this.toast = null;
  }

  /** The quest line the tracker shows: where to go and what is left to do there. */
  mainObjective() {
    if (this.mainDone) {
      return { text: 'The four beacons burn. The Emberwilds breathe again.', done: true };
    }
    const beacon = this.landmarks.beacons[this.mainStage];
    const cost = BEACON_COSTS[this.mainStage];
    return {
      text: `Rekindle the ${beacon.name} (${cost} embers)`,
      x: beacon.x, y: beacon.y,
      done: false,
    };
  }

  /** Register an NPC's side quest so it shows in the log once offered/active. */
  registerSide(npc) {
    this.side.push({
      id: npc.quest.id,
      name: npc.quest.name,
      desc: npc.quest.desc,
      hint: npc.quest.hint,
      goal: npc.quest.goal,
      reward: npc.quest.reward,
      kind: npc.quest.kind,
      npc,
      state: 'offered', // offered -> active -> complete -> turned-in
      progress: 0,
    });
  }

  sideById(id) { return this.side.find((q) => q.id === id); }

  activate(id) {
    const q = this.sideById(id);
    if (q && q.state === 'offered') q.state = 'active';
  }

  onEnemyKilled(species) {
    for (const q of this.side) {
      if (q.state === 'active' && q.kind === 'kill' && q.npc.quest.species === species) {
        q.progress = Math.min(q.goal, q.progress + 1);
        if (q.progress >= q.goal) q.state = 'complete';
      }
    }
  }

  onGlowcapsChanged(count) {
    for (const q of this.side) {
      if (q.state === 'active' && q.kind === 'collect') {
        q.progress = Math.min(q.goal, count);
        if (q.progress >= q.goal) q.state = 'complete';
      }
    }
  }

  /** Rekindling a beacon advances the main chain (and reveals the map around it). */
  rekindleBeacon(g, beacon) {
    beacon.lit = true;
    this.mainStage++;
    if (this.mainStage >= this.landmarks.beacons.length) {
      this.mainDone = true;
      g.events.victory = true;
    }
    g.audio.play('rekindle');
    g.hud.toast(`The ${beacon.name} blazes back to life! (${this.mainStage}/4)`);
    g.camera.addShake(4);
  }

  /** Turn in a completed side quest at its NPC; pays embers. */
  turnIn(g, q) {
    q.state = 'turned-in';
    g.player.embers += q.reward;
    g.audio.play('reward');
    g.hud.toast(`${q.name} complete: +${q.reward} embers`);
  }
}
