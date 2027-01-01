// blackjack.js - blackjack with exact odds from Jackdaw, the blackjack engine, who also grades each decision, and card counting.

import { chip, chipsFor } from '../look/art.js';
import { esc } from '../ui/dom.js';
import { boot, call } from './engine.js';
import { gradeOf, lesson } from './grades.js';
import { set, count, dealing, sweep, shuffle } from './motion.js';
import { q, wait, up1, store, coachOn, speak, head, failed, decision, retryButton, reactTo, startRetry, retrying } from './table.js';

const ENGINE = 'Jackdaw';
const RULES = [['UK', 'Dealer stands on all 17s, no hole card'], ['Las Vegas', 'Dealer hits soft 17, surrender allowed']];
const NAMES = ['Stand', 'Hit', 'Double', 'Split', 'Surrender', 'Insurance', 'No insurance'];   // by the engine's number
const ORDER = [1, 0, 2, 3, 4, 5, 6];
const BETS = [10, 20, 50, 100, 200];
const START = 1000;
const money = (n) => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('en');

const B = {
  v: null, busy: true, hint: false, over: false,
  rules: store.get('bjRules', 0), bank: store.get('bjBank', START), bet: store.get('bjBet', 20), played: 0,
  stats: store.get('bjStats', { hands: 0, good: 0, all: 0, lost: 0 }),
  count: store.get('bjCount', false), peek: false, edge: null,      // card counting: open, count shown, next hand's edge
  hands: 0, cur: 0, can: [],                                        // on the table: how many hands, the one in play, the last choices
  spots: [],                                                        // the table at each reviewed decision
};
let visible = () => false;

// ---- Jackdaw's words
function bars(a, did) {
  const top = Math.max(...a.options.map((o) => o.ev));
  return [...a.options].sort((x, y) => y.ev - x.ev).map((o) => `<div class="opt${o.text === did ? ' did' : ''}"><span>${esc(up1(o.text))}</span><span>${o.ev > 0 ? '+' : o.ev < 0 ? '−' : ''}${Math.abs(o.ev * 100).toFixed(1)}%</span><div><i style="width:${Math.max(2, 100 - (top - o.ev) * 100)}%"></i></div></div>`).join('')
    + '<p class="dim">What each play wins or loses on average, as a share of your bet. I work it out from the cards left.</p>';
}
const cost = (r) => (r.verdict === 'Good' ? '' : ` Costs ${(r.loss * 100).toFixed(1)}% of your bet on average.`);
const details = (r) => `<p>${esc(r.advice.why)}</p>${bars(r.advice, r.did)}`;
const graded = (r) => { const g = gradeOf(r); return `${head(`${g.label}: ${esc(r.did)}${r.hand === 'Insurance' ? '' : ` on ${esc(r.hand)}`}`, g.cls)}<p>${esc(r.note)}${cost(r)}</p>`; };
const rulesPick = () => `<div class="tabs" id="rules">${RULES.map((r, i) => `<button type="button" class="tab${B.rules === i ? ' active' : ''}" data-r="${i}" aria-pressed="${B.rules === i}">${r[0]} rules</button>`).join('')}</div>`;

function counting() {
  const v = B.v, decks = v.left / 52, tc = v.running / decks;
  const box = (html) => `<details id="count"${B.count ? ' open' : ''}><summary>Card counting</summary><p>Every 2 to 6 you see counts +1, every ten, picture card and ace counts −1, and 7 to 9 count nothing. A high total means the cards left are rich in tens and aces, which favours you.</p>${html}</details>`;
  if (!v.done || !B.over) return box('<p class="dim">Keep the count in your head. You can check it when the hand is over.</p>');
  if (!B.peek) return box('<p>What\'s the running count now?</p><button type="button" class="btn-secondary" id="peek">Check my count</button>');
  let h = `<p><b>Running count ${v.running > 0 ? '+' : ''}${v.running}.</b> With ${decks.toFixed(1)} decks left, the true count is ${tc > 0 ? '+' : ''}${tc.toFixed(1)}.</p>`;
  if (B.edge == null) h += '<p class="dim">Working out the odds on the next hand…</p>';
  else if (B.edge > 0) {
    const size = Math.floor(B.edge / 2.6 * Math.max(0, B.bank) / 10) * 10;
    h += `<p><b>You have the edge on the next hand: +${(B.edge * 100).toFixed(2)}%.</b></p><p>This is when counters raise their bets. With ${money(B.bank)} chips, a careful size is ${size > 10 ? `about ${money(size)}` : 'still the minimum'}.</p>`;
  } else h += `<p><b>The house has the edge on the next hand: ${Math.abs(B.edge * 100).toFixed(2)}%.</b> Bet the minimum.</p>`;
  return box(`${h}<p class="dim">I work this out from the exact cards left, assuming perfect play. Counting in your head is legal, but casinos can refuse to let you play.</p>`);
}

