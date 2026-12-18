// Lanternfall Duel — pure game engine (no DOM). The browser UI and the
// Node balance simulation both drive this exact module, so the numbers we
// report come from the rules players actually play.
//
// A duel of lantern-keepers: spend aether to summon wardens and cast
// rites, trade wardens across the table, and snuff the rival lantern
// (24 light) before yours goes dark. Suits are flavour + patron synergy:
// Ember burns, Tide mends and draws, Gale strikes first, Root endures.

export const SUITS = {
  ember: { name: "Ember", color: "#e4572e", soft: "#f6c9b8", glyph: "flame" },
  tide:  { name: "Tide",  color: "#1b7f9e", soft: "#bfe3ee", glyph: "wave" },
  gale:  { name: "Gale",  color: "#7a5ea8", soft: "#ddd2f0", glyph: "swirl" },
  root:  { name: "Root",  color: "#5d7a2a", soft: "#dbe6bd", glyph: "leaf" },
  lantern:{ name: "Lantern", color: "#c9930a", soft: "#f3e2ae", glyph: "lamp" },
};

// kind: warden (atk/hp on the board) or rite (one-shot spell).
// kw: swift (attacks at once), guard (must be attacked first).
// onPlay / effect keys are resolved in resolveEffect below.
export const CARDS = [
  { id:"cinder-imp",    name:"Cinder Imp",    suit:"ember", cost:1, kind:"warden", atk:2, hp:1, kw:["swift"], text:"Swift. A spark with opinions." },
  { id:"moss-pup",      name:"Moss Pup",      suit:"root",  cost:1, kind:"warden", atk:1, hp:3, kw:["guard"], text:"Guard. Loyal to the last leaf." },
  { id:"tide-sprite",   name:"Tide Sprite",   suit:"tide",  cost:1, kind:"warden", atk:1, hp:2, kw:[], onPlay:{heal:2}, text:"On play: restore 2 light." },
  { id:"gale-dart",     name:"Gale Dart",     suit:"gale",  cost:1, kind:"rite", target:"any", effect:{damage:2}, text:"Deal 2 damage to any target." },
  { id:"kindle",        name:"Kindle",        suit:"lantern",cost:0, kind:"rite", effect:{aether:1}, text:"Gain 1 aether this turn." },
  { id:"ember-fox",     name:"Ember Fox",     suit:"ember", cost:2, kind:"warden", atk:3, hp:2, kw:[], text:"Nine tails, all of them lit." },
  { id:"stone-warden",  name:"Stone Warden",  suit:"root",  cost:2, kind:"warden", atk:1, hp:5, kw:["guard"], text:"Guard. It has stood here before." },
  { id:"wave-rider",    name:"Wave Rider",    suit:"tide",  cost:2, kind:"warden", atk:2, hp:3, kw:[], onPlay:{heal:2}, text:"On play: restore 2 light." },
  { id:"gust-monk",     name:"Gust Monk",     suit:"gale",  cost:2, kind:"warden", atk:2, hp:2, kw:[], onPlay:{draw:1}, text:"On play: draw a card." },
  { id:"lantern-keeper",name:"Lantern Keeper",suit:"lantern",cost:2, kind:"warden", atk:2, hp:3, kw:[], onPlay:{heal:3}, text:"On play: restore 3 light." },
  { id:"root-snare",    name:"Root Snare",    suit:"root",  cost:2, kind:"rite", target:"enemyWarden", effect:{damage:3, sleep:1}, text:"Deal 3 to a warden; it sleeps a turn." },
  { id:"gale-step",     name:"Gale Step",     suit:"gale",  cost:1, kind:"rite", target:"friendlyWarden", effect:{buffAtk:2, buffHp:1, swift:1}, text:"Give a warden +2/+1 and Swift." },
  { id:"flame-juggler", name:"Flame Juggler", suit:"ember", cost:3, kind:"warden", atk:4, hp:2, kw:[], onPlay:{damage:1, needsTarget:"any"}, text:"On play: deal 1 damage to any target." },
  { id:"reef-golem",    name:"Reef Golem",    suit:"tide",  cost:3, kind:"warden", atk:2, hp:6, kw:["guard"], text:"Guard. The harbour made flesh." },
  { id:"thorn-druid",   name:"Thorn Druid",   suit:"root",  cost:3, kind:"warden", atk:3, hp:4, kw:[], onPlay:{heal:3}, text:"On play: restore 3 light." },
  { id:"sky-lancer",    name:"Sky Lancer",    suit:"gale",  cost:3, kind:"warden", atk:3, hp:3, kw:["swift"], text:"Swift. Arrives before the thunder." },
  { id:"ember-storm",   name:"Ember Storm",   suit:"ember", cost:3, kind:"rite", effect:{aoe:2}, text:"Deal 2 damage to all enemy wardens." },
  { id:"tide-call",     name:"Tide Call",     suit:"tide",  cost:3, kind:"rite", effect:{draw:2, heal:2}, text:"Draw 2 cards. Restore 2 light." },
  { id:"ash-phoenix",   name:"Ash Phoenix",   suit:"ember", cost:4, kind:"warden", atk:4, hp:3, kw:["swift"], onPlay:{damage:2, needsTarget:"any"}, text:"Swift. On play: deal 2 damage to any target." },
  { id:"storm-herald",  name:"Storm Herald",  suit:"gale",  cost:4, kind:"warden", atk:4, hp:4, kw:[], onPlay:{draw:1}, text:"On play: draw a card." },
  { id:"tide-oracle",   name:"Tide Oracle",   suit:"tide",  cost:4, kind:"warden", atk:3, hp:4, kw:[], onPlay:{draw:2}, text:"On play: draw 2 cards." },
  { id:"sun-lantern",   name:"Sun Lantern",   suit:"lantern",cost:4, kind:"rite", target:"any", effect:{damage:4, draw:1}, text:"Deal 4 damage to any target. Draw a card." },
  { id:"deep-leviathan",name:"Deep Leviathan",suit:"tide",  cost:5, kind:"warden", atk:5, hp:7, kw:["guard"], text:"Guard. Older than the shoreline." },
  { id:"elder-treant",  name:"Elder Treant",  suit:"root",  cost:5, kind:"warden", atk:4, hp:8, kw:["guard"], onPlay:{heal:4}, text:"Guard. On play: restore 4 light." },
  { id:"moon-tide",     name:"Moon Tide",     suit:"tide",  cost:4, kind:"rite", effect:{heal:6, draw:1}, text:"Restore 6 light. Draw a card." },
  { id:"gale-queen",    name:"Gale Queen",    suit:"gale",  cost:6, kind:"warden", atk:6, hp:5, kw:["swift"], onPlay:{draw:1}, text:"Swift. On play: draw a card." },
  { id:"cinder-wyrm",   name:"Cinder Wyrm",   suit:"ember", cost:7, kind:"warden", atk:8, hp:6, kw:[], onPlay:{damage:3, needsTarget:"any"}, text:"On play: deal 3 damage to any target." },
  { id:"root-colossus", name:"Root Colossus", suit:"root",  cost:7, kind:"warden", atk:6, hp:10, kw:["guard"], text:"Guard. A forest that decided to walk." },
  { id:"second-wind",   name:"Second Wind",   suit:"lantern",cost:0, kind:"rite", effect:{aether:1}, text:"Gain 1 aether this turn. (Second player's gift.)" },
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// 37-card deck: two copies of the early game, single copies of finishers.
export const DECK_LIST = [
  ["cinder-imp",2],["moss-pup",2],["tide-sprite",2],["gale-dart",2],["kindle",1],
  ["ember-fox",2],["stone-warden",2],["wave-rider",2],["gust-monk",2],["lantern-keeper",1],
  ["root-snare",1],["gale-step",1],["flame-juggler",2],["reef-golem",1],["thorn-druid",1],
  ["sky-lancer",2],["ember-storm",1],["tide-call",1],["ash-phoenix",1],["storm-herald",1],
  ["tide-oracle",1],["sun-lantern",1],["deep-leviathan",1],["elder-treant",1],["moon-tide",1],
  ["gale-queen",1],["cinder-wyrm",1],
];

export const PATRONS = {
  ember: { name:"Ember Patron", suit:"ember", cost:2, text:"Deal 2 damage to any target.", target:"any" },
  tide:  { name:"Tide Patron",  suit:"tide",  cost:3, text:"Restore 2 light and draw a card.", target:null },
  gale:  { name:"Gale Patron",  suit:"gale",  cost:2, text:"Give a friendly warden +1/+1 (or restore 2 light if none).", target:"friendlyWarden" },
  root:  { name:"Root Patron",  suit:"root",  cost:2, text:"Summon a 1/2 Moss Pup with Guard.", target:null },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

let UID = 1;
function instance(cardId) {
  const def = CARD_BY_ID[cardId];
  return { uid: UID++, cardId, atk: def.atk ?? 0, hp: def.hp ?? 0, maxHp: def.hp ?? 0,
           kw: [...(def.kw ?? [])], ready: false, sleep: 0, justPlayed: false };
}

export function buildDeck(rng) {
  const ids = [];
  for (const [id, n] of DECK_LIST) for (let i = 0; i < n; i++) ids.push(id);
  return shuffle(ids.map(instance), rng);
}

export function createGame({ seed = 1, first = 0, patrons = ["ember", "tide"], life = [24, 24] } = {}) {
  const rng = mulberry32(seed);
  const players = [0, 1].map((side) => ({
    side, life: life[side], maxLife: life[side], aether: 0, maxAether: 0,
    deck: buildDeck(rng), hand: [], board: [], fatigue: 0, patron: patrons[side],
    patronUsed: false, turns: 0,
  }));
  const state = { players, turn: first, first, round: 1, over: false, winner: null,
                  log: [], seed, plays: {} };
  // Opening hands: first player 4, second player 5 (balance-tuned, see tools/sim.mjs).
  draw(state, first, 4);
  draw(state, 1 - first, 5);
    beginTurn(state, first, true);
  return state;
}

export function draw(state, side, n = 1) {
  const p = state.players[side];
  for (let i = 0; i < n; i++) {
    if (p.deck.length === 0) {
      p.fatigue += 1;
      damageHero(state, side, p.fatigue, "fatigue");
    } else if (p.hand.length < 9) {
      p.hand.push(p.deck.pop());
    } else {
      p.deck.pop(); // burned
    }
  }
}

function beginTurn(state, side, opening = false) {
  const p = state.players[side];
  p.turns += 1;
  p.maxAether = Math.min(8, p.maxAether + 1);
  p.aether = p.maxAether;
  p.patronUsed = false;
  for (const w of p.board) {
    if (w.sleep > 0) { w.sleep -= 1; w.ready = false; }
    else w.ready = true;
    w.justPlayed = false;
  }
  if (!opening) draw(state, side, 1);
  state.turn = side;
}

export function endTurn(state) {
  if (state.over) return;
  const next = 1 - state.turn;
  if (next === state.first) state.round += 1;
  beginTurn(state, next);
  checkOver(state);
}

export function damageHero(state, side, amount) {
  const p = state.players[side];
  p.life -= amount;
  checkOver(state);
}
function healHero(state, side, amount) {
  const p = state.players[side];
  p.life = Math.min(p.maxLife, p.life + amount);
}
export function checkOver(state) {
  const [a, b] = state.players;
  if (a.life <= 0 || b.life <= 0) {
    state.over = true;
    state.winner = a.life <= 0 && b.life <= 0 ? -1 : a.life <= 0 ? 1 : 0;
  }
}
function cleanup(state) {
  for (const p of state.players) p.board = p.board.filter((w) => w.hp > 0);
  checkOver(state);
}

export function targetsFor(state, side, targetKind) {
  const me = state.players[side], foe = state.players[1 - side];
  const out = [];
  if (!targetKind) return out;
  if (targetKind === "any" || targetKind === "hero") {
    out.push({ kind: "hero", side: 1 - side }, { kind: "hero", side });
  }
  if (targetKind === "any" || targetKind === "enemyWarden")
    for (const w of foe.board) out.push({ kind: "warden", side: 1 - side, uid: w.uid });
  if (targetKind === "any" || targetKind === "friendlyWarden")
    for (const w of me.board) out.push({ kind: "warden", side, uid: w.uid });
  return out;
}
export function findWarden(state, uid) {
  for (const p of state.players) {
    const w = p.board.find((x) => x.uid === uid);
    if (w) return { warden: w, side: p.side };
  }
  return null;
}
function applyDamage(state, target, amount) {
  if (!target || amount <= 0) return;
  if (target.kind === "hero") damageHero(state, target.side, amount);
  else {
    const found = findWarden(state, target.uid);
    if (found) found.warden.hp -= amount;
  }
  cleanup(state);
}

function resolveEffect(state, side, effect, target) {
  if (!effect) return;
  const me = state.players[side], foe = state.players[1 - side];
  if (effect.damage) applyDamage(state, target, effect.damage);
  if (effect.aoe) { for (const w of [...foe.board]) w.hp -= effect.aoe; cleanup(state); }
  if (effect.heal) healHero(state, side, effect.heal);
  if (effect.draw) draw(state, side, effect.draw);
  if (effect.aether) me.aether += effect.aether;
  if (effect.sleep && target?.kind === "warden") {
    const f = findWarden(state, target.uid);
    if (f) { f.warden.sleep = Math.max(f.warden.sleep, effect.sleep); f.warden.ready = false; }
  }
  if ((effect.buffAtk || effect.buffHp || effect.swift) && target?.kind === "warden") {
    const f = findWarden(state, target.uid);
    if (f) {
      f.warden.atk += effect.buffAtk ?? 0;
      f.warden.hp += effect.buffHp ?? 0;
      f.warden.maxHp += effect.buffHp ?? 0;
      if (effect.swift && !f.warden.kw.includes("swift")) f.warden.kw.push("swift");
      if (effect.swift) f.warden.ready = true;
    }
  }
  cleanup(state);
}

export function needsTarget(def) {
  return def.target ?? def.onPlay?.needsTarget ?? null;
}
export function canPlay(state, side, handIndex) {
  const p = state.players[side];
  const card = p.hand[handIndex];
  if (!card || state.over || state.turn !== side) return false;
  const def = CARD_BY_ID[card.cardId];
  if (def.cost > p.aether) return false;
  if (def.kind === "warden" && p.board.length >= 5) return false;
  const t = needsTarget(def);
  if (t && targetsFor(state, side, t).length === 0) return false;
  return true;
}

export function playCard(state, side, handIndex, target = null) {
  if (!canPlay(state, side, handIndex)) return null;
  const p = state.players[side];
  const [card] = p.hand.splice(handIndex, 1);
  const def = CARD_BY_ID[card.cardId];
  p.aether -= def.cost;
  state.plays[card.cardId] = (state.plays[card.cardId] ?? 0) + 1;
  const event = { type: "play", side, cardId: card.cardId, name: def.name, target };
  if (def.kind === "warden") {
    card.ready = def.kw?.includes("swift") ?? false;
    card.justPlayed = true;
    p.board.push(card);
    event.uid = card.uid;
    if (def.onPlay) resolveEffect(state, side, def.onPlay, target);
  } else {
    resolveEffect(state, side, def.effect, target);
  }
  cleanup(state);
  state.log.push(event);
  return event;
}

export function legalAttackTargets(state, side) {
  const foe = state.players[1 - side];
  const guards = foe.board.filter((w) => w.kw.includes("guard"));
  if (guards.length) return guards.map((w) => ({ kind: "warden", side: 1 - side, uid: w.uid }));
  return [{ kind: "hero", side: 1 - side },
          ...foe.board.map((w) => ({ kind: "warden", side: 1 - side, uid: w.uid }))];
}

export function attack(state, side, uid, target) {
  const p = state.players[side];
  const w = p.board.find((x) => x.uid === uid);
  if (!w || !w.ready || w.atk <= 0 || state.over || state.turn !== side) return null;
  const legal = legalAttackTargets(state, side);
  const ok = legal.some((t) => t.kind === target.kind &&
    (t.kind === "hero" ? t.side === target.side : t.uid === target.uid));
  if (!ok) return null;
  w.ready = false;
  const event = { type: "attack", side, uid, name: CARD_BY_ID[w.cardId].name, target, amount: w.atk };
  if (target.kind === "hero") {
    damageHero(state, target.side, w.atk);
  } else {
    const f = findWarden(state, target.uid);
    if (f) {
      f.warden.hp -= w.atk;
      w.hp -= f.warden.atk;
    }
  }
  cleanup(state);
  state.log.push(event);
  return event;
}

export function usePatron(state, side, target = null) {
  const p = state.players[side];
  const patron = PATRONS[p.patron];
  if (state.over || state.turn !== side || p.patronUsed || p.aether < patron.cost) return null;
  if (patron.target && p.patron !== "gale" && !target) return null;
  p.aether -= patron.cost;
  p.patronUsed = true;
  const event = { type: "patron", side, name: patron.name, target };
  if (p.patron === "ember") applyDamage(state, target, 2);
  else if (p.patron === "tide") { healHero(state, side, 2); draw(state, side, 1); }
  else if (p.patron === "root") {
    if (p.board.length < 5) { const pup = instance("moss-pup"); pup.hp = 2; pup.maxHp = 2; pup.justPlayed = true; p.board.push(pup); }
    else healHero(state, side, 2);
  } else if (p.patron === "gale") {
    if (target?.kind === "warden") resolveEffect(state, side, { buffAtk: 1, buffHp: 1 }, target);
    else healHero(state, side, 2);
  }
  cleanup(state);
  state.log.push(event);
  return event;
}

// ---- AI -----------------------------------------------------------------
// Heuristic keeper: values board presence, favourable trades, lethal,
// card advantage and light. `skill` 0..1 blends in mistakes (Novice).
function wardenValue(w) {
  return w.atk * 1.15 + w.hp + (w.kw.includes("guard") ? 1.2 : 0) + (w.kw.includes("swift") ? 0.7 : 0);
}
function cardValue(def) {
  if (def.kind === "warden") return def.atk * 1.15 + def.hp + (def.kw?.includes("guard") ? 1.2 : 0)
    + (def.kw?.includes("swift") ? 0.7 : 0) + (def.onPlay?.draw ?? 0) * 2.2
    + (def.onPlay?.heal ?? 0) * 0.45 + (def.onPlay?.damage ?? 0) * 1.1;
  const e = def.effect ?? {};
  return (e.damage ?? 0) * 1.15 + (e.aoe ?? 0) * 2 + (e.draw ?? 0) * 2.2
    + (e.heal ?? 0) * 0.45 + (e.aether ?? 0) * 1 + (e.buffAtk ?? 0) * 1.1 + (e.buffHp ?? 0);
}
function bestDamageTarget(state, side, amount, allowHero = true) {
  const foe = state.players[1 - side];
  // Kill the most valuable warden we can finish; else chip the biggest threat.
  const killable = foe.board.filter((w) => w.hp <= amount)
    .sort((a, b) => wardenValue(b) - wardenValue(a))[0];
  if (killable) return { kind: "warden", side: 1 - side, uid: killable.uid };
  if (allowHero && foe.life <= amount) return { kind: "hero", side: 1 - side };
  const threat = [...foe.board].sort((a, b) => wardenValue(b) - wardenValue(a))[0];
  if (threat && amount >= 3) return { kind: "warden", side: 1 - side, uid: threat.uid };
  return allowHero ? { kind: "hero", side: 1 - side } : null;
}

export function aiStep(state, side, rng, skill = 0.85) {
  if (state.over || state.turn !== side) return null;
  const me = state.players[side], foe = state.players[1 - side];
  const blunder = () => rng() > skill;

  // 1) Lethal / attacks first when a clean favourable trade or face damage exists.
  const ready = me.board.filter((w) => w.ready && w.atk > 0);
  const faceDamage = ready.reduce((s, w) => s + w.atk, 0);
  const guards = foe.board.filter((w) => w.kw.includes("guard"));
  if (ready.length && guards.length === 0 && faceDamage >= foe.life && !blunder()) {
    return attack(state, side, ready[0].uid, { kind: "hero", side: 1 - side });
  }

  // 2) Play the best-value affordable card (leave rites that whiff in hand).
  const options = me.hand.map((card, i) => ({ card, i, def: CARD_BY_ID[card.cardId] }))
    .filter(({ i }) => canPlay(state, side, i))
    .filter(({ def }) => {
      if (def.id === "ember-storm" && foe.board.length === 0) return false;
      if (def.id === "moon-tide" && me.life > me.maxLife - 3 && me.hand.length > 5) return false;
      if (def.id === "kindle" || def.id === "second-wind")
        return me.hand.some((c) => CARD_BY_ID[c.cardId].cost === me.aether + 1);
      return true;
    })
    .sort((a, b) => (cardValue(b.def) - b.def.cost * 0.55) - (cardValue(a.def) - a.def.cost * 0.55));
  if (options.length && (blunder() ? rng() < 0.75 : true)) {
    const pick = blunder() && options.length > 1
      ? options[Math.floor(rng() * options.length)] : options[0];
    const t = needsTarget(pick.def);
    let target = null;
    if (t === "any") target = bestDamageTarget(state, side, pick.def.effect?.damage ?? pick.def.onPlay?.damage ?? 1);
    else if (t === "enemyWarden") target = bestDamageTarget(state, side, pick.def.effect?.damage ?? 3, false)
      ?? targetsFor(state, side, t)[0];
    else if (t === "friendlyWarden") {
      const best = [...me.board].sort((a, b) => wardenValue(b) - wardenValue(a))[0];
      target = best ? { kind: "warden", side, uid: best.uid } : null;
    }
    if (!t || target) return playCard(state, side, pick.i, target);
  }

  // 3) Patron when it does real work.
  if (!me.patronUsed && me.aether >= PATRONS[me.patron].cost && !blunder()) {
    if (me.patron === "ember") {
      const t = bestDamageTarget(state, side, 2);
      if (t.kind === "warden" || foe.life <= 3 || me.aether >= 3) return usePatron(state, side, t);
    } else if (me.patron === "tide" && me.hand.length <= 6) return usePatron(state, side);
    else if (me.patron === "root" && me.board.length < 5) return usePatron(state, side);
    else if (me.patron === "gale") {
      const best = [...me.board].sort((a, b) => wardenValue(b) - wardenValue(a))[0];
      return usePatron(state, side, best ? { kind: "warden", side, uid: best.uid } : null);
    }
  }

  // 4) Attack: favourable trades, else face (through guards when forced).
  if (ready.length) {
    const w = [...ready].sort((a, b) => b.atk - a.atk)[0];
    const legal = legalAttackTargets(state, side);
    const wardenTargets = legal.filter((t) => t.kind === "warden")
      .map((t) => findWarden(state, t.uid).warden);
    const kill = wardenTargets.filter((t) => t.hp <= w.atk && (t.atk < w.hp || wardenValue(t) >= wardenValue(w)))
      .sort((a, b) => wardenValue(b) - wardenValue(a))[0];
    if (kill && !blunder()) return attack(state, side, w.uid, { kind: "warden", side: 1 - side, uid: kill.uid });
    if (guards.length) {
      const g = [...guards].sort((a, b) => a.hp - b.hp)[0];
      return attack(state, side, w.uid, { kind: "warden", side: 1 - side, uid: g.uid });
    }
    // Hold back a huge warden only if a clearly better trade may appear — rarely.
    return attack(state, side, w.uid, { kind: "hero", side: 1 - side });
  }
  return null; // nothing useful left: caller ends the turn
}

export function aiTakeTurn(state, side, rng, skill = 0.85) {
  const events = [];
  for (let guard = 0; guard < 40 && !state.over; guard++) {
    const ev = aiStep(state, side, rng, skill);
    if (!ev) break;
    events.push(ev);
  }
  if (!state.over) endTurn(state);
  return events;
}
