// art.js - the site's own drawings, all original SVG: playing cards and chips. The logo is art/logo.svg
// (art/icon.svg in browser tabs).
//
//   cardFace('Th')            the face of a card (a 100 x 140 drawing that fills its box)
//   chip('100')               a chip from above; chipFor(50) picks the colour for a value
//   chipsFor(1250)            up to five chips that add up to about that much

const RED = '#a3142a', BLACK = '#1a1214';

/** Suit shapes in a 100 x 100 box. */
export const SUIT_SHAPE = {
  h: '<path d="M50 92C20 65 6 48 6 30C6 15 17 6 29 6C38 6 46 11 50 20C54 11 62 6 71 6C83 6 94 15 94 30C94 48 80 65 50 92Z"/>',
  d: '<path d="M50 3C60 22 72 38 87 50C72 62 60 78 50 97C40 78 28 62 13 50C28 38 40 22 50 3Z"/>',
  s: '<path d="M50 4C62 24 94 42 94 64C94 77 84 85 73 85C65 85 57 81 53 74C54 84 58 92 67 96H33C42 92 46 84 47 74C43 81 35 85 27 85C16 85 6 77 6 64C6 42 38 24 50 4Z"/>',
  c: '<path d="M46 46h8c0 25 3 42 13 50H33c10-8 13-25 13-50z"/><circle cx="50" cy="25" r="21"/><circle cx="26" cy="57" r="21"/><circle cx="74" cy="57" r="21"/>',
};
const suit = (s, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 100})">${SUIT_SHAPE[s]}</g>`;

/** The face of a card, 'Th' style: the rank and suit, and the suit again, large. */
export function cardFace(code) {
  const [r, s] = code, rank = r === 'T' ? '10' : r;
  return `<svg viewBox="0 0 100 140" aria-hidden="true" fill="${s === 'h' || s === 'd' ? RED : BLACK}">`
    + `<text x="25" y="44" text-anchor="middle" font-family="Gloock,'Times New Roman',serif" font-size="47"${rank === '10' ? ' textLength="40" lengthAdjust="spacingAndGlyphs"' : ''}>${rank}</text>`
    + `${suit(s, 13, 52, 24)}${suit(s, 39, 77, 51)}</svg>`;
}

// ---- chips
const CHIP_COLORS = { 10: '#2b4a72', 20: '#1f5a42', 50: '#7f1629', 100: '#231b1d', 200: '#4f3164', 500: '#4f3164', 1000: '#8d6a34', 5000: '#5c0d1b' };
export const chipFor = (value) => CHIP_COLORS[value] || '#7f1629';

/** A chip seen from above; the label may be empty. */
export function chip(label = '', color = chipFor(label)) {
  return `<svg class="chip" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="${color}"/>`
    + '<circle cx="50" cy="50" r="42.5" fill="none" stroke="#efe5d3" stroke-width="13" pathLength="60" stroke-dasharray="3.4 6.6" stroke-dashoffset="1.7"/>'
    + '<circle cx="50" cy="50" r="33" fill="none" stroke="#efe5d3" stroke-opacity=".45" stroke-width="1.4"/>'
    + `<text x="50" y="60" text-anchor="middle" font-family="Gloock,'Times New Roman',serif" font-size="${String(label).length > 2 ? 27 : 32}" fill="#f5ede2">${label}</text></svg>`;
}

/** A few unlabelled chips standing for an amount. */
export function chipsFor(amount, most = 5) {
  const out = [];
  let left = amount;
  for (const v of [5000, 1000, 500, 100, 50, 10]) while (left >= v && out.length < most) { out.push(v); left -= v; }
  return out.map((v) => chip('', chipFor(v))).join('');
}
