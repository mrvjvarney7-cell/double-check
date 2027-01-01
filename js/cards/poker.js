// poker.js - heads-up no-limit hold'em against Magpie, the poker engine, who also grades each decision.

import { chipsFor } from '../look/art.js';
import { esc } from '../ui/dom.js';
import { call, loadPoker } from './engine.js';
import { gradeOf, inMyWords, lesson, topOption } from './grades.js';
import { set, count, dealing, sweep, shuffle, slideChips } from './motion.js';
import { q, wait, up1, store, coachOn, speak, head, failed, decision, retryButton, reactTo, startRetry, retrying } from './table.js';

const ENGINE = 'Magpie';
const mine = (text) => esc(inMyWords(text));
const BB = 100;
const STREETS = ['Preflop', 'Flop', 'Turn', 'River'];
const fmt = (n) => Math.round(n).toLocaleString('en');
const bb = (n) => { const v = Math.round(n / BB * 10) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); };

const S = {
  v: null, seat: 0, busy: true, hint: false, show: false, custom: false, over: false,
  to: 0, offered: '',       // the chosen bet, and the decision it was offered for
  held: null,               // the stacks as they are shown
  spots: [],                // the table as it was at each reviewed decision, for retrying
  stats: store.get('poker', { hands: 0, won: 0, good: 0, all: 0 }),
};
let visible = () => false;

// ---- Magpie's words
const bars = (a, did) => a.options.filter((o) => o.p >= 0.005 || o.text === did).sort((x, y) => y.p - x.p).map((o) =>
  `<div class="opt${o.text === did ? ' did' : ''}"><span>${esc(up1(o.text))}</span><span>${Math.round(o.p * 100)}%${o.ev == null ? '' : ` · ${bb(o.ev)} bb`}</span><div><i style="width:${o.p * 100}%"></i></div></div>`).join('')
  + `<p class="dim">${a.options.some((o) => o.ev != null) ? 'How often I make each play, and what it is worth compared with folding, in big blinds.' : 'How often I make each play. Before the turn I can’t put a value in chips on them.'}</p>`;
const makeup = (a) => {
  if (!a.makeup) return '';
  const m = a.makeup.map((x) => Math.round(x * 100));
  return `<p class="dim">The hands I'm likely to have here: ${m[0]}% two pair or better, ${m[1]}% one pair, ${m[2]}% nothing yet.</p>`;
};
const cost = (r) => (r.loss ? ` Cost about ${Math.abs(Math.round(r.loss / 10) / 10)} bb.` : '');
const details = (r) => `<p>${mine(r.advice.why)}</p>${makeup(r.advice)}${bars(r.advice, r.did)}`;
const graded = (r) => { const g = gradeOf(r); return `${head(`${g.label}: ${esc(r.did)}`, g.cls)}<p>${mine(r.note)}${cost(r)}</p>`; };

