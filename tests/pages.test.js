import { test, assert } from './harness.js';
import { BOARD_THEMES, APP_THEMES, FELTS } from '../js/look/themes.js';
import { BACKDROPS } from '../js/look/backdrops.js';
import { SETTING_DEFAULTS } from '../js/look/settings.js';
import { CLASS_LABELS, CLASS_COLORS, icon } from '../js/look/icons.js';
import { birdSvg } from '../js/look/birds.js';
import { SESSION_KEY } from '../js/ui/session.js';
import { MUSIC_KEY, TRACKS, shuffled } from '../js/look/music.js';
import { CARDS_KEY } from '../js/cards/table.js';
import { CLASSES, CLASS_PHRASE, SUMMARY_CLASSES, CLASS_MEANING } from '../js/review/classes.js';

const PAGES = ['index.html', 'chess.html', 'cards.html', 'credits.html', 'privacy.html', 'terms.html', 'engine.html'];
const load = async (page) => new DOMParser().parseFromString(
  await (await fetch(new URL(`../${page}`, import.meta.url), { cache: 'reload' })).text(), 'text/html');

test('pages: images have alt text, fields and buttons have names, own links work', async () => {
  for (const page of PAGES) {
    const doc = await load(page);
    assert(doc.documentElement.lang === 'en' && doc.title, `${page}: language and title`);
    for (const img of doc.querySelectorAll('img')) assert(img.hasAttribute('alt'), `${page}: image without alt`);
    for (const f of doc.querySelectorAll('input, select, textarea')) {
      assert(f.getAttribute('aria-label') || f.closest('label') || doc.querySelector(`label[for="${f.id}"]`), `${page}: ${f.id} has no label`);
    }
    for (const b of doc.querySelectorAll('button')) assert(b.getAttribute('aria-label') || b.textContent.trim(), `${page}: ${b.id} has no name`);
    for (const a of doc.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href');
      if (/^https?:|^#/.test(href)) continue;
      const r = await fetch(new URL(`../${href}`, import.meta.url), { method: 'HEAD' });
      assert(r.ok, `${page}: broken link ${href}`);
    }
  }
}, { timeout: 30000 });

test('pages: the privacy page names what the site saves', async () => {
  const text = (await load('privacy.html')).body.textContent;
  for (const key of ['rookery-review-theme', 'rookery-review-sound', SESSION_KEY, CARDS_KEY, MUSIC_KEY]) assert(text.includes(key), key);
  assert(Object.keys(SETTING_DEFAULTS).join() === 'board,set,app,felt,backdrop,reactions,sound,music,voice,speaker,shortcuts', 'a new setting: update privacy.html');
  assert(Object.keys(BOARD_THEMES).length > 0);
});

test('look: every background is drawn, and nothing is fetched for it', async () => {
  assert(BACKDROPS[SETTING_DEFAULTS.backdrop].css === 'none', 'plain unless chosen');
  for (const [key, { name, css }] of Object.entries(BACKDROPS)) {
    assert(name && (key === 'plain' || CSS.supports('background', css)), key);
    for (const [, url] of css.matchAll(/url\("([^"]+)"\)/g)) {
      assert(url.startsWith('data:image/svg+xml,'), key);
      const img = new Image();
      img.src = url;
      await img.decode();
    }
  }
});

test('look: the default board exists, and every move class has a label, phrase and its own badge', () => {
  assert(BOARD_THEMES[SETTING_DEFAULTS.board] && APP_THEMES[SETTING_DEFAULTS.app] && FELTS[SETTING_DEFAULTS.felt], 'default looks');
  for (const c of CLASSES) assert(CLASS_LABELS[c] && CLASS_PHRASE[c] && icon(c).includes(CLASS_COLORS[c]), c);
  for (const c of SUMMARY_CLASSES) assert(CLASS_MEANING[c], `${c}: no meaning for the key`);
  assert(new Set(CLASSES.map((c) => icon(c))).size === CLASSES.length, 'badges differ');
});

test('pages: chess and cards carry the same switch between the games', async () => {
  const links = async (page) => [...(await load(page)).querySelectorAll('.games a')].map((a) => `${a.textContent} ${a.getAttribute('href')}`).join();
  const want = 'Chess chess.html,Poker cards.html#poker,Blackjack cards.html#blackjack';
  for (const page of ['chess.html', 'cards.html']) assert(await links(page) === want, page);
  const tiles = [...(await load('index.html')).querySelectorAll('.tile')].map((a) => a.getAttribute('href')).join();
  assert(tiles === 'cards.html#poker,chess.html,cards.html#blackjack', 'a tile for each game, chess in the middle');
});

test('pages: every module a page needs is asked for at once, not one import at a time', async () => {
  for (const [page, entry] of [['chess.html', 'js/app.js'], ['cards.html', 'js/cards/app.js']]) {
    const root = new URL('../', import.meta.url), seen = new Set(), todo = [new URL(entry, root).href];
    while (todo.length) {
      const url = todo.pop();
      if (seen.has(url)) continue;
      seen.add(url);
      const src = await (await fetch(url)).text();
      for (const [, path] of src.matchAll(/^\s*(?:import|export)\b[^;]*?from\s+'(\.[^']+)'/gm)) todo.push(new URL(path, url).href);
    }
    seen.delete(new URL(entry, root).href);
    const listed = [...(await load(page)).querySelectorAll('link[rel="modulepreload"]')].map((l) => new URL(l.getAttribute('href'), root).href);
    assert(listed.length === seen.size && listed.every((u) => seen.has(u)), `${page}: the modulepreload list is out of date`);
  }
}, { timeout: 30000 });

test('pages: each game has its own bird, and every page agrees on which', async () => {
  const BIRDS = ['rook', 'magpie', 'jackdaw'], kinds = async (page, sel) => [...(await load(page)).querySelectorAll(sel)].map((e) => e.dataset.avatar || e.dataset.bird).join();
  assert(new Set(BIRDS.map((b) => birdSvg(b).replace(/birdClip\d+|rkSheenC\d+/g, ''))).size === 3, 'three drawings');
  assert(await kinds('index.html', '.tile [data-avatar]') === 'magpie,rook,jackdaw', 'front door');
  assert(await kinds('engine.html', '[data-bird]') === BIRDS.join(), 'engines page');
  assert(await kinds('chess.html', '[data-avatar]').then((k) => /^rook(,rook)*$/.test(k)), 'chess');
  assert(await kinds('cards.html', '#panel [data-avatar]') === 'magpie' && await kinds('cards.html', '#bjPanel [data-avatar]') === 'jackdaw', 'cards');
});

test('music: off until asked for, a switch on every game page and the front door, and every piece is there', async () => {
  assert(SETTING_DEFAULTS.music === 'off', 'off at first');
  for (const page of ['index.html', 'chess.html', 'cards.html']) assert((await load(page)).querySelector('#musicBtn[aria-pressed="false"]'), page);
  const credits = (await load('credits.html')).body.textContent;
  for (const [file, name] of TRACKS) {
    assert((await fetch(new URL(`../music/${file}.mp3`, import.meta.url), { method: 'HEAD' })).ok, file);
    assert(credits.includes(name), `${name} is credited`);
  }
});

test('music: each shuffle has every piece once, never starts with the one just heard, and any piece can come first', () => {
  const first = new Set();
  for (let i = 0; i < 300; i++) {
    const last = i % TRACKS.length, order = shuffled(last);
    assert([...order].sort().join() === TRACKS.map((_, k) => k).join(), `every piece once: ${order}`);
    assert(order[0] !== last, `no repeat: ${last} then ${order}`);
    first.add(shuffled()[0]);
  }
  assert(first.size === TRACKS.length, 'any piece can open');
});
