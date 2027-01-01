// art.js - the casino's own drawings, all original SVG: playing cards, chips and the site's logo.
//
//   cardFace('Th')            the face of a card (a 100 x 140 drawing that fills its box)
//   chip('100')               a chip from above; chipFor(50) picks the colour for a value
//   chipsFor(1250)            up to five chips that add up to about that much
//   logoSvg(32)               the logo: a chip with a chessboard rim and a double tick

const RED = '#b0152b', BLACK = '#1d1416', GOLD = '#c8983f';

/** Suit shapes in a 100 x 100 box. */
export const SUIT_SHAPE = {
  h: '<path d="M50 92C20 65 6 48 6 30C6 15 17 6 29 6C38 6 46 11 50 20C54 11 62 6 71 6C83 6 94 15 94 30C94 48 80 65 50 92Z"/>',
  d: '<path d="M50 3C60 22 72 38 87 50C72 62 60 78 50 97C40 78 28 62 13 50C28 38 40 22 50 3Z"/>',
  s: '<path d="M50 4C62 24 94 42 94 64C94 77 84 85 73 85C65 85 57 81 53 74C54 84 58 92 67 96H33C42 92 46 84 47 74C43 81 35 85 27 85C16 85 6 77 6 64C6 42 38 24 50 4Z"/>',
  c: '<path d="M46 46h8c0 25 3 42 13 50H33c10-8 13-25 13-50z"/><circle cx="50" cy="25" r="21"/><circle cx="26" cy="57" r="21"/><circle cx="74" cy="57" r="21"/>',
};
const suit = (s, x, y, size, more = '') => `<g transform="translate(${x} ${y}) scale(${size / 100})"${more}>${SUIT_SHAPE[s]}</g>`;

// Each court card wears its own headgear over its suit: the king's closed crown, the queen's
// open one with pearls, the jack's feathered cap.
const HEADGEAR = {
  K: '<path d="M2 34L0 12C8 12 13 17 15 22C14 12 18 6 24 5C30 6 34 12 33 22C35 17 40 12 48 12L46 34Z"/><path d="M22-4h4v4h4v4h-4v4h-4V4h-4V0h4z"/><path d="M3 37h42v5H3z"/>',
  Q: '<path d="M4 34L0 12L13 23L24 6L35 23L48 12L44 34Z"/><circle cx="0" cy="9" r="3.4"/><circle cx="24" cy="2" r="3.8"/><circle cx="48" cy="9" r="3.4"/><path d="M4 37h40v5H4z"/>',
  J: '<path d="M4 34C4 17 14 11 26 11C38 11 45 20 45 34Z"/><path d="M33 13C32 3 39-4 50-5C51 6 45 15 35 17Z"/><path d="M0 37h49v5H0z"/>',
};

/** The face of a card, 'Th' style. */
export function cardFace(code) {
  const [r, s] = code, rank = r === 'T' ? '10' : r, ink = s === 'h' || s === 'd' ? RED : BLACK;
  const art = HEADGEAR[r]
    ? `<rect x="42.5" y="44.5" width="51" height="89" rx="5" fill="${GOLD}" fill-opacity=".1" stroke="${GOLD}" stroke-width="1.6"/>`
      + `<g transform="translate(48.5 58) scale(.81)" fill="${GOLD}" stroke="#7d5717" stroke-width="1.3" stroke-linejoin="round">${HEADGEAR[r]}</g>${suit(s, 50, 95, 36)}`
    : r === 'A' ? suit(s, 34, 68, 62) + suit(s, 34, 68, 62, ` fill="none" stroke="${GOLD}" stroke-width="3.2"`) : suit(s, 41, 79, 52);
  return `<svg viewBox="0 0 100 140" aria-hidden="true" fill="${ink}">`
    + `<text x="23" y="41" text-anchor="middle" font-family="'Times New Roman',Times,'Noto Serif',serif" font-size="46" font-weight="700"${rank === '10' ? ' textLength="38" lengthAdjust="spacingAndGlyphs"' : ''}>${rank}</text>`
    + `${suit(s, 10.5, 48, 25)}${art}</svg>`;
}

// ---- chips
const CHIP_COLORS = { 10: '#27589b', 20: '#1d7a4c', 50: '#b0152b', 100: '#241a1c', 200: '#6a3493', 500: '#6a3493', 1000: '#c07a1c', 5000: '#7c1420' };
export const chipFor = (value) => CHIP_COLORS[value] || '#b0152b';

/** A chip seen from above; the label may be empty. */
export function chip(label = '', color = chipFor(label)) {
  return `<svg class="chip" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="52" r="47" fill="#000" opacity=".35"/><circle cx="50" cy="49" r="47" fill="${color}"/>`
    + '<circle cx="50" cy="49" r="41.5" fill="none" stroke="#fff6e2" stroke-width="11" pathLength="48" stroke-dasharray="4 4" stroke-dashoffset="2"/>'
    + `<circle cx="50" cy="49" r="34" fill="${color}" stroke="#e7c577" stroke-width="2.4"/><circle cx="50" cy="49" r="28.5" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1.2" stroke-dasharray="3 3"/>`
    + `<path d="M8 40A43 43 0 0 1 92 40" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="5"/>`
    + `<text x="50" y="59" text-anchor="middle" font-family="'Times New Roman',Times,'Noto Serif',serif" font-size="${String(label).length > 2 ? 27 : 31}" font-weight="700" fill="#fff6e2">${label}</text></svg>`;
}

/** A few unlabelled chips standing for an amount. */
export function chipsFor(amount, most = 5) {
  const out = [];
  let left = amount;
  for (const v of [5000, 1000, 500, 100, 50, 10]) while (left >= v && out.length < most) { out.push(v); left -= v; }
  return out.map((v) => chip('', chipFor(v))).join('');
}

// ---- the logo
let n = 0;
/** A casino chip (poker, blackjack) whose edge is a chessboard, with a double tick for the name. */
export function logoSvg(size = 32) {
  const id = `dc${++n}`;
  const ring = (r, turn) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="#fbeecb" stroke-width="6.4" pathLength="32" stroke-dasharray="1 1" stroke-dashoffset="${turn}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">`
    + `<defs><radialGradient id="${id}r" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#c81e36"/><stop offset="1" stop-color="#6d0a18"/></radialGradient>`
    + `<linearGradient id="${id}g" x2=".4" y2="1"><stop offset="0" stop-color="#fff0bd"/><stop offset=".55" stop-color="#e3b04e"/><stop offset="1" stop-color="#b57a22"/></linearGradient></defs>`
    + `<circle cx="50" cy="50" r="49.5" fill="url(#${id}g)"/><circle cx="50" cy="50" r="46.5" fill="#3a070f"/>${ring(43, 0)}${ring(36.6, 1)}`
    + `<circle cx="50" cy="50" r="33.4" fill="url(#${id}r)" stroke="url(#${id}g)" stroke-width="2.4"/>`
    + `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M27 52l11 11 20-25M46 58l6 5.5 21-25" stroke="#3a070f" stroke-width="11" opacity=".55"/>`
    + `<path d="M27 51l11 11 20-25M46.500 57l5.500 5 21-25" stroke="url(#${id}g)" stroke-width="7"/></g></svg>`;
}
