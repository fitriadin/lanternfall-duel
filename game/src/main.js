// Lanternfall Duel — browser UI. All rules live in engine.js; this file
// renders state, turns clicks/keys into engine calls, animates the rival
// keeper one action at a time, and paints card art as inline SVG.
import {
  CARDS, CARD_BY_ID, SUITS, PATRONS, createGame, canPlay, playCard, attack,
  usePatron, endTurn, aiStep, legalAttackTargets, targetsFor, needsTarget,
  mulberry32,
} from "./engine.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DIFFS = {
  novice: { name: "Novice", foeLife: 20, skill: 0.45, blurb: "Keeper Marrow is still learning. 20 light, frequent mistakes." },
  adept:  { name: "Adept",  foeLife: 24, skill: 0.85, blurb: "A fair duel. 24 light, sharp trades." },
  master: { name: "Master", foeLife: 27, skill: 0.97, blurb: "The old keeper at full glow. 27 light, ruthless." },
};

let state = null;
let settings = { patron: "ember", diff: "adept" };
let selection = null;      // {kind:'card',index} | {kind:'warden',uid} | {kind:'patron'}
let aiBusy = false;
let soundOn = true;
let audio = null;
let stats = { played: 0, attacks: 0, damage: 0 };
let mulliganUsed = false;
let rng = mulberry32((Math.random() * 1e9) | 0);

// ---------- sound (original WebAudio blips, mutable) ----------
function beep(freq, dur = 0.12, type = "sine", gain = 0.06, when = 0) {
  if (!soundOn) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime + when;
    const osc = audio.createOscillator(), g = audio.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t); osc.stop(t + dur);
  } catch { /* audio is decoration */ }
}
const sfx = {
  play: () => { beep(520, .1, "triangle"); beep(780, .12, "triangle", .05, .07); },
  attack: () => beep(180, .16, "sawtooth", .05),
  hurt: () => beep(110, .22, "square", .045),
  draw: () => beep(660, .07, "sine", .035),
  win: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, .3, "triangle", .07, i * .16)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => beep(f, .34, "triangle", .06, i * .2)),
  click: () => beep(880, .05, "sine", .03),
};

