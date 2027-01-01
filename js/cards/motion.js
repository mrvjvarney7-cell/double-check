// motion.js - everything that moves on the card tables. A card keeps its element for as long as it lies on
// the table: only what changed is touched, and what moves does so with transform and opacity alone, which
// never makes the browser lay the page out again. With "reduce motion" on, things simply change.

import { cardFace, chipsFor } from '../look/art.js';
import { playSound } from '../look/sounds.js';

// ms: between dealt cards, sliding over the felt, turning over, and between cards that turn over together
const STEP = 130, FLY = 430, TURN = 340, RIPPLE = 70;
const EASE = 'cubic-bezier(.16, .8, .3, 1)';         // quick out of the dealer's hand, then the felt slows it down
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const later = (ms, f) => (ms ? setTimeout(f, ms) : f());

/** Change an element's HTML only if it is different. */
export function set(el, html) {
  if (el._html === html) return false;
  el._html = html; el.innerHTML = html;
  return true;
}

/** Count a number up or down to `n`. */
export function count(el, n, format) {
  const from = el._n ?? n, t0 = performance.now();
  cancelAnimationFrame(el._raf);
  el._n = n;
  if (from === n || still()) { el.textContent = format(n); return; }
  const step = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / 450));
    el.textContent = format(from + (n - from) * (1 - (1 - k) ** 3));
    if (k < 1) el._raf = requestAnimationFrame(step);
  };
  step(t0);
}

// ---- cards: 'Th' is a face-up card, '' a face-down one, null an empty place
const SUIT = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
const nameOf = (code) => (code ? `${code[0] === 'T' ? '10' : code[0]} of ${SUIT[code[1]]}` : 'Face-down card');
function make(code) {
  const el = document.createElement('div');
  if (code == null) { el.className = 'c slot'; return el; }
  el.className = 'c'; el.dataset.code = code;
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', nameOf(code));
  el.innerHTML = `<div class="c-in"><div class="c-face">${code && cardFace(code)}</div><div class="c-back"></div></div>`;
  el.firstChild.classList.toggle('down', !code);
  return el;
}

/** Where an element lies on the table: its middle and its width, whatever is moving at the moment. */
function spot(el, table) {
  let x = el.offsetWidth / 2, y = el.offsetHeight / 2;
  for (let e = el; e && e !== table; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  return { x, y, w: el.offsetWidth };
}
const canHear = () => navigator.userActivation?.hasBeenActive ?? true;       // browsers want a touch before any sound
const soundAt = (ms, kind) => { if (canHear()) later(ms, () => playSound(kind)); };

/** When each card leaves the deck and when it turns over, in ms. `cards` are {how, i: its place in the row, up}:
 *    pitch  poker hands: thrown one by one, and yours turn over together when all have landed
 *    board  the flop is laid out and turned over as one; the turn and the river wait for what came before
 *    shoe   blackjack: each card turns over as it lands, while the next is on its way
 *    draw   the dealer's own cards, one at a time */
export function timetable(cards, start = 0) {
  const groups = [], group = (c) => (c.how === 'pitch' ? 'pitch' : c.how === 'board' ? `board${Math.max(2, c.i)}` : null);
  for (const c of cards) {
    const key = group(c), last = groups[groups.length - 1];
    if (key && last?.key === key) last.cards.push(c); else groups.push({ key, cards: [c] });
  }
  const times = [];
  let t = start, end = start;
  for (const [g, { cards: cs }] of groups.entries()) {
    if (g && cs[0].how !== 'shoe') t = end + (cs[0].how === 'board' ? 220 : 90);
    const landed = t + (cs.length - 1) * STEP + FLY;
    let turned = 0;
    cs.forEach((c, k) => times.push({ fly: t + k * STEP, flip: c.up ? landed - 90 + RIPPLE * turned++ : null }));
    end = Math.max(end, landed, turned ? landed - 90 + RIPPLE * (turned - 1) + TURN : 0);
    t += cs.length * STEP + 30;
  }
  return { times, end };
}

/** A card turns over: up off the felt, round, and down again. */
function turnOver(el, delay) {
  const at = (y, size, deg) => ({ transform: `translateY(${y}%) scale(${size}) rotateY(${deg}deg)` });
  el.firstChild.classList.remove('down');
  el.firstChild.animate([at(0, 1, 180), at(-7, 1.09, 90), at(0, 1, 0)], { duration: TURN, delay, easing: 'ease-in-out', fill: 'backwards' });
  soundAt(delay + 60, 'flip');
}

/** One round of dealing on `table`: call put() for each row of cards, then run() once. Rows are dealt in the
 *  order they are put, and a new hand goes round the table: everyone's first card, then everyone's second. */
export function dealing(table, { instant = false } = {}) {
  const quiet = instant || still() || table.hidden;
  const was = new Map(quiet ? [] : [...table.querySelectorAll('.c:not(.slot)')].map((el) => [el, spot(el, table)]));
  const fresh = [], turned = [];
  return {
    /** Make the cards in `box` these ones; `how` they are dealt is explained at timetable(). */
    put(box, codes, how) {
      codes.forEach((code, i) => {
        const el = box.children[i], now = el && (el.classList.contains('slot') ? null : el.dataset.code);
        if (el && now === code) return;
        if (now === '' && code) {                        // turn it over
          el.dataset.code = code; el.setAttribute('aria-label', nameOf(code));
          el.querySelector('.c-face').innerHTML = cardFace(code);
          if (quiet) el.firstChild.classList.remove('down'); else turned.push(el);
          return;
        }
        const card = make(code);
        if (el) el.replaceWith(card); else box.append(card);
        if (code != null) fresh.push({ el: card, how, i, up: !!code });
      });
      while (box.children.length > codes.length) box.lastChild.remove();
    },
    /** Set it all moving; returns how many ms until the last card lies still. */
    run() {
      if (quiet) return 0;
      for (const [el, a] of was) {                        // cards that make room for others
        if (!el.isConnected) continue;
        const b = spot(el, table);
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 1) continue;
        el.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.w / b.w})` }, { transform: 'translate(0, 0) scale(1)' }], { duration: 320, easing: EASE, composite: 'add' });
      }
      turned.forEach((el, i) => turnOver(el, i * RIPPLE));   // a hidden card turns over before new ones come
      if (!was.size) fresh.sort((a, b) => a.i - b.i);
      const wait = turned.length ? TURN + RIPPLE * (turned.length - 1) + 60 : 0;
      const { times, end } = timetable(fresh, wait), deck = table.querySelector('.deck'), from = spot(deck, table);
      const lean = parseFloat(getComputedStyle(deck).rotate) || 0;
      const ends = fresh.map(({ el }) => spot(el, table));
      fresh.forEach(({ el, how }, k) => {
        const { fly, flip } = times[k], to = ends[k];
        const turn = lean + (how === 'pitch' ? 180 : 0);      // thrown cards spin, the others are slid
        el.animate([
          { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) rotate(${turn}deg) scale(${from.w / to.w})`, opacity: 0, zIndex: 4 },
          { opacity: 1, offset: 0.04 },
          { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1, zIndex: 4 },
        ], { duration: FLY, delay: fly, easing: EASE, fill: 'backwards' });
        soundAt(fly, 'deal');
        if (flip != null) turnOver(el, flip);
      });
      return end;
    },
  };
}