function result() {
  const v = B.v, n = v.net * B.played, natural = v.dealer.length === 2 && v.dealerTotal === 21;
  const how = v.dealerTotal > 21 ? 'The dealer busts.' : natural ? 'The dealer has blackjack.' : `The dealer has ${v.dealerTotal}.`;
  const rs = coachOn() ? v.reviews : [], t = B.stats;
  speak('#bjPanel', `${head(n > 0 ? `You win ${money(n)}` : n < 0 ? `You lose ${money(-n)}` : 'Even')}<p>${how}${v.insured ? ` Insurance ${natural ? 'paid' : 'lost'}.` : ''}</p>${rs.length ? `<p><b>${lesson(n, rs)}</b></p>${retryButton(rs.filter((r, i) => B.spots[i] && gradeOf(r).error).length)}` : ''}`,
    rs.map((r) => decision(up1(r.hand), r, `<p>${esc(r.note)}${cost(r)}</p>${details(r)}`)).join('')
    + (rs.length && t.all ? `<p class="dim">${Math.round(t.good / t.all * 100)}% of your blackjack decisions have been good. Over ${t.hands} hand${t.hands === 1 ? '' : 's'}, mistakes have cost you about ${money(t.lost)} chips on average.</p>` : '')
    + counting()
    + `<details><summary>Table rules</summary>${rulesPick()}<p class="dim">${RULES[B.rules][1]}. Changing rules starts a new shoe.</p></details>`
    + (B.bank < 10 || (B.bank !== START && t.hands > 20) ? '<button type="button" class="btn-secondary" id="reset">Reset to 1,000 chips</button>' : ''));
}

function panel() {
  const v = B.v, last = v.reviews[v.reviews.length - 1];
  if (v.done && !v.hands.length) {
    speak('#bjPanel', `${head('Place your bet')}<p>${B.stats.hands ? '' : `I'm ${ENGINE}, the blackjack engine: I don't play, I work out the odds. `}Even with perfect play the house keeps about half a percent of every bet. Play badly and it keeps several times that. I'll show you the difference.</p>`,
      `${rulesPick()}<p class="dim">${RULES[B.rules][1]}. Six decks, blackjack pays 3 to 2, and you can double after splitting.</p>${counting()}`);
  } else if (v.done && B.over) result();
  else if (v.done || !coachOn()) speak('#bjPanel', v.done && last && coachOn() ? graded(last) : head(v.done ? 'Dealer plays' : 'Your move'), counting());
  else if (B.hint && v.advice) speak('#bjPanel', `${head(`My pick: ${esc(v.advice.best)}`, 'best')}<p>${esc(v.advice.why)}</p>`, bars(v.advice) + counting());
  else {
    const ask = `<button type="button" class="btn-secondary btn-small" id="bjHint"${B.hint ? ' disabled' : ''}>${B.hint ? 'Working it out…' : 'Show me a hint'}</button>`;
    const now = v.insurance ? `${head('Insurance?')}<p>The dealer shows an ace. You can bet half your stake that they have blackjack.</p>`
      : last ? `${graded(last)}<p><b>Your move again.</b></p>` : `${head('Your move')}<p>Decide first, then I'll tell you what I make of it.</p>`;
    speak('#bjPanel', now + ask, (last ? `<details><summary>Why?</summary>${details(last)}</details>` : '') + counting());
  }
}

// ---- the table
/** The lettering printed across the felt. */
const printed = (rule) => `<svg viewBox="0 0 400 66"><path id="bjArc" d="M0 6Q200 70 400 6" fill="none"/><path id="bjArc2" d="M30 34Q200 86 370 34" fill="none"/>
  <text font-size="21" letter-spacing="2.5" text-anchor="middle"><textPath href="#bjArc" startOffset="50%">BLACKJACK PAYS 3 TO 2</textPath></text>
  <text font-size="14" letter-spacing=".8" text-anchor="middle"><textPath href="#bjArc2" startOffset="50%">${rule}</textPath></text></svg>`;

