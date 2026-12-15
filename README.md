[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) [![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/cosmiklispos-design/ascii-roguelike/rank.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) [![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/cosmiklispos-design/ascii-roguelike/reward.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls — ASCII Roguelike

An original desktop-browser roguelike drawn in ASCII. One seed builds a mountain
pass of **nine connected regions** and puts one `@` adventurer in it, on keyboard
turns. Each seed sets exactly one quest — **recover a relic, break a curse, or
drive out a beast** — with a true clue shown in the panel. Gear found in the pass
gates the danger: a climbing rope for the chasm, crampons for glass ice, a storm
lantern for the Black Cave, ward salt for the curse. Settle the quest at the
Summit and the pass **changes behind you** — avalanche, meltwater flood, night —
for the long walk home. Death ends the run and reports its outcome.

Every ordinary encounter is a tactical choice (keys 1–4): **strike** (gear and
high ground matter), **brace** (shield, stamina, the foe overcommits), **throw a
stone** (stun, no hit back), or **retreat**. The right answer depends on your
gear, stamina, terrain and the foe's nature.

## Play

Open `game/index.html` in desktop Chrome (offline, no network), or:

```sh
node serve.ts        # http://localhost:8123
```

Move with arrows / WASD / vi-keys, click to step, `.` waits, `R` rolls a new
seed. Add `?seed=anything` for a specific pass; `?shot=start|play|return|end`
shows the screenshot states.

Art: original ASCII glyphs only — no external assets. Source is split by job:
`game/src/rng.js`, `world.js` (nine seeded regions), `render.js` (map + panel),
`main.js` (turns, gear, encounters). `main.ts` hands in `game/`, `screenshots/`
and `dossier.json` via `vendor/makefun-game.ts`.
