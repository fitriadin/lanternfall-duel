# Lanternfall Duel

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/fitriadin/lanternfall-duel/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/fitriadin/lanternfall-duel/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

A complete, original card duel for the desktop browser — no build step, no
network. You are a lantern-keeper; across the felt table sits Keeper Marrow.
Spend aether to summon wardens and cast rites, trade blows across the board,
invoke your patron, and snuff Marrow's lantern (24 light) before yours goes
dark.

![Lanternfall Duel mid-duel](screenshots/2-duel.jpg)

## How to play

Serve the `game/` folder with any static server and open it in a desktop
browser:

```sh
python3 -m http.server --directory game 8931
# then open http://127.0.0.1:8931/
```

- **Choose a patron** (Ember burns, Tide mends and draws, Gale buffs, Root
  summons) and the rival's strength (Novice / Adept / Master), then start.
- **Aether** grows by 1 each round (max 8) and refills. The second keeper
  starts with an extra card; you may redraw your opening hand once.
- Click a **glowing card** to play it; rites and some wardens ask for a
  target. Click a **green-outlined warden**, then a target, to attack.
- **Swift** wardens attack the round they arrive; **Guard** wardens must be
  attacked before the lantern; defenders strike back. Root Snare puts a
  warden to sleep. Board limit 5, hand limit 9, empty deck means fatigue.
- Invoke your **patron power** once per round from the side panel.
- Keys: `1`–`9` play a hand card, `E` end turn, `Esc` cancel, `H` help,
  `M` mute, `R` new duel. Sound is original WebAudio, mutable.

## What's inside

- `game/` — the playable game: `index.html`, `style.css`, and ES modules in
  `game/src/`. `engine.js` is the pure rules engine (29-card pool across
  Ember/Tide/Gale/Root/Lantern suits, 37-card decks, heuristic AI keeper);
  `main.js` renders the table, card art as inline SVG, animations, log, and
  the title / victory / defeat screens.
- `tools/sim.mjs` — AI-vs-AI balance simulation driving the same engine.
  Over 3,000 Adept-vs-Adept duels: first keeper wins 52.1%, second 47.9%,
  average duel 12.8 rounds, patron win rates 45.7–55.7%, no draws and no
  single-card dominance (most-played card appears in line with its deck
  copies).
- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game (title, mid-duel, victory,
  defeat), reproducible via `?shot=title|play|win|loss`.

## Entry

Built for the make.fun competition
[Make the best card game](https://make.fun/c/best-card-game-20261218-0000).
Want to compete too? Join make.fun with my referral link:
https://make.fun/r/3jqkx1q8

MIT licensed — see [LICENSE](LICENSE).