/** The elements of the hands: as many as `n`, and after a split the second card goes to a hand of its own. */
function handBoxes(n) {
  const row = q('#hands');
  const add = (after) => {
    const el = document.createElement('div');
    el.className = 'hand';
    el.innerHTML = '<div class="cards"></div><span></span><small><span class="chips"></span><span class="stake"></span></small>';
    if (after) after.after(el); else row.append(el);
    return el;
  };
  if (B.hands && n === B.hands + 1) { const from = row.children[B.cur]; add(from).firstChild.append(from.firstChild.children[1]); }
  while (row.children.length < n) add();
  while (row.children.length > n) row.lastChild.remove();
  return [...row.children];
}

/** Bring the table up to date; returns how long the newly dealt cards take. `instant`: no movement. */
function draw(instant = false) {
  const v = B.v, n = v.hands.length, over = v.done && B.over, d = dealing(q('.table.blackjack'), { instant });
  const total = (t, soft) => (t ? `${soft ? 'soft ' : ''}${t}` : '');
  const [label, cards] = q('#dealer').children, theirs = [...v.dealer, ...(v.hidden ? [''] : [])];
  const boxes = handBoxes(Math.max(1, n)), told = [];
  const say = (el, text) => { if (el.textContent !== text) { el.textContent = text; told.push(el); } };
  boxes.forEach((el, i) => {
    const h = v.hands[i], [row, sum, small] = el.children;
    el.classList.toggle('on', n > 1 && !v.done && !v.insurance && i === v.cur);
    row.classList.toggle('tight', n > 1 || h?.cards.length > 4);
    d.put(row, h ? h.cards : [null, null], 'shoe');
    say(sum, h ? total(h.total, h.soft) : '');
    set(small.children[0], h && !(over && h.result) ? chipsFor(B.played * h.stake, 3) : '');
    small.children[1].textContent = !h ? '' : over && h.result ? h.result : money(B.played * h.stake);
  });
  cards.classList.toggle('tight', theirs.length > 4);
  d.put(cards, theirs.length > 1 ? theirs : [...theirs, null, null].slice(0, 2), v.done ? 'draw' : 'shoe');
  // What the dealer ends with is told when the last card is down.
  say(label, `Dealer ${v.done && !over ? '' : total(v.dealerTotal, v.dealerSoft)}`);
  set(q('#bjRule'), printed(B.rules ? 'Dealer hits soft 17' : 'Dealer stands on all 17s'));
  q('#hands').className = n > 2 ? 'many' : '';
  B.hands = n; B.cur = v.cur;
  if (visible()) score();
  buttons();
  if (!retrying()) panel();
  const t = d.run();
  // A total is told once its cards can be seen.
  if (t) for (const el of told) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: t - 160, fill: 'backwards' });
  return t;
}
function buttons() {
  const v = B.v, betting = v.done && (B.over || !v.hands.length);
  q('#bjBet').hidden = retrying() || !betting;
  q('#bjBtns').hidden = retrying() || betting;
  set(q('#bets'), BETS.map((b) => `<button type="button" data-b="${b}" aria-label="Bet ${b}">${chip(b)}</button>`).join(''));
  for (const b of document.querySelectorAll('#bets button')) b.setAttribute('aria-pressed', B.bet === +b.dataset.b);
  for (const b of document.querySelectorAll('#bjBet button')) b.disabled = B.busy;
  q('#bjDeal').textContent = `${v.left < 78 ? 'Shuffle and deal' : 'Deal'} for ${B.bet}`;
  if (betting) return;
  // Hit, stand and double are always in the same place, usable or not.
  if (!v.done) B.can = v.can;
  const shown = B.can.includes(5) ? [5, 6] : ORDER.filter((a) => a < 3 || (a < 5 && B.can.includes(a)));
  set(q('#bjBtns'), shown.map((a) => `<button type="button" class="btn-secondary" data-a="${a}">${NAMES[a]}</button>`).join(''));
  for (const b of document.querySelectorAll('#bjBtns button')) b.disabled = B.busy || v.done || !v.can.includes(+b.dataset.a);
}
function score() {
  count(q('#score'), B.bank, (n) => `${money(n)} chips`);
  q('#score').title = `${B.stats.hands} hands played`;
}

// ---- the flow of a hand
const fail = (e) => { B.busy = false; failed('#bjPanel', e); };
const guard = async (f) => { try { await f(); } catch (e) { fail(e); } };

