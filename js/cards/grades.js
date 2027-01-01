// grades.js - puts the card engine's verdicts into the site's own move classes, so a blunder is
// called, coloured and drawn the same at every table. Pure functions.

import { CLASS_LABELS } from '../look/icons.js';
import { RETRY_CLASSES, ERROR_NAME } from '../review/classes.js';

const CLS = { Slip: 'inaccuracy', Mistake: 'mistake', Blunder: 'blunder' };
// Before the turn, poker's engine knows how often it makes a play but not what it is worth, so
// there is no honest way to size an error.
const UNSIZED = { inaccuracy: ['Unusual', 'an unusual play'], mistake: ['Likely mistake', 'a likely mistake'] };

/** The engine's first choice: the most valuable (blackjack) or the most common (poker). */
export const topOption = (options) => options.reduce((a, b) => ((b.p ?? b.ev) > (a.p ?? a.ev) ? b : a));

/** {cls, label, error} for one reviewed decision; error: whether a retry is offered. */
export function gradeOf(r) {
  const cls = CLS[r.verdict] || (topOption(r.advice.options).text === r.did ? 'best' : 'good');
  const unsized = r.loss == null && UNSIZED[cls];
  return { cls, label: unsized ? unsized[0] : CLASS_LABELS[cls], error: RETRY_CLASSES.has(cls), noun: unsized ? unsized[1] : ERROR_NAME[cls] };
}

/** The poker engine's notes say "the engine"; on the page Magpie says them in person. */
export const inMyWords = (note) => note.replace(/\b(lets?) the engine\b/g, '$1 me').replace(/\bthe engine plausibly holds/g, 'I plausibly hold')
  .replace(/\bThe engine's/g, 'My').replace(/\bthe engine's/g, 'my')
  .replace(/\bthe engine (does|prefers)\b/gi, (_, verb) => `I ${verb === 'does' ? 'do' : 'prefer'}`).replace(/\bthe engine\b/gi, 'I').replace('; its usual play', '; my usual play');

const WORST = ['blunder', 'mistake', 'inaccuracy'];

/** What a finished hand teaches: the result and the play are separate things. */
export function lesson(won, reviews) {
  if (!reviews.length) return '';
  const errors = reviews.map(gradeOf).filter((g) => g.error).sort((a, b) => WORST.indexOf(a.cls) - WORST.indexOf(b.cls));
  if (!errors.length) {
    if (won > 0) return 'You played it well, and it paid.';
    return won < 0 ? 'You lost the hand but played it well. Good decisions lose hands too.' : 'You played it well.';
  }
  const what = errors.length > 1 ? `${errors.length} decisions to look at again` : errors[0].noun;
  if (won > 0) return `You won, but don't let that hide ${what}.`;
  return `There ${errors.length > 1 ? 'were' : 'was'} ${what} in there. Have another go at it.`;
}

/** Is `o` a fine answer when a decision is retried? Poker mixes its plays, so anything the
 *  engine does regularly counts, as does anything worth nearly as much as its best. */
export function goodAnswer(o, options, pot = 0) {
  if (o.p >= 0.1) return true;
  if (o.ev == null) return false;
  const best = Math.max(...options.map((c) => c.ev));
  return best - o.ev <= (pot ? 0.015 * pot : 0.002);
}