// ---------- card art: one original SVG motif per suit ----------
function artSVG(def) {
  const s = SUITS[def.suit];
  const seed = [...def.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  const hills = `<path d="M0 52 Q 30 ${34 + seed % 12} 62 50 T 122 48 V72 H0 Z" fill="${s.color}" opacity=".35"/>`;
  const stars = [0, 1, 2, 3, 4].map((i) =>
    `<circle cx="${12 + ((seed * (i + 3)) % 100)}" cy="${8 + ((seed + i * 17) % 26)}" r="1.7" fill="#fff" opacity=".85"/>`).join("");
  const motifs = {
    flame: `<path d="M61 8 C 74 24 80 32 80 44 a19 19 0 1 1 -38 0 C42 32 50 24 61 8Z" fill="${s.color}"/><path d="M61 30 C68 39 70 43 70 49 a9 9 0 1 1 -18 0 C52 43 56 38 61 30Z" fill="#f2b33d"/>`,
    wave: `<path d="M8 44 Q 26 26 44 44 T 80 44 T 116 44" stroke="${s.color}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M8 58 Q 26 42 44 58 T 80 58 T 116 58" stroke="${s.color}" stroke-width="6" fill="none" opacity=".55" stroke-linecap="round"/><circle cx="92" cy="18" r="9" fill="#f2b33d"/>`,
    swirl: `<path d="M20 30 Q 62 6 96 26 Q 112 38 96 48 Q 82 56 74 46 Q 68 38 78 34" stroke="${s.color}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M14 56 Q 50 40 104 54" stroke="${s.color}" stroke-width="5" fill="none" opacity=".5" stroke-linecap="round"/>`,
    leaf: `<path d="M61 6 C 88 20 92 46 61 66 C 30 46 34 20 61 6Z" fill="${s.color}"/><path d="M61 12 V62 M61 30 L78 22 M61 44 L80 36 M61 30 L44 22 M61 44 L42 36" stroke="#f7ecd2" stroke-width="3" fill="none"/>`,
    lamp: `<rect x="48" y="16" width="26" height="38" rx="9" fill="${s.color}"/><circle cx="61" cy="35" r="9" fill="#fff3c4"/><path d="M61 4 v8 M44 60 h34 M50 66 h22" stroke="${s.color}" stroke-width="5" stroke-linecap="round"/>`,
  };
  return `<svg viewBox="0 0 122 72" preserveAspectRatio="none" aria-hidden="true">
    <rect width="122" height="72" fill="${s.soft}"/>${stars}${hills}${motifs[s.glyph]}</svg>`;
}

function cardHTML(card, { board = false } = {}) {
  const def = CARD_BY_ID[card.cardId];
  const s = SUITS[def.suit];
  const atk = board ? card.atk : def.atk, hp = board ? card.hp : def.hp;
  const kw = (board ? card.kw : def.kw ?? []).map((k) => k === "guard" ? "🛡 Guard" : "⚡ Swift").join(" · ");
  return `
    <div class="card-head" style="background:${s.color}">
      <span class="cost">${def.cost}</span><span>${def.name}</span>
    </div>
    <div class="card-art">${artSVG(def)}</div>
    <div class="card-kind">${s.name} ${def.kind === "warden" ? "Warden" : "Rite"}</div>
    <div class="card-text">${def.text}</div>
    ${def.kind === "warden" ? `<div class="card-stats">
      <span class="stat atk" title="Attack">${atk}</span>
      <span class="kw">${kw}</span>
      <span class="stat hp ${board && card.hp < card.maxHp ? "hurt" : ""}" title="Health">${hp}</span>
    </div>` : `<div class="card-stats"><span class="kw">${kw}</span></div>`}`;
}

// ---------- rendering ----------
function heroBar(side) {
  const p = state.players[side];
  const isMe = side === 0;
  const patron = PATRONS[p.patron];
  const targetable = selection && currentTargets().some((t) => t.kind === "hero" && t.side === side);
  return `<div class="hero-chip ${targetable ? "targetable" : ""}" data-hero="${side}" role="button"
      aria-label="${isMe ? "Your" : "Opponent"} lantern, ${p.life} light">
    <div class="avatar">${isMe ? "🏮" : "🦉"}</div>
    <div><div class="hero-name">${isMe ? "You, Keeper of the " + SUITS[p.patron].name : "Keeper Marrow"}</div>
    <div class="hero-sub">${patron.name} · ${isMe ? DIFFS[settings.diff].name + " duel" : "the rival keeper"}</div></div>
    <div class="life">${p.life}<small>LIGHT</small></div>
    <div><div class="pips">${Array.from({ length: p.maxAether }, (_, i) =>
      `<span class="pip ${i < p.aether ? "on" : ""}"></span>`).join("")}</div>
    <div class="hero-sub">${p.aether}/${p.maxAether} aether</div></div>
    <div class="deck-count">🂠 <b>${p.deck.length}</b> in deck</div>
  </div>`;
}

function currentTargets() {
  if (!selection || state.over) return [];
  if (selection.kind === "warden") return legalAttackTargets(state, 0);
  if (selection.kind === "patron") return targetsFor(state, 0, PATRONS[state.players[0].patron].target);
  if (selection.kind === "card") {
    const card = state.players[0].hand[selection.index];
    if (!card) return [];
    return targetsFor(state, 0, needsTarget(CARD_BY_ID[card.cardId]));
  }
  return [];
}

function render(bannerText) {
  if (!state) return;
  const me = state.players[0], foe = state.players[1];
  $("foe-bar").innerHTML = heroBar(1);
  $("my-bar").innerHTML = heroBar(0);
  const n = foe.hand.length;
  $("foe-hand").innerHTML = foe.hand.map((_, i) =>
    `<div class="card-back" style="--tilt:${(i - (n - 1) / 2) * 5}deg;--lift:${Math.abs(i - (n - 1) / 2) * 3}px">🏮</div>`).join("")
    + `<span class="deck-count" style="margin-left:16px">Marrow holds <b>${n}</b> cards</span>`;

  const targets = currentTargets();
  const boardHTML = (side) => {
    const p = state.players[side];
    const cells = p.board.map((w) => {
      const targetable = targets.some((t) => t.kind === "warden" && t.uid === w.uid);
      const ready = side === 0 && state.turn === 0 && w.ready && w.atk > 0 && !aiBusy;
      return `<button class="card warden ${ready ? "ready" : ""} ${targetable ? "targetable" : ""}
        ${selection?.kind === "warden" && selection.uid === w.uid ? "selected" : ""}
        ${w.sleep > 0 ? "sleepy" : ""} ${w.justPlayed ? "summoned" : ""}"
        data-warden="${w.uid}" data-side="${side}" aria-label="${CARD_BY_ID[w.cardId].name} ${w.atk}/${w.hp}">
        ${cardHTML(w, { board: true })}</button>`;
    });
    while (cells.length < 5) cells.push(`<div class="empty-slot">✦</div>`);
    return cells.join("");
  };
  $("foe-board").innerHTML = boardHTML(1);
  $("my-board").innerHTML = boardHTML(0);

  const m = me.hand.length;
  $("my-hand").innerHTML = me.hand.map((card, i) => {
    const def = CARD_BY_ID[card.cardId];
    const playable = state.turn === 0 && !aiBusy && canPlay(state, 0, i);
    return `<button class="card ${playable ? "playable" : ""} ${def.cost > me.aether ? "unaffordable" : ""}
      ${selection?.kind === "card" && selection.index === i ? "selected" : ""}"
      style="--tilt:${(i - (m - 1) / 2) * 3.2}deg;--lift:${Math.abs(i - (m - 1) / 2) * 5}px"
      data-hand="${i}" aria-label="Play ${def.name}, cost ${def.cost}">${cardHTML(card)}</button>`;
  }).join("");

  $("banner").textContent = bannerText ?? (state.over ? "The duel is decided"
    : aiBusy ? "Keeper Marrow is thinking…"
    : selection ? "Choose a target (Esc to cancel)"
    : state.turn === 0 ? `Round ${state.round} — your move, Keeper` : "Marrow's turn");
  $("turn-box").innerHTML = `Round <b>${state.round}</b> · ${state.turn === 0 ? "Your turn" : "Marrow's turn"}<br>
    Your light <b>${me.life}</b> · Marrow's <b>${foe.life}</b>`;
  const endBtn = $("end-turn");
  endBtn.disabled = aiBusy || state.turn !== 0 || state.over;
  endBtn.innerHTML = aiBusy ? "Marrow is playing…" : "End Turn <kbd>E</kbd>";
  const patron = PATRONS[me.patron];
  const patronBtn = $("patron-btn");
  patronBtn.innerHTML = `<b>${patron.name}</b> — ${patron.cost} aether<br>${patron.text}${me.patronUsed ? " <i>(used)</i>" : ""}`;
  patronBtn.disabled = aiBusy || state.turn !== 0 || me.patronUsed || me.aether < patron.cost || state.over;
  $("mulligan").hidden = !(state.turn === 0 && me.turns === 1 && !mulliganUsed && stats.played === 0 && !aiBusy);
  wireBoard();
}

function logLine(text, cls = "") {
  const li = document.createElement("li");
  li.textContent = text; li.className = cls;
  $("log").prepend(li);
  while ($("log").children.length > 40) $("log").lastChild.remove();
}
function describe(ev) {
  const who = ev.side === 0 ? "You" : "Marrow";
  if (ev.type === "play") return `${who} played ${ev.name}.`;
  if (ev.type === "patron") return `${who} invoked the ${ev.name}.`;
  if (ev.type === "attack") return ev.target.kind === "hero"
    ? `${who === "You" ? "Your" : "Marrow's"} ${ev.name} struck the lantern for ${ev.amount}!`
    : `${who === "You" ? "Your" : "Marrow's"} ${ev.name} attacked for ${ev.amount}.`;
  return "";
}

// ---------- interaction ----------
function afterAction(ev) {
  if (ev) {
    logLine(describe(ev), ev.side === 0 ? "me" : "foe");
    if (ev.side === 0 && ev.type === "play") stats.played++;
    if (ev.side === 0 && ev.type === "attack") { stats.attacks++; stats.damage += ev.amount; }
    if (ev.type === "attack") (ev.target.kind === "hero" && ev.target.side === 0 ? sfx.hurt : sfx.attack)();
    else sfx.play();
  }
  selection = null;
  render();
  if (state.over) showEnd();
}

function chooseTarget(target) {
  if (!selection) return;
  let ev = null;
  if (selection.kind === "card") ev = playCard(state, 0, selection.index, target);
  else if (selection.kind === "warden") ev = attack(state, 0, selection.uid, target);
  else if (selection.kind === "patron") ev = usePatron(state, 0, target);
  if (ev) afterAction(ev); else { selection = null; render(); }
}

function wireBoard() {
  document.querySelectorAll("[data-hand]").forEach((el) => {
    el.onclick = () => {
      if (aiBusy || state.turn !== 0 || state.over) return;
      const i = Number(el.dataset.hand);
      if (!canPlay(state, 0, i)) { render("Not enough aether — or the board is full."); return; }
      const def = CARD_BY_ID[state.players[0].hand[i].cardId];
      if (needsTarget(def)) { selection = { kind: "card", index: i }; sfx.click(); render(`Choose a target for ${def.name}`); }
      else afterAction(playCard(state, 0, i));
    };
  });
  document.querySelectorAll("[data-warden]").forEach((el) => {
    el.onclick = () => {
      if (aiBusy || state.turn !== 0 || state.over) return;
      const uid = Number(el.dataset.warden), side = Number(el.dataset.side);
      if (selection && currentTargets().some((t) => t.kind === "warden" && t.uid === uid)) {
        chooseTarget({ kind: "warden", side, uid }); return;
      }
      const w = state.players[0].board.find((x) => x.uid === uid);
      if (side === 0 && w?.ready && w.atk > 0) {
        selection = { kind: "warden", uid }; sfx.click();
        render(`${CARD_BY_ID[w.cardId].name} — choose who to attack`);
      }
    };
  });
  document.querySelectorAll("[data-hero]").forEach((el) => {
    el.onclick = () => {
      const side = Number(el.dataset.hero);
      if (selection && currentTargets().some((t) => t.kind === "hero" && t.side === side))
        chooseTarget({ kind: "hero", side });
    };
  });
}

async function runAiTurn() {
  aiBusy = true; selection = null; render();
  await new Promise((r) => setTimeout(r, 650));
  for (let guard = 0; guard < 40 && !state.over; guard++) {
    const ev = aiStep(state, 1, rng, DIFFS[settings.diff].skill);
    if (!ev) break;
    logLine(describe(ev), "foe");
    if (ev.type === "attack") (ev.target.kind === "hero" ? sfx.hurt : sfx.attack)(); else sfx.play();
    render(describe(ev));
    await new Promise((r) => setTimeout(r, 720));
  }
  aiBusy = false;
  if (state.over) { render(); showEnd(); return; }
  endTurn(state);
  sfx.draw();
  logLine(`— Round ${state.round}: your move.`, "me");
  render();
}

$("end-turn").onclick = () => {
  if (aiBusy || state.turn !== 0 || state.over) return;
  selection = null;
  endTurn(state);
  logLine("You end your turn.", "me");
  render();
  runAiTurn();
};
$("patron-btn").onclick = () => {
  if (aiBusy || state.turn !== 0) return;
  const patron = PATRONS[state.players[0].patron];
  if (patron.target && !(settings.patron === "gale" && state.players[0].board.length === 0)) {
    selection = { kind: "patron" }; render(`${patron.name} — choose a target`);
  } else afterAction(usePatron(state, 0, null));
};
$("mulligan").onclick = () => {
  // Redraw: shuffle hand back, draw the same number (opening-hand rule).
  const me = state.players[0];
  const n = me.hand.length;
  me.deck.push(...me.hand.splice(0));
  for (let i = me.deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [me.deck[i], me.deck[j]] = [me.deck[j], me.deck[i]];
  }
  for (let i = 0; i < n; i++) me.hand.push(me.deck.pop());
  mulliganUsed = true; sfx.draw();
  logLine("You redraw your opening hand.", "me");
  render();
};
$("sound-btn").onclick = () => {
  soundOn = !soundOn;
  $("sound-btn").innerHTML = `Sound: ${soundOn ? "on" : "off"} <kbd>M</kbd>`;
};
$("restart-btn").onclick = () => showTitle();
$("help-btn").onclick = () => showHelp();

document.addEventListener("keydown", (e) => {
  if ($("overlay").classList.contains("show")) {
    if (e.key === "Escape" && state && !state.over) hideOverlay();
    if (e.key === "Enter" && $("start-duel")) $("start-duel").click();
    return;
  }
  if (!state || aiBusy) return;
  const k = e.key.toLowerCase();
  if (k === "escape") { selection = null; render(); }
  else if (k === "e") $("end-turn").click();
  else if (k === "m") $("sound-btn").click();
  else if (k === "h") showHelp();
  else if (k === "r") showTitle();
  else if (/^[1-9]$/.test(k)) {
    const el = document.querySelector(`[data-hand="${Number(k) - 1}"]`);
    el?.click();
  }
});

// ---------- screens ----------
function hideOverlay() { $("overlay").classList.remove("show"); $("overlay").innerHTML = ""; }
function showOverlay(html) { $("overlay").innerHTML = html; $("overlay").classList.add("show"); }

function sampleCard(id, tilt) {
  const def = CARD_BY_ID[id];
  return `<div class="card" style="--tilt:${tilt}deg">${cardHTML({ cardId: id })}</div>`;
}

function showTitle() {
  const patronBtns = Object.entries(PATRONS).map(([key, p]) => `
    <button class="patron-pick ${settings.patron === key ? "chosen" : ""}" data-patron="${key}">
      <b style="color:${SUITS[p.suit].color === "#5d7a2a" ? "#a9c46a" : SUITS[p.suit].soft}">${p.name}</b> · ${p.cost} aether
      <small>${p.text}</small></button>`).join("");
  const diffBtns = Object.entries(DIFFS).map(([key, d]) => `
    <button class="diff-pick ${settings.diff === key ? "chosen" : ""}" data-diff="${key}">
      <b>${d.name}</b><small>${d.blurb}</small></button>`).join("");
  showOverlay(`<div class="sheet">
    <div style="font-size:44px">🏮</div>
    <h1 class="game-title">LANTERNFALL</h1>
    <p class="tagline">A duel of keepers. Snuff Marrow's lantern before yours goes dark.</p>
    <div class="title-cards">${sampleCard("cinder-wyrm", -7)}${sampleCard("gale-queen", -2)}${sampleCard("elder-treant", 3)}${sampleCard("sun-lantern", 8)}</div>
    <div class="pick-label">Choose your patron</div>
    <div class="patron-row">${patronBtns}</div>
    <div class="pick-label">Choose the rival's strength</div>
    <div class="diff-row">${diffBtns}</div>
    <br><button class="start-btn" id="start-duel">Light the lanterns — Start Duel</button>
    <ul class="rules">
      <li><b>Goal:</b> reduce Keeper Marrow's light to 0. Yours starts at 24.</li>
      <li><b>Aether</b> grows by 1 each round (max 8) and refills — spend it on wardens and rites.</li>
      <li><b>Wardens</b> attack from the next round unless <b>Swift</b>; <b>Guard</b> wardens must be attacked first. Wardens deal their attack back when attacked.</li>
      <li>Your <b>patron power</b> can be invoked once per round. Keys: <b>1–9</b> play a card, <b>E</b> end turn, <b>H</b> help, <b>M</b> mute.</li>
    </ul>
  </div>`);
  document.querySelectorAll("[data-patron]").forEach((el) =>
    el.onclick = () => { settings.patron = el.dataset.patron; sfx.click(); showTitle(); });
  document.querySelectorAll("[data-diff]").forEach((el) =>
    el.onclick = () => { settings.diff = el.dataset.diff; sfx.click(); showTitle(); });
  $("start-duel").onclick = () => startDuel();
}

function showHelp() {
  showOverlay(`<div class="sheet">
    <h1 class="end-title" style="font-size:48px">How to play</h1>
    <ul class="rules">
      <li><b>Win</b> by reducing Keeper Marrow's light (top) to 0 before yours (bottom) reaches 0.</li>
      <li>Each round you gain an aether crystal (max 8) and draw a card. The second keeper starts with an extra card.</li>
      <li>Click a <b>glowing card</b> in your hand to play it; rites and some wardens then ask for a target — click a highlighted warden or lantern.</li>
      <li>Click a <b>green-outlined warden</b>, then a target, to attack. <b>Guard</b> wardens must be attacked before the lantern. Defenders strike back.</li>
      <li><b>Swift</b> wardens attack the round they arrive. A sleeping warden (Root Snare) misses a round.</li>
      <li>Invoke your <b>patron</b> once per round from the side panel. Board limit: 5 wardens. Empty deck? Fatigue dims your lantern each draw.</li>
      <li>Keys: <b>1–9</b> hand card · <b>E</b> end turn · <b>Esc</b> cancel · <b>M</b> mute · <b>R</b> new duel.</li>
    </ul>
    <br><button class="start-btn" id="close-help">Back to the duel</button>
  </div>`);
  $("close-help").onclick = () => { if (state && !state.over) hideOverlay(); else showTitle(); };
}

function showEnd() {
  const won = state.winner === 0, drawGame = state.winner === -1;
  (won ? sfx.win : sfx.lose)();
  showOverlay(`<div class="sheet end-sheet">
    <div style="font-size:56px">${won ? "🏮✨" : drawGame ? "🌗" : "🌑"}</div>
    <h1 class="end-title ${won ? "" : "lost"}">${won ? "The lantern is yours!" : drawGame ? "Both lanterns fell" : "Your lantern went dark"}</h1>
    <p class="tagline">${won ? "Keeper Marrow bows and relights the harbour lamps in your honour."
      : drawGame ? "A draw — the harbour keeps both keepers."
      : "Keeper Marrow keeps the harbour lit tonight. Shuffle up and try again."}</p>
    <div class="end-stats">
      <div class="end-stat"><b>${state.round}</b><span>Rounds</span></div>
      <div class="end-stat"><b>${state.players[0].life}</b><span>Your light left</span></div>
      <div class="end-stat"><b>${stats.played}</b><span>Cards played</span></div>
      <div class="end-stat"><b>${stats.damage}</b><span>Attack damage</span></div>
    </div>
    <button class="start-btn" id="again">Duel again</button>
    <button class="start-btn" id="change" style="background:#33235f;color:var(--cream);box-shadow:0 6px 0 #1c1238">Change patron / difficulty</button>
  </div>`);
  $("again").onclick = () => startDuel();
  $("change").onclick = () => showTitle();
}

function startDuel(seed = (Math.random() * 1e9) | 0) {
  rng = mulberry32(seed ^ 0x9e3779b9);
  const foePatrons = Object.keys(PATRONS).filter((p) => p !== settings.patron);
  const foePatron = foePatrons[Math.floor(rng() * foePatrons.length)];
  const first = rng() < 0.5 ? 0 : 1;
  state = createGame({ seed, first, patrons: [settings.patron, foePatron],
                       life: [24, DIFFS[settings.diff].foeLife] });
  stats = { played: 0, attacks: 0, damage: 0 };
  mulliganUsed = false; selection = null; aiBusy = false;
  $("log").innerHTML = "";
  hideOverlay();
  logLine(first === 0 ? "The coin favours you — you move first." : "Marrow moves first; you draw an extra card.", "me");
  logLine(`Your patron: ${PATRONS[settings.patron].name}. Marrow's: ${PATRONS[foePatron].name}.`);
  render(first === 0 ? "Round 1 — your move, Keeper" : "Marrow moves first…");
  sfx.play();
  if (first === 1) runAiTurn();
  return state;
}

// ---------- deterministic screenshot states (?shot=…) ----------
function shotState(kind) {
  settings = { patron: "ember", diff: "adept" };
  state = createGame({ seed: 20261218, first: 0, patrons: ["ember", "root"], life: [24, 24] });
  rng = mulberry32(42);
  stats = { played: 9, attacks: 6, damage: 17 };
  mulliganUsed = true;
  const me = state.players[0], foe = state.players[1];
  const put = (p, id, ready = true, hpDelta = 0) => {
    const def = CARD_BY_ID[id];
    p.board.push({ uid: 9000 + p.board.length * 7 + p.side * 100, cardId: id,
      atk: def.atk, hp: def.hp + hpDelta, maxHp: def.hp, kw: [...(def.kw ?? [])],
      ready, sleep: 0, justPlayed: false });
  };
  // A readable mid-duel: both boards populated, hands full, light totals dented.
  me.board = []; foe.board = [];
  put(foe, "reef-golem", false, -2); put(foe, "ember-fox", false); put(foe, "storm-herald", false); put(foe, "lantern-keeper", false);
  put(me, "sky-lancer"); put(me, "thorn-druid", true, -1); put(me, "moss-pup"); put(me, "wave-rider");
  me.life = 17; foe.life = 14;
  me.maxAether = 6; me.aether = 6; foe.maxAether = 6; foe.aether = 1;
  state.round = 6; state.turn = 0;
  const handIds = ["ash-phoenix", "gale-dart", "tide-call", "cinder-imp", "sun-lantern", "gust-monk"];
  me.hand = handIds.map((id, i) => ({ uid: 7000 + i, cardId: id, atk: CARD_BY_ID[id].atk ?? 0,
    hp: CARD_BY_ID[id].hp ?? 0, maxHp: CARD_BY_ID[id].hp ?? 0, kw: [...(CARD_BY_ID[id].kw ?? [])],
    ready: false, sleep: 0, justPlayed: false }));
  foe.hand = foe.hand.slice(0, 5);
  me.deck = me.deck.slice(0, 23); foe.deck = foe.deck.slice(0, 24);
  $("log").innerHTML = "";
  logLine("Marrow played Reef Golem.", "foe");
  logLine("Your Sky Lancer struck the lantern for 3!", "me");
  logLine("You played Thorn Druid.", "me");
  if (kind === "win") { foe.life = 0; state.over = true; state.winner = 0; render(); showEnd(); }
  else if (kind === "loss") { me.life = 0; state.over = true; state.winner = 1; render(); showEnd(); }
  else render("Round 6 — your move, Keeper");
}

// expose a tiny handle for headless playtests (read-only convenience)
window.__lanternfall = { get state() { return state; }, startDuel, DIFFS };

const shot = params.get("shot");
if (shot === "title") { shotState("play"); showTitle(); }
else if (shot === "play" || shot === "win" || shot === "loss") shotState(shot);
else showTitle();