let thinking = null;
function think() {
  if (!coachOn() || B.v.done || B.v.advice || thinking) return;
  thinking = call('bj_coach').then((v) => { thinking = null; if (!B.busy) { B.v = v; if (B.hint) panel(); } }, (e) => { thinking = null; fail(e); });
}

function findEdge() {
  if (!B.peek || B.edge != null || !B.v.done) return;
  const { rules } = B, { hands } = B.stats;
  call('bj_edge').then((e) => { if (hands === B.stats.hands && rules === B.rules) { B.edge = e; if (B.v.done && !retrying()) panel(); } }, fail);
}

async function settle() {
  const v = B.v;
  if (!v.done) { B.busy = false; draw(); think(); return; }
  B.busy = true;
  await wait(draw() + 250);
  B.bank += v.net * B.played; B.stats.hands++;
  for (const r of v.reviews) { B.stats.all++; if (r.verdict === 'Good') B.stats.good++; B.stats.lost += r.loss * B.played; }
  store.set('bjBank', B.bank); store.set('bjStats', B.stats);
  B.over = true; B.busy = false;
  draw();
}

async function act(a) {
  if (B.busy || B.v.done) return;
  B.busy = true; B.hint = false;
  buttons();
  if (coachOn()) { if (thinking) await thinking; else if (!B.v.advice) await call('bj_coach'); }
  const before = B.v, n = before.reviews.length;
  B.v = await call('bj_act', a);
  if (B.v.reviews.length > n) { B.spots[n] = before; if (visible()) reactTo('#bjPanel', B.v.reviews[n]); }
  await settle();
}

async function deal() {
  if (B.busy || !B.v.done) return;
  B.busy = true; B.over = B.hint = B.peek = false; B.edge = null; B.spots = []; B.played = B.bet;
  for (const b of document.querySelectorAll('#bjBet button')) b.disabled = true;
  const table = q('.table.blackjack'), reshuffle = B.v.left < 78;
  [B.v] = await Promise.all([call('bj_deal'), sweep(table, [...table.querySelectorAll('.cards')]).then(() => reshuffle && shuffle(table))]);
  await settle();
}

async function open() {
  B.busy = true;
  B.v = await call('bj_open', B.rules);
  B.spots = []; B.edge = null; B.peek = B.over = false; B.played = B.bet; B.busy = false;
  draw(true);
}

function retry() {
  const real = B.v;
  const items = real.reviews.map((r, i) => ({ r, spot: B.spots[i] })).filter((x) => x.spot && gradeOf(x.r).error)
    .map(({ r, spot }) => ({ r, spot, title: r.hand === 'Insurance' ? 'insurance' : r.hand, details: details(r) }));
  B.busy = true;
  const put = (v) => { B.v = v; draw(true); };
  startRetry('#bjPanel', items, { show: (x) => put(x.spot), done: () => { B.busy = false; put(real); } });
}

export const blackjack = {
  title: 'Blackjack',
  engine: ENGINE,
  start(isVisible) {
    visible = isVisible;
    return guard(async () => { await boot(); await open(); });
  },
  show() { if (B.v) score(); },
  coachChanged() { if (B.v && !retrying()) { panel(); if (!B.busy) think(); } },
  bind() {
    const d = dealing(q('.table.blackjack'), { instant: true });
    d.put(q('#dealer .cards'), [null, null]); d.put(handBoxes(1)[0].firstChild, [null, null]);
    q('#bjDeal').onclick = () => guard(deal);
    q('#bjBtns').onclick = (e) => { const b = e.target.closest('button'); if (b) guard(() => act(+b.dataset.a)); };
    q('#bets').onclick = (e) => { const b = e.target.closest('button'); if (b && !B.busy) { B.bet = +b.dataset.b; store.set('bjBet', B.bet); draw(); } };
    q('#bjPanel').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'bjHint') { B.hint = true; panel(); think(); }
      if (b.id === 'peek') { B.peek = true; panel(); findEdge(); q('#count').scrollIntoView({ block: 'nearest' }); }
      if (b.id === 'reset') { B.bank = START; store.set('bjBank', START); draw(); }
      if (b.dataset.r && !B.busy) { B.rules = +b.dataset.r; store.set('bjRules', B.rules); guard(open); }
      if ('retry' in b.dataset) retry();
    };
    q('#bjPanel').addEventListener('toggle', (e) => { if (e.target.id === 'count') { B.count = e.target.open; store.set('bjCount', B.count); } }, true);
  },
};
