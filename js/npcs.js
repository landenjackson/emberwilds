// Villagers: the NPCs of Cindermoot and Hearthfall, their dialogue and the side quests
// they hand out. Talking is one press of E; quest turn-ins happen at the same prompt.

export function createNpcs(landmarks) {
  const npcs = [];
  const roster = [
    {
      village: 0, name: 'Mira the Herbalist', hue: '#7fe0a0',
      quest: {
        id: 'glowcaps',
        name: 'Glowcap Gathering',
        desc: 'Gather 5 glowcaps from the Emberwood.',
        hint: 'Glowcaps grow under the ember trees, east of Cindermoot.',
        goal: 5,
        reward: 40,
        kind: 'collect',
        item: 'glowcaps',
      },
      lines: [
        'The ember trees keep a soft green light under their roots: glowcaps.',
        'Bring me five and I will pay in embers — the beacons eat them like bread.',
      ],
      doneLines: ['The beacons thank you, walker. So do I.'],
    },
    {
      village: 0, name: 'Warden Bren', hue: '#ff8c42',
      quest: {
        id: 'ashlings',
        name: 'Ashes to Ashes',
        desc: 'Cull 6 ashlings on the ashflats.',
        hint: 'Ashlings prowl the flats west of the village. Strike and step back.',
        goal: 6,
        reward: 50,
        kind: 'kill',
        species: 'ashling',
      },
      lines: [
        'Ashlings chew on the char and grow bolder every night.',
        'Cull six of them and the flats will breathe easier.',
      ],
      doneLines: ['The flats breathe easier tonight. Take these embers.'],
    },
    {
      village: 1, name: 'Sil the Cartographer', hue: '#8fd8ff',
      quest: {
        id: 'farstone',
        name: 'The Far Stone',
        desc: 'Attune the standing stone in the far north.',
        hint: 'One obelisk stands where the frost begins. Touch it and the map opens.',
        goal: 1,
        reward: 30,
        kind: 'explore',
      },
      lines: [
        'I map a land that keeps burning its own edges away.',
        'There is a standing stone far north, where the frost begins. Attune it — my maps will repay you.',
      ],
      doneLines: ['New ink for my charts, and embers for your pocket.'],
    },
  ];
  let i = 0;
  for (const v of landmarks.villages) {
    const members = roster.filter((r) => r.village === (v.id === 'village0' ? 0 : 1));
    members.forEach((r, j) => {
      npcs.push({
        id: 'npc' + i++,
        name: r.name,
        hue: r.hue,
        villageName: v.name,
        quest: r.quest,
        lines: r.lines,
        doneLines: r.doneLines,
        x: v.x + (j === 0 ? -70 : 70),
        y: v.y + (j === 0 ? 40 : 60),
        questState: 'offered', // offered -> active -> done
        bob: Math.random() * Math.PI * 2,
      });
    });
  }
  return npcs;
}

export function updateNpcs(g, dt) {
  for (const n of g.npcs) n.bob += dt * 2;
}

export function drawNpcs(ctx, g) {
  for (const n of g.npcs) {
    const bob = Math.sin(n.bob) * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y + 11, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // robe
    ctx.fillStyle = '#3a3028';
    ctx.beginPath();
    ctx.moveTo(n.x - 9, n.y + 9);
    ctx.quadraticCurveTo(n.x - 11, n.y - 8, n.x, n.y - 14 + bob * 0.5);
    ctx.quadraticCurveTo(n.x + 11, n.y - 8, n.x + 9, n.y + 9);
    ctx.closePath();
    ctx.fill();
    // sash in their hue
    ctx.strokeStyle = n.hue;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(n.x - 7, n.y + 2);
    ctx.lineTo(n.x + 7, n.y - 2);
    ctx.stroke();
    // head
    ctx.fillStyle = '#c8a882';
    ctx.beginPath();
    ctx.arc(n.x, n.y - 16 + bob * 0.5, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // quest marker: ! for offered, ? for active, ✓ done
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px Georgia, serif';
    const mark = n.questState === 'offered' ? '!' : n.questState === 'active' ? '?' : '';
    if (mark) {
      ctx.fillStyle = '#1a0e08';
      ctx.fillText(mark, n.x + 1, n.y - 27 + bob);
      ctx.fillStyle = n.hue;
      ctx.fillText(mark, n.x, n.y - 28 + bob);
    }
    ctx.textAlign = 'left';
  }
}
