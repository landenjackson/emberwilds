// EMBERWILDS world constants: sizes, seeds, palettes, gameplay tuning.
// One file holds every tunable so the feel of the game can be balanced in one place.

export const VIEW_W = 1280;          // internal render resolution (screenshots are taken at this size)
export const VIEW_H = 720;

export const TILE = 64;                 // px per terrain tile
export const WORLD_TILES = 96;          // world is a 96x96 tile grid
export const WORLD_PX = TILE * WORLD_TILES; // 6144 px square world
export const WORLD_SEED = 20261224;     // fixed seed: the same world every run, screenshots reproducible

export const CHUNK_TILES = 8;
export const CHUNK_PX = TILE * CHUNK_TILES;

// Biome ids (also the index into BIOME_DEFS below).
export const B_ASHFLATS = 0;
export const B_EMBERWOOD = 1;
export const B_DUNES = 2;
export const B_FROST = 3;
export const B_MIRE = 4;
export const BIOME_NAMES = ['Ashflats', 'Emberwood', 'Glass Dunes', 'Frostreach', 'Sunken Mire'];

// Palette per biome: ground base/shade, decoration colors, map color.
export const BIOME_DEFS = [
  {
    name: 'Ashflats',
    ground: '#5a4e42', groundAlt: '#50453a', crack: '#3c332a',
    map: '#55493d',
    deco: { rock: '#2e2b2c', ember: '#ff8c42', tuft: '#6b4a2f' },
  },
  {
    name: 'Emberwood',
    ground: '#3f3626', groundAlt: '#463c2a', crack: '#332b1e',
    map: '#6b4a26',
    deco: { trunk: '#241a12', leafDark: '#7a3b1f', leafMid: '#a35423', leafLit: '#c96f2e', emberDot: '#ff9d45', glowcap: '#7fe0a0' },
  },
  {
    name: 'Glass Dunes',
    ground: '#b98d54', groundAlt: '#c39a5f', crack: '#a37c48',
    map: '#c8a25e',
    deco: { shard: '#8fe0e0', shardDeep: '#5fb8c0', vent: '#ff7b3a', bone: '#e0d2b0' },
  },
  {
    name: 'Frostreach',
    ground: '#8d99a6', groundAlt: '#98a4b0', crack: '#7d8894',
    map: '#9fb0bd',
    deco: { crystal: '#cfe8f2', crystalDeep: '#9cc4d8', snow: '#c6d2da', deadTrunk: '#3a3f46' },
  },
  {
    name: 'Sunken Mire',
    ground: '#31392e', groundAlt: '#2b332a', crack: '#242b23',
    map: '#3c4a38',
    deco: { pool: '#1c2a26', poolRim: '#2e4a42', reed: '#4a5c3a', bubble: '#5f7a6a', wispFlower: '#9fd8c8' },
  },
];

// Player tuning — movement has weight: strong acceleration, strong friction.
export const PLAYER = {
  radius: 13,
  maxHp: 100,
  maxStamina: 100,
  walkSpeed: 235,
  mountSpeed: 585,          // mounted: 2.5x on foot
  accel: 1650,
  friction: 6.2,            // exponential damping per second
  dashImpulse: 620,
  dashStamina: 28,
  staminaRegen: 26,
  staminaRegenDelay: 0.55,
  attackDamage: 15,
  attackVariance: 5,
  attackCooldown: 0.42,
  attackRange: 62,
  attackArc: Math.PI * 0.62,
  attackKnockback: 240,
};

export const MOUNT = {
  tameCost: 25,             // embers paid at the stable to tame the cinder strider
  followSpeed: 420,
  gallopStamina: 0,         // the strider never tires; hazards are its job
};

// Enemy archetypes. Every biome has a native species; cinder wisps wander everywhere,
// so two kinds of threat can be met in any biome.
export const ENEMY_SPECIES = {
  ashling:        { name: 'Ashling',         hp: 26, speed: 118, damage: 8,  aggro: 300, radius: 14, embers: [2, 4], body: '#5a4a3a', glow: '#ff8c42' },
  emberwisp:      { name: 'Emberwisp',       hp: 18, speed: 178, damage: 10, aggro: 330, radius: 11, embers: [2, 5], body: '#c9541f', glow: '#ffb35c' },
  glasssentinel:  { name: 'Glass Sentinel',  hp: 62, speed: 66,  damage: 16, aggro: 260, radius: 19, embers: [5, 9], body: '#6fb8c0', glow: '#bff2f2' },
  frostshade:     { name: 'Frost Shade',     hp: 34, speed: 142, damage: 12, aggro: 340, radius: 14, embers: [3, 6], body: '#7d94ab', glow: '#d8ecf6' },
  mirelurker:     { name: 'Mire Lurker',     hp: 48, speed: 84,  damage: 14, aggro: 220, radius: 17, embers: [4, 7], body: '#3c5040', glow: '#8fd8b0' },
  cinderwisp:     { name: 'Cinder Wisp',     hp: 12, speed: 196, damage: 6,  aggro: 280, radius: 9,  embers: [1, 3], body: '#8a5a2f', glow: '#ffcf7a' },
};

// Which species are native to which biome; cinder wisps roam everywhere.
export const BIOME_ENEMIES = [
  ['ashling', 'cinderwisp'],
  ['emberwisp', 'cinderwisp'],
  ['glasssentinel', 'cinderwisp'],
  ['frostshade', 'cinderwisp'],
  ['mirelurker', 'cinderwisp'],
];

export const WORLD_ENEMY_COUNT = 230;

// Day/night: one full cycle in seconds; dayT in [0,1), 0 = midnight.
export const DAY_LENGTH = 200;

// Beacon economy: embers needed to rekindle each of the four beacons.
export const BEACON_COSTS = [14, 18, 22, 26];

// Fog of war: tiles revealed by walking (radius), by an obelisk, by a lit beacon.
export const FOG_WALK_RADIUS = 5;
export const FOG_OBELISK_RADIUS = 13;
export const FOG_BEACON_RADIUS = 9;

export const SAVE_KEY = 'emberwilds.save.v1';

// The fixed expedition facts the title screen quotes.
export const GAME_TITLE = 'EMBERWILDS';
export const GAME_TAGLINE = 'a charred frontier, waiting to be rekindled';
