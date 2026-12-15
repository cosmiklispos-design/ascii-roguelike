// Game logic: keyboard turns, gear-gated hazards, and the heart of the game —
// every ordinary encounter is a tactical choice (strike / brace / throw / retreat)
// whose right answer depends on gear, stamina, terrain and the foe's intent.
import { buildWorld, changePass, GEAR, W, H } from './world.js';
import { draw } from './render.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let s;

export function newRun(seed) {
  const world = buildWorld(seed);
  return {
    world, region: 0, x: 2, y: Math.floor(H / 2), hp: 14, maxHp: 14,
    stamina: 4, stones: 2, food: 1, gear: new Set(), turn: 0,
    questDone: false, returning: false, night: false, over: false, won: false,
    outcome: '', encounter: null, choices: [],
    message: `Seed ${seed}: ${world.quest.goal} ${world.quest.clue}`,
  };
}

function region() { return s.world.regions[s.region]; }
function tileAt(x, y) { return region().grid[y]?.[x] ?? '#'; }
function foeAt(x, y) { return region().foes.find((f) => f.hp > 0 && f.x === x && f.y === y); }

function choicesFor(foe) {
  const axe = s.gear.has('axe'), shield = s.gear.has('shield');
  const high = tileAt(s.x, s.y) === '^';
  const lantern = s.gear.has('lantern') && foe.glyph === 'W';
  return [
    `1 STRIKE ${axe ? 'with Ice Axe: 4 dmg' : 'bare hands: 2 dmg'}${high ? ' +1 high ground' : ''}; it hits back ${foe.dmg}`,
    `2 BRACE ${shield ? 'behind Pine Shield: take 0' : 'arms up: take ' + Math.max(0, foe.dmg - 2)}, +2 stamina, it overcommits`,
    `3 THROW STONE (${s.stones} left): 2 dmg + stun, no hit back${lantern ? '; lantern already halves it' : ''}`,
    `4 RETREAT west: no damage, but it follows and stamina -1`,
  ];
}

function startEncounter(foe) {
  s.encounter = foe;
  s.choices = choicesFor(foe);
  s.message = `A ${foe.name} (${foe.glyph}) blocks the pass — ${foe.note}. Choose 1-4: the right answer depends on your gear, stamina and ground.`;
}

function foeTurn(foe, braced) {
  if (foe.hp <= 0 || foe.state === 'stunned') { foe.state = 'prowl'; return; }
  let dmg = foe.dmg;
  if (foe.glyph === 'W' && s.gear.has('lantern')) dmg = Math.ceil(dmg / 2);
  if (tileAt(s.x, s.y) === '^' && foe.glyph === 'g') dmg = Math.max(0, dmg - 1);
  if (braced) dmg = s.gear.has('shield') ? 0 : Math.max(0, dmg - 2);
  s.hp -= dmg;
  s.message += ` The ${foe.name} hits you for ${dmg}.`;
  if (s.hp <= 0) die(`Slain by a ${foe.name} in region ${s.region + 1} (${region().name}) on turn ${s.turn}, seed ${s.world.seed}.`);
}

function fight(choice) {
  const foe = s.encounter;
  if (!foe) return;
  s.turn++;
  let braced = false;
  if (choice === 1) {
    if (s.stamina <= 0) { s.message = 'Exhausted! Brace (2) to recover stamina first.'; return; }
    s.stamina--;
    const dmg = (s.gear.has('axe') ? 4 : 2) + (tileAt(s.x, s.y) === '^' ? 1 : 0) +
      (foe.state === 'overcommitted' ? 2 : 0);
    foe.hp -= dmg;
    s.message = `You strike the ${foe.name} for ${dmg}${foe.state === 'overcommitted' ? ' — it had overcommitted!' : ''}.`;
    foe.state = 'prowl';
  } else if (choice === 2) {
    braced = true;
    s.stamina = Math.min(6, s.stamina + 2);
    foe.state = 'overcommitted';
    s.message = `You brace${s.gear.has('shield') ? ' behind the Pine Shield' : ''} and breathe (+2 stamina). It overcommits — next strike +2.`;
  } else if (choice === 3) {
    if (s.stones <= 0) { s.message = 'No stones left. Strike, brace or retreat.'; return; }
    s.stones--; foe.hp -= 2; foe.state = 'stunned';
    s.message = `Stone to the ${foe.name}'s head: 2 dmg, stunned — it loses its turn.`;
  } else {
    s.stamina = Math.max(0, s.stamina - 1);
    if (tileAt(s.x - 1, s.y) !== '#') s.x--;
    s.message = `You retreat west. The ${foe.name} follows, hungry.`;
    s.encounter = null; s.choices = [];
    foeStep(foe);
    if (adjacent(foe)) startEncounter(foe);
    return render();
  }
  if (foe.hp <= 0) {
    s.message += foe.glyph === 'B'
      ? ' The Summit Beast breaks and flees over the ridge — driven out!'
      : ` The ${foe.name} falls. The pass is quiet — for now.`;
    if (foe.glyph === 'B') completeQuest('beast');
    s.encounter = null; s.choices = [];
  } else {
    foeTurn(foe, braced);
    if (!s.over) { s.choices = choicesFor(foe); }
  }
  render();
}

