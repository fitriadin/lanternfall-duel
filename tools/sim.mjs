// AI-vs-AI balance simulation for Lanternfall Duel.
// Both keepers use the same heuristic at Adept skill; first player and
// patrons rotate so first-player advantage and patron strength are visible.
// Usage: node tools/sim.mjs [games]
import { createGame, aiTakeTurn, mulberry32, CARD_BY_ID } from "../game/src/engine.js";

const N = Number(process.argv[2] ?? 2000);
const patrons = ["ember", "tide", "gale", "root"];
let firstWins = 0, secondWins = 0, draws = 0, rounds = 0, turns = 0;
const patronWins = {}, patronGames = {}, cardPlays = {}, cardWins = {};
for (let g = 0; g < N; g++) {
  const first = g % 2;
  const p = [patrons[g % 4], patrons[(g + 1 + (g >> 2) % 3) % 4]];
  const state = createGame({ seed: 1000 + g * 7919, first, patrons: p });
  const rng = mulberry32(555 + g);
  let guard = 0;
  while (!state.over && guard++ < 200) aiTakeTurn(state, state.turn, rng, 0.9);
  rounds += state.round;
  turns += state.players[0].turns + state.players[1].turns;
  if (state.winner === -1 || !state.over) draws++;
  else if (state.winner === first) firstWins++; else secondWins++;
  for (let s = 0; s < 2; s++) {
    patronGames[p[s]] = (patronGames[p[s]] ?? 0) + 1;
    if (state.winner === s) patronWins[p[s]] = (patronWins[p[s]] ?? 0) + 1;
  }
  for (const [id, n] of Object.entries(state.plays)) cardPlays[id] = (cardPlays[id] ?? 0) + n;
}
console.log(`games=${N} firstWins=${firstWins} (${(100*firstWins/N).toFixed(1)}%) secondWins=${secondWins} (${(100*secondWins/N).toFixed(1)}%) draws/unfinished=${draws}`);
console.log(`avgRounds=${(rounds/N).toFixed(2)} avgTurnsTotal=${(turns/N).toFixed(1)}`);
for (const k of patrons) console.log(`patron ${k}: ${((patronWins[k]??0)/patronGames[k]*100).toFixed(1)}% of ${patronGames[k]}`);
const top = Object.entries(cardPlays).sort((a,b)=>b[1]-a[1]).slice(0,8);
console.log("most played:", top.map(([id,n])=>`${CARD_BY_ID[id].name} x${n}`).join(", "));
