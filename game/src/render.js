// Rendering: one legible ASCII map plus a panel that always names the seed,
// region 1-9, quest, true clue, gear, and the current tactical choice.
import { W, H, GEAR } from './world.js';

const TILE_COLORS = {
  '#': '#8a93a6', '.': '#3d4457', ',': '#4a5a44', 'T': '#3f9e5f', '^': '#c98a4b',
  ':': '#9a8a6a', '*': '#aee6ff', '=': '#d97bff', '~': '#3fa7d6', '<': '#ffd75e',
  '>': '#ffd75e', 'Ω': '#ffe97a', '▲': '#e8f4ff',
};
export function draw(ctx, s) {
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  ctx.fillStyle = s.night ? '#0a0d1c' : '#10131d';
  ctx.fillRect(0, 0, cw, ch);
  const cell = 26, ox = 24, oy = 64;
  ctx.font = 'bold 24px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffd75e';
  ctx.fillText('WHEN THE MOUNTAIN CALLS — ASCII roguelike', ox, 36);
  const region = s.world.regions[s.region];
  const dark = region.dark && !s.gear.has('lantern');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dist = Math.abs(x - s.x) + Math.abs(y - s.y);
    if (dark && dist > 3) continue; // Black Cave: lantern or blindness
    const t = region.grid[y][x];
    ctx.fillStyle = TILE_COLORS[t] || '#aab';
    ctx.fillText(t, ox + x * cell, oy + y * cell);
  }
  for (const it of region.items) {
    if (dark && Math.abs(it.x - s.x) + Math.abs(it.y - s.y) > 3) continue;
    ctx.fillStyle = '#7dff9a';
    ctx.fillText(it.key === 'food' ? '%' : it.key === 'stone' ? 'o' : GEAR[it.key].glyph,
      ox + it.x * cell, oy + it.y * cell);
  }
  for (const f of region.foes) {
    if (f.hp <= 0) continue;
    ctx.fillStyle = f.glyph === 'B' ? '#ff5e5e' : '#ff9e5e';
    ctx.fillText(f.glyph, ox + f.x * cell, oy + f.y * cell);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText('@', ox + s.x * cell, oy + s.y * cell);
  drawPanel(ctx, s, region, ox + W * cell + 28, oy);
  ctx.font = '16px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = '#c8d2e8';
  wrap(ctx, s.message, ox, oy + H * cell + 34, 920, 20, 3);
  ctx.fillStyle = '#7c879e';
  ctx.fillText('Move: arrows / WASD / vi-keys · bump or 1-4 in a fight · . wait · R new seed', ox, ch - 18);
}

function drawPanel(ctx, s, region, px, oy) {
  const lines = [
    [`SEED ${s.world.seed}   TURN ${s.turn}`, '#ffd75e'],
    [`REGION ${s.region + 1}/9 — ${region.name}`, '#ffffff'],
    [s.returning ? '★ THE PASS HAS CHANGED — way back' : 'Climbing east → region 9', '#ff9e5e'],
    ['', '#fff'],
    [`QUEST: ${s.world.quest.title}`, '#7dff9a'],
    ...wrapLines(s.world.quest.goal, 34).map((l) => [l, '#c8d2e8']),
    ...wrapLines(s.world.quest.clue, 34).map((l) => [l, '#8fd0ff']),
    ['', '#fff'],
    [`HP ${'█'.repeat(Math.max(0, s.hp))}${'░'.repeat(Math.max(0, s.maxHp - s.hp))} ${s.hp}/${s.maxHp}`, '#ff8a8a'],
    [`Stamina ${s.stamina}/6   Stones ${s.stones}   Food ${s.food}`, '#c8d2e8'],
    ['', '#fff'],
    ['GEAR (gates the danger):', '#ffd75e'],
  ];
  for (const [key, g] of Object.entries(GEAR))
    lines.push([`${s.gear.has(key) ? '✓' : '·'} ${g.glyph} ${g.name}`, s.gear.has(key) ? '#7dff9a' : '#5c657a']);
  const foe = s.encounter;
  if (foe) {
    lines.push(['', '#fff'], [`⚔ ${foe.name} ${foe.glyph}  HP ${foe.hp}/${foe.maxHp}`, '#ff9e5e']);
    lines.push(...wrapLines(foe.note, 34).map((l) => [l, '#c8d2e8']));
    lines.push(['CHOOSE (keys 1-4):', '#ffd75e']);
    for (const c of s.choices) lines.push(...wrapLines(c, 36).map((l) => [l, '#ffffff']));
  }
  if (s.over) {
    lines.push(['', '#fff'], [s.won ? '★ OUTCOME: QUEST DONE — YOU CAME HOME' : '☠ OUTCOME: THE MOUNTAIN KEPT YOU', '#ffd75e']);
    lines.push(...wrapLines(s.outcome, 34).map((l) => [l, '#ffffff']));
    lines.push(['Press R for a new seeded pass.', '#c8d2e8']);
  }
  ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
  lines.forEach(([text, color], i) => {
    ctx.fillStyle = color;
    ctx.fillText(text, px, oy + i * 21);
  });
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = '#7c879e';
  ctx.fillText('Art: original ASCII glyphs only —', px, oy + lines.length * 21 + 14);
  ctx.fillText('no external assets. Code: split by job', px, oy + lines.length * 21 + 32);
  ctx.fillText('(rng / world / render / main).', px, oy + lines.length * 21 + 50);
}

export function wrapLines(text, width) {
  const out = []; let line = '';
  for (const word of String(text).split(' ')) {
    if ((line + ' ' + word).trim().length > width) { out.push(line.trim()); line = word; }
    else line += ' ' + word;
  }
  if (line.trim()) out.push(line.trim());
  return out;
}
function wrap(ctx, text, x, y, maxWidth, lh, maxLines) {
  const words = String(text).split(' '); let line = '', n = 0;
  for (const word of words) {
    if (ctx.measureText(line + ' ' + word).width > maxWidth) {
      ctx.fillText(line.trim(), x, y + n * lh); line = word; if (++n >= maxLines) return;
    } else line += ' ' + word;
  }
  if (line.trim() && n < maxLines) ctx.fillText(line.trim(), x, y + n * lh);
}
