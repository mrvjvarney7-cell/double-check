// home.js - the front door: three tiles, each a small drawing of its table.

import { cardFace, chipFor, logoSvg } from './look/art.js';
import { coachSvg, svgUrl } from './look/icons.js';
import { applyAppTheme } from './look/themes.js';

const $ = (id) => document.getElementById(id);

/** A card lying on the table: x, y is the middle of its bottom edge. */
const card = (code, x, y, turn, w = 92) => `<g transform="translate(${x} ${y}) rotate(${turn}) translate(${-w / 2} ${-w * 1.4})">`
  + `<rect x="2" y="5" width="${w}" height="${w * 1.4}" rx="${w * 0.08}" opacity=".35"/><rect width="${w}" height="${w * 1.4}" rx="${w * 0.08}" fill="#fffaf0" stroke="#d8c8a6" stroke-width=".8"/>`
  + cardFace(code).replace('<svg ', `<svg width="${w}" height="${w * 1.4}" `) + '</g>';

/** A stack of chips seen from the side; x, y is the middle of its foot. */
function stack(x, y, chips, r = 27) {
  const h = 8.5, ry = r * 0.36;
  const side = chips.map((v, i) => {
    const top = y - (i + 1) * h, edge = (dy) => `M${x - r} ${top + dy}a${r} ${ry} 0 0 0 ${2 * r} 0`;
    return `<path d="${edge(0)}v${h}a${r} ${ry} 0 0 1 ${-2 * r} 0z" fill="${chipFor(v)}"/>`
      + `<path d="${edge(h / 2)}" fill="none" stroke="#fff6e2" stroke-width="${h - 1.2}" stroke-dasharray="9 11" stroke-dashoffset="${(i * 7) % 20}"/><path d="${edge(h)}" fill="none" stroke="#000" stroke-opacity=".4"/>`;
  }).join('');
  const top = y - chips.length * h, c = chipFor(chips[chips.length - 1]);
  return `<ellipse cx="${x + 5}" cy="${y + 5}" rx="${r + 3}" ry="${ry + 2}" opacity=".35"/>${side}<ellipse cx="${x}" cy="${top}" rx="${r}" ry="${ry}" fill="${c}"/>`
    + `<ellipse cx="${x}" cy="${top}" rx="${r - 3.500}" ry="${ry - 1.400}" fill="none" stroke="#fff6e2" stroke-width="5" stroke-dasharray="9 10"/><ellipse cx="${x}" cy="${top}" rx="${r * 0.68}" ry="${ry * 0.66}" fill="${c}" stroke="#e7c577" stroke-width="1.3"/>`;
}

const PIECES = {
  king: '<path d="M46 2h8v9h9v8h-9v10h-8V19h-9v-8h9z"/><path d="M27 36C35 27 65 27 73 36L65 68H35Z"/><path d="M41 78C43 110 37 136 29 157H71C63 136 57 110 59 78Z"/><rect x="31" y="66" width="38" height="7" rx="3.500"/><rect x="35" y="73" width="30" height="7" rx="3.500"/>',
  pawn: '<circle cx="50" cy="80" r="17"/><path d="M42 98C43 122 38 142 31 157H69C62 142 57 122 58 98Z"/><rect x="33" y="93" width="34" height="7" rx="3.500"/>',
};
/** A turned chess piece; x, y is the middle of its foot. */
const piece = (kind, x, y, h, color) => `<g transform="translate(${x} ${y}) scale(${h / 196}) translate(-50 -194)"><ellipse cx="62" cy="190" rx="52" ry="11" opacity=".4"/>`
  + `<g fill="url(#${color})" stroke="${color === 'ivory' ? '#6e5426' : '#120304'}" stroke-width="1.600">${PIECES[kind]}<path d="M19 185c0-13 7-20 15-20h32c8 0 15 7 15 20z"/><rect x="24" y="155" width="52" height="10" rx="5"/><rect x="13" y="182" width="74" height="12" rx="6"/></g></g>`;

function chessboard() {
  const at = (u, v) => { const z = 1 + v * 0.155; return `${(200 + (u - 4) * 76 / z).toFixed(1)} ${(126 + 210 / z).toFixed(1)}`; };
  let out = '';
  for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) out += `<path d="M${at(u, v)}L${at(u + 1, v)}L${at(u + 1, v + 1)}L${at(u, v + 1)}Z" fill="${(u + v) % 2 ? '#f0dfc2' : '#8d372f'}"/>`;
  return `<path d="M${at(-0.4, -0.35)}L${at(8.4, -0.35)}L${at(8.4, 8.5)}L${at(-0.4, 8.5)}Z" fill="#3b130d" stroke="#c8983f" stroke-width="2"/>${out}`;
}

const scene = (body, glow) => '<svg viewBox="0 0 400 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>'
  + '<linearGradient id="ivory"><stop offset="0" stop-color="#c9b07c"/><stop offset=".35" stop-color="#fffaf0"/><stop offset=".65" stop-color="#ead9b2"/><stop offset="1" stop-color="#8d7241"/></linearGradient>'
  + '<linearGradient id="ebony"><stop offset="0" stop-color="#2a0c0e"/><stop offset=".33" stop-color="#8a3a3a"/><stop offset=".6" stop-color="#3a1113"/><stop offset="1" stop-color="#140405"/></linearGradient></defs>'
  + `<rect width="400" height="340" fill="${glow}"/>${body}</svg>`;

const ART = {
  chess: () => scene(chessboard() + piece('pawn', 92, 222, 112, 'ebony') + piece('pawn', 150, 200, 96, 'ebony') + piece('king', 306, 226, 176, 'ebony') + piece('king', 206, 306, 254, 'ivory') + piece('pawn', 96, 312, 136, 'ivory'), '#2b0a0c'),
  poker: () => scene('<ellipse cx="200" cy="170" rx="262" ry="186" fill="none" stroke="#e7c577" stroke-opacity=".4" stroke-width="2"/>'
    + ['Ts', 'Js', 'Qs', 'Ks', 'As'].map((c, i) => card(c, 200 + (i - 2) * 24, 262 + Math.abs(i - 2) * 5, (i - 2) * 13, 104)).join('')
    + stack(52, 292, [100, 100, 50, 50, 100, 50, 50]) + stack(106, 316, [20, 20, 20, 10]) + stack(346, 296, [1000, 1000, 100, 100, 1000]) + stack(294, 318, [50, 50]), 'none'),
  blackjack: () => scene('<path id="arc" d="M-10 62Q200 150 410 62" fill="none"/><path d="M-10 30Q200 118 410 30M-10 76Q200 164 410 76" fill="none" stroke="#e7c577" stroke-opacity=".5" stroke-width="1.600"/>'
    + '<text font-family="\'Times New Roman\',Times,serif" font-size="25" font-weight="700" letter-spacing="2.500" fill="#f0d493" text-anchor="middle"><textPath href="#arc" startOffset="50%">BLACKJACK PAYS 3 TO 2</textPath></text>'
    + card('Js', 152, 302, -10, 112) + card('Ah', 250, 306, 8, 112)
    + stack(58, 306, [50, 50, 100, 50, 20]) + stack(346, 302, [100, 200, 100, 200, 100, 100, 200]) + stack(332, 326, [10, 10]), 'none'),
};

applyAppTheme();
$('brandLogo').innerHTML = logoSvg(34);
$('favicon').href = svgUrl(logoSvg(32));
$('rookie').innerHTML = coachSvg(52);
for (const el of document.querySelectorAll('[data-art]')) el.innerHTML = ART[el.dataset.art]();