/** The old hand leaves the table; resolves when it is gone. `rows` are the boxes that held cards. In poker the
 *  cards go back to the deck, in blackjack to the discards, off the other side of the table. */
export async function sweep(table, rows) {
  const cards = rows.flatMap((r) => [...r.querySelectorAll('.c:not(.slot)')]);
  if (cards.length && !still() && !table.hidden) {
    const deck = spot(table.querySelector('.deck'), table), back = table.classList.contains('poker');
    const to = back ? deck : { x: table.offsetWidth - deck.x, y: deck.y, w: deck.w };
    soundAt(0, 'deal');
    await Promise.all(cards.map((el, k) => {
      const a = spot(el, table);
      const face = el.firstChild;
      if (!face.classList.contains('down')) { face.classList.add('down'); face.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], { duration: 180 }); }
      return el.animate([{ opacity: 1, zIndex: 4 }, { opacity: 1, offset: 0.75 }, { transform: `translate(${to.x - a.x}px, ${to.y - a.y}px) rotate(${back ? 8 : -20}deg) scale(${to.w / a.w})`, opacity: back ? 1 : 0, zIndex: 4 }],
        { duration: 260, delay: k * 12, easing: 'cubic-bezier(.5, 0, .6, 1)', fill: 'forwards' }).finished.catch(() => {});
    }));
  }
  for (const el of cards) el.replaceWith(make(null));
}

/** The deck is cut in two and riffled together; a shoe is taken away and comes back full. */
export async function shuffle(table) {
  if (still() || table.hidden) return;
  const deck = table.querySelector('.deck'), halves = [...deck.querySelectorAll('i')];
  soundAt(table.classList.contains('poker') ? 90 : 0, 'shuffle');
  const moves = halves.length
    ? halves.map((el, k) => { const s = k ? 1 : -1; return el.animate([{ transform: 'none' }, { transform: `translate(${s * 58}%, 0) rotate(${s * 9}deg)`, offset: 0.35 }, { transform: `translate(${s * 46}%, 0) rotate(${s * -4}deg)`, offset: 0.6 }, { transform: 'none' }], { duration: 400, easing: 'ease-in-out' }); })
    : [deck.animate([{ transform: 'none' }, { transform: 'translate(0, -260%)', offset: 0.45 }, { transform: 'translate(0, -260%)', offset: 0.55 }, { transform: 'none' }], { duration: 620, easing: 'ease-in-out' })];
  await Promise.all(moves.map((m) => m.finished.catch(() => {})));
}

/** A few chips worth `amount` slide from one element to another. */
export function slideChips(table, from, to, amount) {
  if (still() || table.hidden || amount <= 0) return;
  const t = table.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'chips flying';
  el.innerHTML = chipsFor(amount, 3);
  table.append(el);
  const spot = (r) => `translate(${r.left + r.width / 2 - t.left - 22}px, ${r.top + r.height / 2 - t.top - 11}px)`;
  el.animate([{ transform: spot(a), opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { transform: spot(b), opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.4, 0, .2, 1)' })
    .finished.catch(() => {}).then(() => el.remove());
}
