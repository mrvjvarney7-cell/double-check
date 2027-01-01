// motion.js - everything that moves on the card tables. A card keeps its element for as long as it lies on
// the table: only what changed is touched, and what moves does so with transform and opacity alone, which
// never makes the browser lay the page out again. With "reduce motion" on, things simply change.

import { cardFace, chipsFor } from '../look/art.js';
import { playSound } from '../look/sounds.js';

const STEP = 150, FLY = 440, TURN = 420;            // ms: between dealt cards, in the air, turning over (cards.css)
const EASE = 'cubic-bezier(.2, .75, .25, 1)';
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

/** One round of dealing on `table`: call put() for each row of cards, then run() once. */
export function dealing(table, { instant = false } = {}) {
  const quiet = instant || still() || table.hidden;
  const was = new Map(quiet ? [] : [...table.querySelectorAll('.c:not(.slot)')].map((el) => [el, el.getBoundingClientRect()]));
  const fresh = [], turned = [];
  return {
    /** Make the cards in `box` these ones. */
    put(box, codes) {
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
        if (code == null) return;
        fresh.push(card);
        if (!quiet) card.firstChild.classList.add('down');     // it comes out face down and turns over on the way
      });
      while (box.children.length > codes.length) box.lastChild.remove();
    },
    /** Set it all moving; returns how many ms until the last card lies still. */
    run() {
      if (quiet) return 0;
      const at = table.getBoundingClientRect();
      const ends = [...was].filter(([el]) => el.isConnected).map(([el, a]) => [el, a, el.getBoundingClientRect()]);
      const flights = fresh.map((el) => [el, el.getBoundingClientRect()]);
      for (const [el, a, b] of ends) {
        if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) < 1) continue;
        el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 320, easing: EASE });
      }
      const wait = turned.length ? TURN : 0;             // a hidden card turns over before new ones come
      const sound = navigator.userActivation?.hasBeenActive ?? true;       // browsers want a touch before any sound
      flights.forEach(([el, b], i) => {
        el.animate([{ transform: `translate(${at.right - 30 - b.right}px, ${at.top - 20 - b.top}px) rotate(14deg)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: 'none' }],
          { duration: FLY, delay: wait + i * STEP, easing: EASE, fill: 'backwards' });
        if (sound) later(wait + i * STEP + 120, () => playSound('move'));
      });
      fresh.forEach((el, i) => { if (el.dataset.code) { el.firstChild.style.transitionDelay = `${wait + i * STEP + 130}ms`; el.firstChild.classList.remove('down'); } });
      for (const el of turned) { el.firstChild.style.transitionDelay = '0ms'; el.firstChild.classList.remove('down'); }
      return wait + (fresh.length ? (fresh.length - 1) * STEP + FLY + 100 : 0);
    },
  };
}

/** The old hand slides off the table; resolves when it is gone. `rows` are the boxes that held cards. */
export async function sweep(table, rows) {
  const cards = rows.flatMap((r) => [...r.querySelectorAll('.c:not(.slot)')]);
  if (!still() && !table.hidden) {
    await Promise.all(cards.map((el) => el.animate([{}, { transform: 'translateY(-26px)', opacity: 0 }], { duration: 190, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {})));
  }
  for (const el of cards) el.replaceWith(make(null));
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
