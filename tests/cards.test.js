import { test, assert } from './harness.js';
import { gradeOf, lesson, goodAnswer, inMyWords, topOption } from '../js/cards/grades.js';
import { cardFace, chipsFor } from '../js/look/art.js';
import { boot, call } from '../js/cards/engine.js';

const poker = [{ text: 'fold', p: 0.02, ev: 0 }, { text: 'call', p: 0.9, ev: 300 }, { text: 'raise to 900', p: 0.08, ev: 295 }];
const review = (verdict, did, loss = 0, options = poker) => ({ verdict, did, loss, advice: { options } });

test('cards: verdicts become the move classes used in chess', () => {
  assert(gradeOf(review('Good', 'call')).cls === 'best', 'first choice');
  assert(gradeOf(review('Good', 'raise to 900')).cls === 'good', 'another good play');
  const slip = gradeOf(review('Slip', 'fold', 30));
  assert(slip.label === 'Inaccuracy' && slip.error, slip.label);
  assert(gradeOf(review('Blunder', 'fold', 300)).label === 'Blunder');
  assert(gradeOf(review('Mistake', 'fold', null)).label === 'Likely mistake', 'no size is claimed without a value');
});

test('cards: the lesson keeps the result apart from the play', () => {
  const good = [review('Good', 'call')], bad = [...good, review('Blunder', 'fold', 300)];
  assert(/lost.*played it well/.test(lesson(-100, good)));
  assert(/won, but.*a blunder/.test(lesson(100, bad)));
  assert(!/won/.test(lesson(-100, bad)) && lesson(5, []) === '');
});

test('cards: a retry accepts what the engine plays, or what is worth as much', () => {
  assert(topOption(poker).text === 'call');
  assert(goodAnswer(poker[1], poker, 500) && goodAnswer(poker[2], poker, 500) && !goodAnswer(poker[0], poker, 500));
  const bj = [{ text: 'hit', ev: -0.2 }, { text: 'stand', ev: -0.35 }];
  assert(topOption(bj).text === 'hit' && goodAnswer(bj[0], bj) && !goodAnswer(bj[1], bj));
  assert(!goodAnswer({ text: 'fold', p: 0.01, ev: null }, [], 500), 'no value known: only regular plays count');
});

test('cards: all 52 faces are drawn and differ, and chips add up', () => {
  const faces = [...'23456789TJQKA'].flatMap((r) => [...'shdc'].map((u) => cardFace(r + u)));
  assert(new Set(faces).size === 52 && !faces.some((f) => /undefined|NaN/.test(f)));
  assert(chipsFor(160).split('<svg').length - 1 === 3, '100 + 50 + 10');
});

test('cards: the blackjack engine deals, advises and grades', async () => {
  await boot();
  let v = await call('bj_open', 0);
  assert(v.done && !v.hands.length, 'an empty table');
  for (let i = 0; i < 20 && v.done; i++) v = await call('bj_deal');
  assert(!v.done, 'a hand to play');
  v = await call('bj_coach');
  assert(v.advice.options.length === v.can.length && v.advice.why, 'advice for each choice');
  v = await call('bj_act', v.can[0]);
  assert(v.reviews.length === 1 && gradeOf(v.reviews[0]).label, 'a grade');
}, { timeout: 30000 });

test('cards: Magpie puts the poker notes in the first person', () => {
  for (const [note, said] of [
    ["The engine's most common play here too (60%).", 'My most common play here too (60%).'],
    ['Exactly what the engine does.', 'Exactly what I do.'],
    ['Fine. The engine does this 20% of the time; its usual play is call.', 'Fine. I do this 20% of the time; my usual play is call.'],
    ['Right idea, wrong size. The engine prefers raise to 300.', 'Right idea, wrong size. I prefer raise to 300.'],
    ['The engine would fold (80%).', 'I would fold (80%).'],
    ['would let the engine bluff freely.', 'would let me bluff freely.'],
    ['and lets the engine bluff.', 'and lets me bluff.'],
    ['against the hands the engine plausibly holds.', 'against the hands I plausibly hold.'],
  ]) assert(inMyWords(note) === said, `${note} -> ${inMyWords(note)}`);
});