function panel() {
  const v = S.v, rs = v.reviews, last = rs[rs.length - 1];
  const log = v.log.length ? `<details><summary>Hand so far</summary>${v.log.map((l) => `<div class="dim">${STREETS[l.street]}: ${l.you ? 'You' : ENGINE} ${esc(l.text)}</div>`).join('')}</details>` : '';
  if (v.done && S.over) {
    const w = v.won > 0 ? `You win ${fmt(v.won)}` : v.won < 0 ? `You lose ${fmt(-v.won)}` : 'Split pot';
    const how = v.folded ? (v.won > 0 ? 'I folded.' : 'You folded.') : `You: ${v.yourHand}. Me: ${v.engineHand}.`;
    const t = S.stats, coach = coachOn() && rs.length;
    return speak('#panel', `${head(w)}<p>${how}</p>${coach ? `<p><b>${lesson(v.won, rs)}</b></p>${retryButton(rs.filter((r, i) => S.spots[i] && gradeOf(r).error).length)}` : ''}`,
      (v.folded && !S.show ? `<button type="button" class="btn-secondary" id="show">Show ${ENGINE}'s cards</button>` : '')
      + (coach ? rs.map((r) => decision(STREETS[r.street], r, `<p>${mine(r.note)}${cost(r)}</p>${details(r)}`)).join('') : '')
      + (coach && t.all ? `<p class="dim">${Math.round(t.good / t.all * 100)}% of your poker decisions have been good, over ${t.hands} hand${t.hands === 1 ? '' : 's'}.</p>` : '') + log);
  }
  if (!v.yourTurn) return speak('#panel', coachOn() && last ? graded(last) : head(v.done ? 'Turning the cards over' : 'Let me think'), log);
  if (!coachOn()) return speak('#panel', head('Your move'), log);
  if (S.hint && v.advice) return speak('#panel', `${head(`I would ${esc(topOption(v.advice.options).text)}`, 'best')}<p>${mine(v.advice.why)}</p>`, makeup(v.advice) + bars(v.advice) + log);
  const ask = `<button type="button" class="btn-secondary btn-small" id="hint"${S.hint ? ' disabled' : ''}>${S.hint ? 'Working it out…' : 'Show me a hint'}</button>`;
  speak('#panel', (last ? `${graded(last)}<p><b>Your move again.</b></p>` : `${head('Your move')}<p>${S.stats.hands ? '' : `I'm ${ENGINE}, the poker engine: your opponent and your coach. `}Decide first, then I'll tell you how I would have played it.</p>`) + ask,
    (last ? `<details><summary>Why?</summary>${details(last)}</details>` : '') + log);
}

// ---- the table
const lastSay = (you) => { const v = S.v, l = v.log.filter((e) => e.you === you).pop(); return l && (l.street === v.street || v.done) ? up1(l.text) : ''; };

/** Bring the table up to date; returns how long the newly dealt cards take. `instant`: no movement. */
function draw(instant = false) {
  const v = S.v, showdown = v.done && !v.folded, settled = !v.done || S.over, table = q('.table.poker');
  const d = dealing(table, { instant });
  const hands = [['#you', v.you], ['#engine', v.engine && (showdown || S.show) ? v.engine : ['', '']]];
  if (v.button) hands.reverse();                        // the dealer's own card comes last
  for (const [seat, cards] of hands) d.put(q(`${seat} .cards`), cards, 'pitch');
  d.put(q('#cards'), [0, 1, 2, 3, 4].map((i) => v.board[i] ?? null), 'board');
  // Chips go in as they are bet. What was won is paid out once every card lies still.
  const stacks = settled || !S.held ? v.stacks : S.held;
  ['#you', '#engine'].forEach((seat, i) => {
    if (!instant && S.held) {
      if (stacks[i] < S.held[i]) slideChips(table, q(`${seat} .who`), q('#pot'), S.held[i] - stacks[i]);
      else if (v.done && stacks[i] > S.held[i]) slideChips(table, q('#pot'), q(`${seat} .who`), stacks[i] - S.held[i]);
    }
    count(q(`${seat} .stack`), stacks[i], fmt);
  });
  S.held = stacks;
  q('#engine .dealer').hidden = v.button; q('#you .dealer').hidden = !v.button;
  q('#engine .say').textContent = !v.yourTurn && !v.done ? 'Thinking…' : lastSay(false);
  q('#you .say').textContent = lastSay(true);
  set(q('#pot .chips'), chipsFor(v.pot));
  count(q('#pot .sum'), v.pot, (n) => `Pot ${fmt(n)}`);
  if (visible()) score();
  controls();
  if (!retrying()) panel();
  return d.run();
}
function score() {
  count(q('#score'), S.stats.won, (n) => `${bb(n) || 0} bb`);
  q('#score').title = `Won or lost over ${S.stats.hands} hands, in big blinds`;
}

// ---- bet controls
const toSlide = (t) => { const { min, max } = S.v; return max <= min ? 1000 : 1000 * Math.log(t / min) / Math.log(max / min); };
const fromSlide = (s) => { const { min, max } = S.v; return s >= 1000 ? max : Math.round(min * (max / min) ** (s / 1000) / 50) * 50; };
function setTo(t, fromInput) {
  const v = S.v;
  S.to = Math.max(v.min, Math.min(v.max, Math.round(t)));
  if (!fromInput) q('#size').value = toSlide(S.to);
  set(q('#raise'), S.to === v.max ? `All-in<small>${fmt(v.max)}</small>` : `${v.owed || v.street === 0 ? 'Raise to' : 'Bet'}<small>${fmt(S.to)}</small>`);
  for (const b of document.querySelectorAll('#sizes [data-to]')) b.setAttribute('aria-pressed', +b.dataset.to === S.to);
}
function controls() {
  const v = S.v, mine = v.yourTurn && !S.busy;
  q('#main').hidden = v.done || retrying();
  // The row of sizes keeps its place while it can't be used, so that nothing under it moves.
  const sizing = !v.done && !retrying();
  q('#sizes').hidden = !sizing || S.custom;
  q('#slide').hidden = !sizing || !S.custom;
  q('#next').hidden = !(v.done && S.over) || retrying();
  q('#fold').disabled = !mine || !v.owed; q('#call').disabled = !mine; q('#raise').disabled = !mine || !v.canRaise;
  if (v.yourTurn) set(q('#call'), v.owed ? `Call<small>${fmt(v.owed)}</small>` : 'Check');
  if (v.yourTurn && v.canRaise) offer();
  for (const b of document.querySelectorAll('#sizes button, #slide button, #size')) b.disabled = !mine || !v.canRaise;
}
/** The sizes on offer for this decision, with a usual one chosen. */
function offer() {
  const v = S.v, spot = [S.stats.hands, v.street, v.log.length].join();
  if (spot === S.offered) return;
  S.offered = spot;
  const top = Math.max(...v.bets), pot = v.pot + v.owed;
  const sizes = (v.street === 0
    ? (top <= BB ? [2, 2.5, 3] : [2.5, 3, 4]).map((m) => [`${m}×`, top * m])
    : [['⅓ pot', 1 / 3], ['⅔ pot', 2 / 3], ['Pot', 1]].map(([l, f]) => [l, top + f * pot]))
    .filter((o) => o[1] >= v.min && o[1] < v.max).concat([['All-in', v.max]]);
  set(q('#sizes'), sizes.map(([l, t]) => `<button type="button" class="btn-secondary" data-to="${Math.round(t)}">${l}</button>`).join('')
    + `<button type="button" class="btn-secondary" id="custom">Other</button>`);
  setTo(sizes.length > 1 ? sizes[Math.min(1, sizes.length - 2)][1] : v.min);
}

// ---- the flow of a hand
const guard = async (f) => { try { await f(); } catch (e) { S.busy = false; failed('#panel', e); } };

async function settle() {
  while (!S.v.done && !S.v.yourTurn) {
    S.busy = true;
    const t = draw();                                     // I look at my cards before I act
    const [v] = await Promise.all([call('engine'), wait(Math.max(650, t + 200))]);
    S.v = v;
  }
  if (S.v.done) {
    S.busy = true;
    const t = draw();
    if (t) await wait(t + 250);
    S.busy = false; S.over = true;
    S.stats.hands++; S.stats.won += S.v.won;
    for (const r of S.v.reviews) { S.stats.all++; if (r.verdict === 'Good') S.stats.good++; }
    store.set('poker', S.stats);
    draw();
    return;
  }
  S.busy = false;
  draw(); think();
}

// The advice is prepared while the visitor decides; the engine reuses most of the work.
let thinking = null;
function think() {
  if (!coachOn() || !S.v.yourTurn || S.v.advice || thinking) return;
  thinking = call('coach').then((v) => { thinking = null; if (!S.busy) { S.v = v; if (S.hint) panel(); } }, (e) => { thinking = null; failed('#panel', e); });
}

async function act(kind, to = 0) {
  if (S.busy || !S.v.yourTurn) return;
  S.busy = true; S.hint = false;
  controls();
  if (coachOn()) { if (thinking) { speak('#panel', head('Checking your move…')); await thinking; } else if (!S.v.advice) await call('coach'); }
  const before = S.v, n = before.reviews.length;
  S.v = await call('act', { kind, to });
  if (S.v.reviews.length > n) { S.spots[n] = before; if (visible()) reactTo('#panel', S.v.reviews[n]); }
  await settle();
}

async function deal() {
  S.busy = true; S.hint = S.show = S.over = false; S.spots = []; S.held = null;
  const table = q('.table.poker');
  for (const el of table.querySelectorAll('.say')) el.textContent = '';
  [S.v] = await Promise.all([call('deal', S.seat), sweep(table, [q('#you .cards'), q('#engine .cards'), q('#cards')]).then(() => shuffle(table))]);
  S.seat = 1 - S.seat;
  await settle();
}

function retry() {
  const real = S.v, shownCards = S.show;
  const items = real.reviews.map((r, i) => ({ r, spot: S.spots[i] })).filter((x) => x.spot && gradeOf(x.r).error)
    .map(({ r, spot }) => ({ r, spot, title: STREETS[r.street].toLowerCase(), pot: spot.pot, details: details(r) }));
  S.busy = true; S.show = false;
  const put = (v) => { S.v = v; S.offered = ''; draw(true); };
  startRetry('#panel', items, { show: (x) => put(x.spot), done: () => { S.busy = false; S.show = shownCards; put(real); } });
}

export const poker = {
  title: 'Poker',
  engine: ENGINE,
  /** First opening: the strategy is downloaded once, then the first hand is dealt. */
  start(isVisible) {
    visible = isVisible;
    return guard(async () => { await loadPoker((p) => { const b = q('#bar'); if (b) b.value = p; }); await deal(); });
  },
  show() { if (S.v) { score(); } },
  coachChanged() { if (S.v && !retrying()) { panel(); if (!S.busy) think(); } },
  bind() {
    const d = dealing(q('.table.poker'), { instant: true });
    for (const [id, n] of [['#cards', 5], ['#you .cards', 2], ['#engine .cards', 2]]) d.put(q(id), Array(n).fill(null));
    q('#fold').onclick = () => guard(() => act(0));
    q('#call').onclick = () => guard(() => act(1));
    q('#raise').onclick = () => guard(() => act(2, S.to));
    q('#next').onclick = () => { if (!S.busy) { q('#next').hidden = true; guard(deal); } };
    q('#size').oninput = (e) => setTo(fromSlide(+e.target.value), true);
    q('#less').onclick = () => setTo(S.to - 50);
    q('#more').onclick = () => setTo(S.to + 50);
    q('#sizes').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id !== 'custom') { setTo(+b.dataset.to); return; }
      S.custom = true; controls();
      q('#size').focus();
    };
    q('#sizesBack').onclick = () => { S.custom = false; controls(); q('#custom').focus(); };
    q('#panel').onclick = (e) => {
      const b = e.target.closest('button');
      if (b?.id === 'hint') { S.hint = true; panel(); think(); }
      if (b?.id === 'show') { S.show = true; draw(); }
      if (b && 'retry' in b.dataset) retry();
    };
  },
};