function adjacent(f) { return Math.abs(f.x - s.x) + Math.abs(f.y - s.y) <= 1; }
function foeStep(f) {
  const dx = Math.sign(s.x - f.x), dy = Math.sign(s.y - f.y);
  const tries = Math.abs(s.x - f.x) > Math.abs(s.y - f.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
  for (const [mx, my] of tries) {
    const nx = f.x + mx, ny = f.y + my;
    if (tileAt(nx, ny) !== '#' && tileAt(nx, ny) !== '=' && !(nx === s.x && ny === s.y) && !foeAt(nx, ny)) {
      f.x = nx; f.y = ny; return;
    }
  }
}

function completeQuest(how) {
  if (s.questDone) return;
  s.questDone = true; s.returning = true; s.night = true;
  const notes = changePass(s.world);
  s.message = `★ QUEST DONE (${how}). Now walk back west to the Trailhead — but the pass has changed behind you: ${notes.join(' ')}`;
}

function die(outcome) {
  s.over = true; s.won = false; s.hp = Math.max(0, s.hp);
  s.outcome = outcome + ` Gear carried: ${[...s.gear].join(', ') || 'none'}.`;
  s.message = '☠ ' + s.outcome;
}
function win() {
  s.over = true; s.won = true;
  s.outcome = `Quest "${s.world.quest.title}" done and home by turn ${s.turn}, seed ${s.world.seed}, HP ${s.hp}/${s.maxHp}, gear: ${[...s.gear].join(', ') || 'none'}.`;
  s.message = '★ ' + s.outcome;
}

function move(dx, dy) {
  if (s.over) return;
  if (s.encounter) { s.message = 'In a fight: choose 1 strike, 2 brace, 3 throw stone, 4 retreat.'; return render(); }
  const nx = s.x + dx, ny = s.y + dy;
  const foe = foeAt(nx, ny);
  if (foe) { s.turn++; startEncounter(foe); return render(); }
  const t = tileAt(nx, ny);
  if (t === '#' || t === 'T' || t === '▲') { s.message = t === '▲' ? 'Avalanche snow (▲) seals this way — find the new gap.' : 'Rock and pine block you.'; return render(); }
  if (t === '<') {
    if (s.region === 0) {
      if (s.questDone) return win(), render();
      s.message = 'The trail home. Not yet — the quest waits east, in region 9.';
      return render();
    }
    s.region--; s.x = W - 2; s.y = region().eastY; s.turn++;
    s.message = `Region ${s.region + 1}/9 — ${region().name}${s.returning ? ' (changed: night, flood, avalanche)' : ''}.`;
    return afterMove();
  }
  if (t === '>') {
    s.region++; s.x = 1; s.y = Math.floor(H / 2); s.turn++;
    s.message = `Region ${s.region + 1}/9 — ${region().name}. ${regionHint()}`;
    return afterMove();
  }
  s.x = nx; s.y = ny; s.turn++;
  hazard(t);
  pickup();
  if (t === 'Ω') shrine();
  afterMove();
}

function regionHint() {
  return ['Pines, wolves, the trail home west.',
    'Ledges (^) are high ground. A rope lies here somewhere.',
    'A chasm (=) cuts the pass: rope crosses safely, one ledge risks a fall.',
    'Scree (:) and gear: crampons for the ice ahead.',
    'Glass ice (*): without crampons you slide and bleed.',
    'Shrine steps. A storm lantern and ward salt wait here.',
    'The Black Cave: without a lantern you are blind, and wraiths are solid.',
    'Avalanche bowl (^): loose snow, hard going.',
    'The Summit. The quest ends here — then the long way back.'][s.region];
}

function hazard(t) {
  if (t === '=' && !s.gear.has('rope')) { s.hp -= 3; s.message = 'No rope! You slip on the chasm crossing (-3 HP). The Climbing Rope was in region 2.'; }
  else if (t === '=') s.message = 'Your Climbing Rope holds: the chasm is a bridge now.';
  else if (t === '*' && !s.gear.has('crampons')) { s.hp -= 1; s.message = 'Glass ice (*): you slide and cut yourself (-1 HP). Crampons were in region 4.'; }
  else if (t === '*') s.message = 'Iron Crampons bite the glass ice. Steady.';
  else if (t === '~') { s.stamina = Math.max(0, s.stamina - 1); s.message = 'Meltwater (~) soaks and chills you (-1 stamina).'; }
  else if (t === '^') s.message = 'High ground (^): +1 strike, goat charges blunted.';
  if (s.hp <= 0) die(`The pass itself killed you in region ${s.region + 1} (${region().name}), seed ${s.world.seed}.`);
}

function pickup() {
  const i = region().items.findIndex((it) => it.x === s.x && it.y === s.y);
  if (i < 0) return;
  const [it] = region().items.splice(i, 1);
  if (it.key === 'food') { s.food++; s.hp = Math.min(s.maxHp, s.hp + 4); s.message = 'Trail food (%): +4 HP.'; }
  else if (it.key === 'stone') { s.stones += 2; s.message = 'Picked up 2 throwing stones (o) — fight choice 3.'; }
  else { s.gear.add(it.key); s.message = `★ GEAR: ${GEAR[it.key].name} (${GEAR[it.key].glyph}) — ${GEAR[it.key].use}.`; }
}

function shrine() {
  const kind = s.world.quest.kind;
  if (kind === 'relic') completeQuest('relic recovered from the Summit shrine');
  else if (kind === 'curse') {
    if (s.gear.has('salt')) completeQuest('curse broken with Ward Salt');
    else { s.hp -= 2; s.message = 'The cursed shrine (Ω) rejects you (-2 HP). Only Ward Salt (region 6) breaks it.'; }
  } else s.message = 'The Summit shrine (Ω). The Beast (B) must be driven out — wound it until it flees.';
  if (s.hp <= 0) die('The curse took you at the Summit shrine.');
}

function afterMove() {
  if (s.over) return render();
  for (const f of region().foes) {
    if (f.hp <= 0) continue;
    const d = Math.abs(f.x - s.x) + Math.abs(f.y - s.y);
    if (d <= 6 && d > 1) foeStep(f);
    if (adjacent(f)) { startEncounter(f); break; }
  }
  render();
}

function render() { draw(ctx, s); document.getElementById('status').textContent = s.message; }

// Screenshot states: real game states, set up through the same rules.
function setupShot(kind) {
  if (kind === 'start') return;
  s.gear = new Set(['rope', 'axe', 'crampons', 'shield']);
  s.region = 4; s.x = 12; s.y = Math.floor(H / 2); s.turn = 41; s.stones = 3;
  region().grid[s.y][s.x] = '*';
  const foe = region().foes[0];
  foe.x = s.x + 1; foe.y = s.y; foe.hp = foe.maxHp - 2;
  if (kind === 'play') { startEncounter(foe); return; }
  if (kind === 'return') {
    s.gear.add('lantern'); s.gear.add('salt');
    completeQuest(s.world.quest.kind === 'beast' ? 'beast driven out' : 'shrine settled');
    s.region = 7; s.x = 14; s.y = 10; s.hp = 9; s.turn = 96;
    region().grid[s.y][s.x] = '.';
    const wolf = region().foes.find((f) => f.hp > 0);
    if (wolf) { wolf.x = s.x - 3; wolf.y = s.y; }
    s.message = '★ THE PASS HAS CHANGED: avalanche snow (▲) sealed the old path east of you, meltwater floods the Scree, night fell and wolves hunt. Find the new northern gap and walk home west.';
    return;
  }
  if (kind === 'end') {
    s.gear.add('lantern'); s.gear.add('salt');
    completeQuest('quest settled at the Summit');
    s.region = 0; s.x = 2; s.y = Math.floor(H / 2); s.hp = 8; s.turn = 128;
    win();
  }
}

s = newRun(params.get('seed') || 'mountain-1');
setupShot(params.get('shot') || '');
render();

const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1] };
addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') { s = newRun('mountain-' + Math.floor(Math.random() * 99999)); render(); return; }
  if (['1', '2', '3', '4'].includes(e.key)) { fight(Number(e.key)); return; }
  if (e.key === '.') { s.turn++; s.stamina = Math.min(6, s.stamina + 1); s.message = 'You wait and breathe (+1 stamina).'; afterMove(); return; }
  if (e.key === 'e' && !s.encounter) {
    if (s.food > 0 && s.hp < s.maxHp) { s.food--; s.hp = Math.min(s.maxHp, s.hp + 5); s.turn++; s.message = 'You eat trail food (+5 HP).'; }
    else s.message = s.food > 0 ? 'Already at full HP.' : 'No food left — look for % in the pass.';
    render(); return;
  }
  const m = KEYS[e.key];
  if (m) { e.preventDefault(); move(m[0], m[1]); }
});
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const gx = Math.floor(((e.clientX - r.left) * (canvas.width / r.width) - 24) / 26);
  const gy = Math.floor(((e.clientY - r.top) * (canvas.height / r.height) - 64) / 26);
  move(Math.sign(gx - s.x), Math.sign(gy - s.y));
});
