// World generation: nine connected regions of one seeded mountain pass.
// Region themes gate on gear found earlier: rope, crampons, lantern, salt.
import { makeRng } from './rng.js';

export const W = 36, H = 19;
export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Ledge', 'The Chasm', 'Scree Fields', 'Glass Ice',
  'Wind Shrine Steps', 'Black Cave', 'Avalanche Bowl', 'Summit of the Call',
];
export const GEAR = {
  rope:     { glyph: 'r', name: 'Climbing Rope',  use: 'cross chasms ( = ) safely' },
  crampons: { glyph: 'c', name: 'Iron Crampons',  use: 'walk glass ice ( * ) without sliding' },
  lantern:  { glyph: 'L', name: 'Storm Lantern',  use: 'see in the Black Cave; wraiths fear it' },
  salt:     { glyph: 's', name: 'Ward Salt',      use: 'break curses; stings beasts' },
  shield:   { glyph: 'O', name: 'Pine Shield',    use: 'Brace blocks far more damage' },
  axe:      { glyph: '/', name: 'Ice Axe',        use: 'Strike hits harder; cuts scree' },
};
// gear placed in an early region, needed in a later one
const GEAR_PLACE = { rope: 1, axe: 2, crampons: 3, shield: 4, lantern: 5, salt: 6 };
const QUESTS = [
  { kind: 'relic', title: 'RECOVER THE RELIC',
    goal: 'Take the Sun Relic (Ω) from the Summit shrine, then walk back west to the Trailhead.',
    clue: 'True clue: the relic waits in region 9, past ice, cave and avalanche. Gear found early opens each gate.' },
  { kind: 'curse', title: 'BREAK THE CURSE',
    goal: 'Carry Ward Salt to the cursed shrine (Ω) in region 9 and break the curse, then return west.',
    clue: 'True clue: only Ward Salt breaks it — it lies in region 6, the Wind Shrine Steps.' },
  { kind: 'beast', title: 'DRIVE OUT THE BEAST',
    goal: 'Drive the Summit Beast (B) from region 9 — wound it until it flees — then return west.',
    clue: 'True clue: the Beast fears salt and lamplight. Bring both; brace its charge, strike when it reels.' },
];
const FOES = [
  { glyph: 'w', name: 'Pass Wolf', hp: 6, dmg: 2, note: 'fast: it bites, then circles' },
  { glyph: 'b', name: 'Toll Bandit', hp: 8, dmg: 3, note: 'greedy: brace and he overcommits' },
  { glyph: 'g', name: 'Rock Goat', hp: 5, dmg: 2, note: 'charges downhill: high ground blunts it' },
  { glyph: 'W', name: 'Cave Wraith', hp: 7, dmg: 3, note: 'only solid in darkness: lantern light weakens it' },
  { glyph: 'k', name: 'Kite Hawk', hp: 4, dmg: 2, note: 'dives from above: a thrown stone grounds it' },
];

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const quest = QUESTS[Math.abs([...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0)) % 3];
  const regions = [];
  for (let i = 0; i < 9; i++) regions.push(buildRegion(rng, i, quest));
  return { seed: String(seed), quest, regions };
}

