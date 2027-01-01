// app.js - entry point of cards.html: poker and blackjack, one at a time, chosen by #poker or
// #blackjack. Each game starts the first time it is opened and keeps its place after that.

import { logoSvg } from '../look/art.js';
import { icon, coachSvg, svgUrl } from '../look/icons.js';
import { getSetting } from '../look/settings.js';
import { initThemes } from '../look/themes.js';
import { $, keepLayoutInWindow } from '../ui/dom.js';
import { bindSoundButton } from '../ui/soundButton.js';
import { onBusy } from './engine.js';
import { store, coachOn, endRetry } from './table.js';
import { poker } from './poker.js';
import { blackjack } from './blackjack.js';

const GAMES = { poker, blackjack };
const started = new Set();
let game = '', busy = true;

/** The top bar: which game's engine this is, and whether it is working. */
function drawStatus() {
  const { engine } = GAMES[game];
  $('engineTag').textContent = `Powered by ${engine}`;
  $('engineTag').href = `engine.html#${engine.toLowerCase()}`;
  $('engineStatus').dataset.state = busy ? 'busy' : 'ready';
  $('engineStatusText').textContent = `${engine} ${busy ? 'thinking' : 'ready'}`;
}

function open() {
  const next = GAMES[location.hash.slice(1)] ? location.hash.slice(1) : 'poker';
  if (next === game) return;
  endRetry();
  game = next;
  for (const el of document.querySelectorAll('[data-game]')) el.hidden = el.dataset.game !== game;
  for (const a of document.querySelectorAll('.games a')) {
    if (a.hash === `#${game}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  $('panelTitle').textContent = GAMES[game].title;
  document.title = `${GAMES[game].title} · Double Check`;
  drawStatus();
  $('score').textContent = '';
  scrollTo(0, 0);
  const name = game;
  if (!started.has(name)) { started.add(name); GAMES[name].start(() => game === name); } else GAMES[name].show();
}

function bindCoach() {
  const btn = $('coachBtn');
  const draw = () => { btn.textContent = coachOn() ? 'Coach on' : 'Coach off'; btn.setAttribute('aria-pressed', coachOn()); };
  btn.onclick = () => { store.set('coach', !coachOn()); draw(); GAMES[game].coachChanged(); };
  draw();
}

keepLayoutInWindow();
$('brandLogo').innerHTML = logoSvg(30);
$('headIcon').innerHTML = icon('best', 22);
$('favicon').href = svgUrl(logoSvg(32));
for (const el of document.querySelectorAll('[data-avatar]')) el.innerHTML = coachSvg(52);
initThemes($('themeBtn'), { onPieceSet: () => {} });
bindSoundButton();
bindCoach();
onBusy((on) => { busy = on; drawStatus(); });
for (const g of Object.values(GAMES)) g.bind();
addEventListener('hashchange', open);
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey && getSetting('shortcuts') !== 'off') $('soundBtn').click();
});
open();
