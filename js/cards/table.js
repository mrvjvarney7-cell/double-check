// table.js - what both card games share: Rookie's panel, saved numbers, and retrying a decision.
// Dealing and everything else that moves is in motion.js.

import { icon, classText } from '../look/icons.js';
import { react, reactRookie } from '../look/reactions.js';
import { playSound } from '../look/sounds.js';
import { esc } from '../ui/dom.js';
import { set } from './motion.js';
import { gradeOf, goodAnswer, topOption } from './grades.js';

export const q = (sel) => document.querySelector(sel);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const up1 = (t) => t[0].toUpperCase() + t.slice(1);

// ---- saved numbers: one entry for both games
export const CARDS_KEY = 'double-check-cards';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(CARDS_KEY)) || {}; } catch { /* private mode or bad JSON */ }
export const store = {
  get: (k, d) => saved[k] ?? d,
  set(k, v) { saved[k] = v; try { localStorage.setItem(CARDS_KEY, JSON.stringify(saved)); } catch { /* private mode */ } },
};
export const coachOn = () => store.get('coach', true);

// ---- Rookie's panel
/** Rookie says `say` in her bubble; `more` goes under it. `panel` is '#panel' or '#bjPanel'. */
export function speak(panel, say, more = '') {
  const told = set(q(`${panel} .bubble`), `<div class="said">${say}</div>`), added = set(q(`${panel} .more`), more);
  if (told || added) q('.panel-body').scrollTop = 0;
}
export const head = (title, cls) => `<div class="bubble-head">${cls ? icon(cls, 22) : ''}<span class="bh-title"${cls ? ` style="color:${classText(cls)}"` : ''}>${title}</span></div>`;
export const failed = (panel, e) => speak(panel, `${head('Something went wrong')}<p>${esc(e.message)}</p><p>Reload the page to try again.</p>`);

/** One decision as a folded row: what it was, its badge and grade, and the details. */
export function decision(title, r, body) {
  const g = gradeOf(r);
  return `<details class="decision"${g.error ? ' open' : ''}><summary>${icon(g.cls, 20)}<span>${esc(title)}: ${esc(r.did)}</span><b style="color:${classText(g.cls)}">${g.label}</b></summary>${body}</details>`;
}
export const retryButton = (n) => (n ? `<button type="button" class="btn-secondary btn-small" data-retry>Retry your ${n > 1 ? `${n} mistakes` : 'mistake'}</button>` : '');

export function reactTo(panel, r) {
  react(gradeOf(r).cls, { rookieEl: q(`${panel} .coach-id`) });
}

// ---- retrying: the table goes back to the decision, and the visitor chooses again
const choice = (t) => (/all-in/.test(t) ? 'All-in' : up1(t));
let stopRetry = null;
export const retrying = () => !!stopRetry;

/** items: [{title, r, pot?, details}]. show(item) puts the table back; done() restores it. `engine`: its name. */
export function startRetry(panel, items, { engine, show, done }) {
  const foot = q('#retryFoot');
  let at = 0, wrong = [];
  const finish = () => { foot.hidden = true; stopRetry = null; done(); };
  const ask = () => {
    const { title, r } = items[at], last = wrong[wrong.length - 1];
    show(items[at]);
    speak(panel, head(last ? `Not ${esc(last)}` : `Retry${items.length > 1 ? ` ${at + 1} of ${items.length}` : ''}: ${esc(title)}`)
      + `<p>${last ? (last === r.did ? "That's what you did last time. Try something else." : 'That has a cost too. Have another look.') : `You chose to ${esc(r.did)}. What would you do now?`}</p>`);
    foot.innerHTML = `<div class="choices${r.advice.options.length > 4 ? ' many' : ''}">${r.advice.options.map((o, i) => `<button type="button" class="btn-secondary" data-i="${i}"${wrong.includes(o.text) ? ' disabled' : ''}>${esc(choice(o.text))}</button>`).join('')}</div>
      <div class="nav-row"><button type="button" class="btn-ghost" data-show>Show me</button><button type="button" class="btn-ghost" data-stop>Back to the result</button></div>`;
  };
  const answer = (o) => {
    const { r, details } = items[at], best = topOption(r.advice.options).text;
    speak(panel, head(o ? `That's it: ${esc(o)}` : `The answer: ${esc(best)}`, o ? 'great' : 'best')
      + `<p>${o && o !== best ? `That's good. ${engine}'s first choice is to ${esc(best)}.` : o ? `That's ${engine}'s first choice.` : 'Have a look at why, then try it in a real hand.'}</p>`, details);
    if (o) { reactRookie('great', q(`${panel} .coach-id`)); playSound('great'); }
    foot.innerHTML = `<button type="button" class="btn-primary btn-big" data-next>${at + 1 < items.length ? 'Next one' : 'Back to the result'}</button>`;
  };
  foot.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.i) {
      const { r, pot } = items[at], o = r.advice.options[+b.dataset.i];
      if (o.text !== r.did && goodAnswer(o, r.advice.options, pot)) answer(o.text);
      else { wrong.push(o.text); ask(); }
    } else if ('show' in b.dataset) answer(null);
    else if ('next' in b.dataset && ++at < items.length) { wrong = []; ask(); } else finish();
  };
  stopRetry = finish;
  foot.hidden = false;
  ask();
}
export const endRetry = () => stopRetry?.();