function buildRegion(rng, i, quest) {
  const grid = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      let t = '.';
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) t = '#';
      else if (rng.chance(0.07)) t = '#';
      else if (i === 0 && rng.chance(0.16)) t = 'T';
      else if (i === 3 && rng.chance(0.22)) t = ':';
      else if (i === 4 && rng.chance(0.34)) t = '*';
      else if (i === 6 && rng.chance(0.12)) t = '#';
      else if (i === 7 && rng.chance(0.18)) t = '^';
      else if (rng.chance(0.05)) t = ',';
      row.push(t);
    }
    grid.push(row);
  }
  // a guaranteed winding path west door -> east door so regions always connect
  let y = Math.floor(H / 2);
  const path = [];
  for (let x = 1; x < W - 1; x++) {
    grid[y][x] = '.';
    path.push([x, y]);
    if (rng.chance(0.35)) y = Math.max(2, Math.min(H - 3, y + rng.pick([-1, 1])));
    grid[y][x] = '.';
  }
  grid[Math.floor(H / 2)][0] = '<';
  grid[y][W - 1] = i === 8 ? '#' : '>';
  const eastY = y;
  // themed hazards with a gear answer
  if (i === 2) { // chasm column, rope bridges it (or brave the narrow ledge)
    for (let yy = 1; yy < H - 1; yy++) grid[yy][18] = '=';
    grid[rng.int(2, H - 3)][18] = '.'; // one risky ledge crossing without rope
  }
  if (i === 4) for (let yy = 1; yy < H - 1; yy++) for (let xx = 14; xx < 24; xx++)
    if (grid[yy][xx] === '.') grid[yy][xx] = '*';
  if (i === 1) for (let n = 0; n < 26; n++) grid[rng.int(1, H - 2)][rng.int(1, W - 2)] =
    grid[rng.int(1, H - 2)][rng.int(1, W - 2)] === '#' ? '#' : '^';
  const items = [];
  for (const [key, region] of Object.entries(GEAR_PLACE))
    if (region === i) items.push({ key, ...spot(rng, grid, path) });
  items.push({ key: 'food', ...spot(rng, grid, path) });
  items.push({ key: 'stone', ...spot(rng, grid, path) });
  const foes = [];
  const foeCount = i === 0 ? 1 : 2 + (i > 5 ? 1 : 0);
  for (let n = 0; n < foeCount; n++) {
    const base = i === 6 ? FOES[3] : rng.pick(FOES.slice(0, 3).concat(FOES[4]));
    const p = spot(rng, grid, path);
    foes.push({ ...base, ...p, maxHp: base.hp, state: 'prowl', home: i });
  }
  let shrine = null, beast = null;
  if (i === 8) {
    shrine = { x: W - 4, y: Math.floor(H / 2) };
    grid[shrine.y][shrine.x] = 'Ω';
    grid[shrine.y][shrine.x - 1] = '.';
    if (quest.kind === 'beast') {
      beast = { glyph: 'B', name: 'Summit Beast', hp: 18, maxHp: 18, dmg: 4,
        x: W - 7, y: Math.floor(H / 2), state: 'prowl', home: 8,
        note: 'charges in a line: brace, sidestep, strike as it reels' };
      foes.push(beast);
    }
  }
  return { index: i, name: REGION_NAMES[i], grid, items, foes, shrine, eastY,
    dark: i === 6, changed: false };
}

function spot(rng, grid, path) {
  for (let tries = 0; tries < 80; tries++) {
    const x = rng.int(2, W - 3), y = rng.int(1, H - 2);
    if (grid[y][x] === '.' && !path.some(([px, py]) => px === x && py === y)) return { x, y };
  }
  return { x: 3, y: 3 };
}

// The pass changes behind you once the quest turns: avalanche, flood, night.
export function changePass(world) {
  const notes = [];
  world.regions.forEach((r, i) => {
    r.changed = true;
    if (i === 7) { // avalanche seals the old path, a new gap opens north
      for (let y = 8; y < 13; y++) r.grid[y][20] = '▲';
      for (let x = 16; x < 25; x++) r.grid[3][x] = '.';
      notes.push('Avalanche Bowl: snow sealed the old path — a new gap opened north.');
    }
    if (i === 3) { // meltwater floods the scree
      for (let y = 1; y < H - 1; y++) for (let x = 10; x < 16; x++)
        if (r.grid[y][x] === ':' || r.grid[y][x] === '.') r.grid[y][x] = '~';
      notes.push('Scree Fields: meltwater flooded the flats (~ slows and chills).');
    }
    if (i === 0) notes.push('Trailhead Pines: night fell; wolves hunt the home trail.');
    if (i === 0 || i === 3 || i === 7) {
      const f = { ...FOES[0], x: 20, y: 5, maxHp: FOES[0].hp, state: 'prowl', home: i };
      if (r.grid[f.y][f.x] !== '#') r.foes.push(f);
    }
  });
  return notes;
}
