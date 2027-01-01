// music.js - the lounge music: three pieces made for this site (tools/music.py), shuffled.
//
//   bindMusicButton(btn)   the switch; music is off until the visitor asks for it
//   holdMusic(true)        silence while Rookie presents RookieTV, holdMusic(false) afterwards
//
// Nothing is downloaded until it plays. Every page is a document of its own, so the piece, the place in it and what is left of
// the shuffle are kept in session storage, and the next page carries on from there.

import { getSetting, setSettings, reloadSettings } from './settings.js';

export const TRACKS = [['house-lights', 'House Lights'], ['quiet-move', 'Quiet Move'], ['last-hand', 'Last Hand']];
export const MUSIC_KEY = 'double-check-music';      // named in privacy.html
const VOLUME = 0.6, REST = 2500;                   // under the game sounds; the quiet between two pieces, in ms

let audio = null, track = 0, start = 0, queue = [], held = false, away = false, draw = () => {}, timer = 0;
const isOn = () => getSetting('music') === 'on';
// One player at a time, however many tabs are open; switching it off switches it off everywhere.
const others = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(MUSIC_KEY);

function recall() {
  try {
    const { t, at, next } = JSON.parse(sessionStorage.getItem(MUSIC_KEY)) || {};
    if (TRACKS[t]) { queue = Array.isArray(next) ? next.filter((n) => TRACKS[n]) : []; return [t, at > 0 ? at : 0]; }
  } catch { /* private mode, or not ours */ }
  return [nextTrack(), 0];
}

/** The pieces in a random order, never starting with the one just heard. */
export function shuffled(last = -1, random = Math.random) {
  const order = TRACKS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (order[0] === last) order.push(order.shift());
  return order;
}
/** Every piece is heard once before any comes round again. */
function nextTrack(last) {
  if (!queue.length) queue = shuffled(last);
  return queue.shift();
}

function remember() {
  if (!audio) return;
  try { sessionStorage.setItem(MUSIC_KEY, JSON.stringify({ t: track, next: queue, at: Math.round((audio.readyState ? audio.currentTime : start) * 10) / 10 })); } catch { /* private mode */ }
}

function load(t, at = 0) {
  track = t; start = at;
  audio.src = new URL(`../../music/${TRACKS[t][0]}.mp3`, import.meta.url).href;
  if (at) audio.addEventListener('loadedmetadata', () => { audio.currentTime = at; }, { once: true });
  if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: TRACKS[t][1], artist: 'Double Check' });
  draw();
}

function fadeIn() {
  const from = performance.now();
  const step = (now) => {
    audio.volume = VOLUME * Math.max(0, Math.min(1, (now - from) / 900));
    if (now - from < 900 && !audio.paused) requestAnimationFrame(step); else audio.volume = VOLUME;
  };
  audio.volume = 0;
  requestAnimationFrame(step);
}

function make() {
  audio = new Audio();
  let last = 0;
  audio.addEventListener('timeupdate', () => { if (Math.abs(audio.currentTime - last) > 2) { last = audio.currentTime; remember(); } });
  audio.addEventListener('ended', () => {
    load(nextTrack(track));
    remember();
    timer = setTimeout(sync, REST);
  });
  load(...recall());
}

/** Play or pause, whichever the switch, the show and the tab call for. */
function sync() {
  clearTimeout(timer);
  const play = isOn() && !held && !away && !document.hidden;
  if (!play) { if (audio && !audio.paused) { audio.pause(); remember(); } return; }
  if (!audio) make();
  if (!audio.paused) return;
  fadeIn();
  audio.play().then(() => others?.postMessage('playing'), (e) => {
    // A browser may want a tap on the page first. Any other failure: try again at the next one.
    if (e.name !== 'AbortError') for (const ev of ['pointerup', 'keydown']) addEventListener(ev, sync, { once: true });
  });
}

export function holdMusic(on) { held = on; sync(); }

export function bindMusicButton(btn) {
  draw = () => {
    const label = isOn() ? audio ? `Music on: ${TRACKS[track][1]}` : 'Music on' : 'Music off';
    btn.setAttribute('aria-pressed', isOn());
    btn.title = label;
  };
  btn.addEventListener('click', () => {
    setSettings({ music: isOn() ? 'off' : 'on' });
    away = false;
    draw(); sync();
    if (!isOn()) others?.postMessage('off');
  });
  draw(); sync();
}

others?.addEventListener('message', ({ data }) => {
  if (data === 'off') { reloadSettings(); setSettings({ music: 'off' }); } else away = true;
  draw(); sync();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) away = false; sync(); });
addEventListener('pagehide', remember);
// Back and Forward can bring a page back as it was: see what has changed since.
addEventListener('pageshow', (e) => { if (e.persisted) { reloadSettings(); if (audio) load(...recall()); draw(); sync(); } });
