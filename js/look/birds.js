// birds.js - the three engines' birds (original SVG): Rookie the rook (chess), Magpie (poker), Jackdaw (blackjack).
//
//   birdSvg('magpie', 52)         head and shoulders in a round frame, with the reaction faces
//   birdFigure('jackdaw')         the whole bird, for the engines page
//   fillBirds(root)               draws into every [data-avatar="rook"] and [data-bird="rook"]
//
// One drawing in a 210 x 215 box, facing right, feet at y 198, with each species' own marks: the rook's bare pale
// face and long bill, the magpie's white belly, blue wing and long tail, the jackdaw's silver nape, pale eye and short bill.
// A portrait also carries each reaction's eyes, brows, beak and crown, hidden until
// reactions.js puts a react-<class> class on .coach-id (app.css shows the right ones).

const BROW = (colour, d) => `<path d="${d}" stroke="${colour}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;

const BIRDS = {
  rook: {
    black: '#26242e', beak: '#9a96a3', jaw: '#7a7684', shine: '#b4b0bc', brow: '#4a4560', eye: '#fff', pupil: 7.5, bill: [1, 1], tuft: true,
    breast: '#35323f', wing: ['#3b3166', '#22202c'], edge: '#5d5390', quill: '#544b7a', legs: '#8b8794', back: '#d8c6a8',
    tail: '<path d="M60 146L14 170L26 157L8 158L24 147L6 140L58 128Z" fill="#1c1b22"/>',
    face: '<path d="M138 57C150 51 165 57 167 72C169 86 159 96 146 94C135 92 131 66 138 57Z" fill="#cfcbd6"/>',
    cheek: '<ellipse cx="146" cy="88" rx="6" ry="3.4" fill="#e88aa0" opacity=".6"/>',
  },
  magpie: {
    black: '#191a21', beak: '#3b3c47', jaw: '#2b2c35', shine: '#6a6c7c', brow: '#565b78', eye: '#fff', pupil: 7.5, bill: [.84, 1.05],
    breast: '#23252f', wing: ['#2f7fc4', '#12306a'], edge: '#5aa3dc', quill: '#7fbce8', legs: '#4a4b57', back: '#b3c7b4',
    tail: '<path d="M66 134L-44 178L-52 192L-36 196L72 160Z" fill="#12483f"/><path d="M66 142L-42 186M70 150L-36 192" stroke="#2f8a74" stroke-width="2.5" stroke-linecap="round"/>',
    belly: '<path d="M52 138C72 128 122 128 149 138C144 162 122 180 94 178C68 176 54 160 52 138Z" fill="#f6f2ea"/>',
    shoulder: '<path d="M68 112C82 99 105 99 117 110C106 119 84 122 65 121Z" fill="#f6f2ea"/>',
  },
  jackdaw: {
    black: '#23242d', beak: '#3a3b46', jaw: '#2b2c35', shine: '#6b6d7b', brow: '#5d6072', eye: '#d5e8f1', pupil: 5, bill: [.66, .95],
    breast: '#3b3d49', wing: ['#454a63', '#20222c'], edge: '#6a7091', quill: '#5b6180', legs: '#4a4b57', back: '#d6b3a8', size: .9,
    tail: '<path d="M60 146L18 166L14 152L58 128Z" fill="#1a1b22"/>',
    face: '<path d="M88 47C77 62 77 92 90 105C104 115 128 114 141 104C130 98 117 90 112 77C107 62 102 48 88 47Z" fill="#a3a6b3"/>'
      + '<path d="M92 62C88 76 91 90 101 99M103 74C105 86 112 95 122 101" stroke="#c6c8d2" stroke-width="3" fill="none" stroke-linecap="round"/>',
  },
};

function star4(cx, cy, r, fill) {
  const k = r * 0.32;
  return `<path d="M${cx} ${cy - r}L${cx + k} ${cy - k}L${cx + r} ${cy}L${cx + k} ${cy + k}L${cx} ${cy + r}`
    + `L${cx - k} ${cy + k}L${cx - r} ${cy}L${cx - k} ${cy - k}Z" fill="${fill}"/>`;
}

// variants: [part, show-in (react classes, or '' for the default), markup]
const DEFAULT_HIDE = { eye: 'brilliant great mistake blunder', brow: 'brilliant great mistake blunder',
  beak: 'brilliant mistake blunder', tuft: 'blunder' };
const variants = ({ black, beak, jaw, shine, brow, eye, pupil, tuft }) => [
  ['tuft', '', !tuft ? '' : `<path d="M98 40C95 24 108 15 116 28C118 13 134 11 135 29C141 21 152 27 147 41Z" fill="${black}"/>`],
  ['tuft', 'blunder', `<path d="M96 42L90 12L107 30L113 4L124 29L138 7L139 33L154 22L147 44Z" fill="${black}"/>`],
  ['beak', '', `<path d="M156 64L196 80L158 84Z" fill="${beak}"/><path class="rk-jaw" d="M158 84L190 82L156 92Z" fill="${jaw}"/>`
    + `<path d="M162 70L188 79" stroke="${shine}" stroke-width="2" stroke-linecap="round"/>`],
  ['beak', 'brilliant', `<path d="M158 82L192 76L186 95L157 88Z" fill="#7a2a3c"/>`
    + `<path d="M156 62L196 72L158 82Z" fill="${beak}"/><path d="M158 87L188 95L155 97Z" fill="${jaw}"/>`],
  ['beak', 'mistake', `<path d="M158 83L188 85L157 90Z" fill="#7a2a3c"/>`
    + `<path d="M156 64L196 80L158 84Z" fill="${beak}"/><path d="M158 88L188 88L156 95Z" fill="${jaw}"/>`],
  ['beak', 'blunder', `<path d="M158 76L194 62L182 108L158 90Z" fill="#6b1f2a"/>`
    + `<path d="M156 58L194 60L158 78Z" fill="${beak}"/><path d="M158 88L182 110L151 98Z" fill="${jaw}"/>`],
  ['eye', '', `<circle cx="128" cy="64" r="14" fill="${eye}"/><g class="rk-pupil"><circle cx="131" cy="65" r="${pupil}" fill="#141312"/>`
    + '<circle cx="134.2" cy="61" r="2.6" fill="#fff"/></g>'],
  ['eye', 'brilliant', '<circle cx="128" cy="64" r="14" fill="#fff"/>' + star4(128, 64, 11, '#26c2a3')
    + '<circle cx="133" cy="59" r="2.2" fill="#fff"/>'],
  ['eye', 'great', '<path d="M116 67C120 56 136 56 140 67" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>'],
  ['eye', 'mistake', `<circle cx="128" cy="64" r="14" fill="${eye}"/><circle cx="124" cy="69" r="${pupil - .5}" fill="#141312"/>`
    + `<circle cx="126.5" cy="66" r="2.2" fill="#fff"/><path d="M112 60C116 49 140 49 144 60Z" fill="${black}"/>`],
  ['eye', 'blunder', `<circle cx="128" cy="62" r="17" fill="${eye}"/><circle cx="130" cy="63" r="3.4" fill="#141312"/>`],
  ['brow', '', BROW(brow, 'M112 46C120 41 132 41 140 47')],
  ['brow', 'brilliant', BROW(brow, 'M112 41C120 35 132 35 140 41')],
  ['brow', 'great', BROW(brow, 'M112 45C121 41 132 42 140 48')],
  ['brow', 'mistake', BROW(brow, 'M112 52C122 50 132 44 139 37')],
  ['brow', 'blunder', BROW(brow, 'M108 34C117 26 131 26 142 33')],
];

function part(drawn, name, withReactions) {
  return drawn.filter(([p, on]) => p === name && (withReactions || !on)).map(([, on, svg]) => {
    if (!withReactions) return svg;
    const cls = on ? `rk-alt rk-show-${on}` : (DEFAULT_HIDE[name] || '').split(' ').filter(Boolean).map((c) => `rk-hide-${c}`).join(' ');
    return `<g class="${cls}">${svg}</g>`;
  }).join('');
}

/** A bird's drawing (inside a 0 0 210 215 box; the magpie's tail reaches out to -52). id: unique suffix for the gradient. */
export function birdDrawing(kind, id, withReactions = false) {
  const b = BIRDS[kind], drawn = variants(b), [bx, by] = b.bill;
  const extras = withReactions
    ? '<g class="rk-alt rk-show-mistake rk-drop"><path d="M96 24C96 24 87 36 87 41A9 9 0 0 0 105 41C105 36 96 24 96 24Z" fill="#7cc4f0"/></g>'
      + '<g class="rk-alt rk-show-blunder">'
      + [[40, 96, -34, -40, 0], [150, 130, 38, -30, 120], [60, 70, -20, -56, 240]].map(([x, y, dx, dy, d]) =>
        `<path class="rk-feather" style="--dx:${dx}px;--dy:${dy}px;animation-delay:${d}ms" d="M${x} ${y}c6-8 16-10 22-8c-4 6-12 12-22 8z" fill="${b.edge}"/>`).join('')
      + '</g>'
    : '';
  return `<defs><linearGradient id="rkSheen${id}" x1="0" y1="0" x2="1" y2="1">`
    + `<stop offset="0" stop-color="${b.wing[0]}"/><stop offset="1" stop-color="${b.wing[1]}"/></linearGradient></defs>`
    + `<g class="rk-bird">`
    + b.tail
    + `<path d="M50 128C48 94 74 74 106 76C140 78 154 104 150 132C146 162 122 180 94 178C66 176 52 158 50 128Z" fill="${b.black}"/>`
    + `<path d="M112 92C134 98 146 120 141 141C137 158 125 168 113 170C127 150 129 118 112 92Z" fill="${b.breast}"/>`
    + (b.belly || '')
    + `<g stroke="${b.legs}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M92 180V197M108 180V197"/>`
    + `<path d="M80 198H100M98 198H120M92 197L86 190M108 197L114 190"/></g>`
    + `<path d="M76 160L80 184L86 177L90 188L96 179L101 189L106 178L112 186L120 160Q98 148 76 160Z" fill="${b.black}"/>`
    + `<g class="rk-wing"><path d="M64 112C80 97 107 98 119 110C127 121 118 139 100 149C86 157 66 161 42 161C51 150 56 133 64 112Z" `
    + `fill="url(#rkSheen${id})" stroke="${b.edge}" stroke-width="2.5" stroke-linejoin="round"/>`
    + `<path d="M54 153C71 151 88 146 101 138M61 140C78 138 94 133 109 123M70 126C85 124 99 119 113 113" `
    + `stroke="${b.quill}" stroke-width="2.5" fill="none" stroke-linecap="round"/>${b.shoulder || ''}</g>`
    + `<g class="rk-head"><g class="rk-tuft">${part(drawn, 'tuft', withReactions)}</g>`
    + `<circle cx="120" cy="70" r="40" fill="${b.black}"/>`
    + `<path d="M94 56C100 42 114 35 128 36" stroke="${b.brow}" stroke-width="4" fill="none" stroke-linecap="round"/>`
    + (b.face || '')
    + `<g transform="translate(${157 - 157 * bx} ${78 - 78 * by}) scale(${bx} ${by})">${part(drawn, 'beak', withReactions)}</g>${b.cheek || ''}`
    + `<g class="rk-eye">${part(drawn, 'eye', withReactions)}</g>${part(drawn, 'brow', withReactions)}</g>`
    + extras + `</g>`;
}

let svgN = 0;

/** Head and shoulders in a round frame, with the reaction faces. */
export function birdSvg(kind, size = 56) {
  const n = ++svgN, { back } = BIRDS[kind];
  return `<svg width="${size}" height="${size}" viewBox="36 8 160 160" aria-hidden="true">`
    + `<defs><clipPath id="birdClip${n}"><circle cx="116" cy="88" r="80"/></clipPath></defs>`
    + `<g clip-path="url(#birdClip${n})">`
    + `<rect class="rk-rim" x="36" y="8" width="160" height="160" fill="${back}"/>`
    + `<circle class="rk-bg" cx="116" cy="88" r="80" fill="${back}"/>`
    + birdDrawing(kind, `C${n}`, true)
    + `</g></svg>`;
}

/** The whole bird, standing. All three stand on one line, the jackdaw a little smaller. */
export function birdFigure(kind) {
  const k = BIRDS[kind].size || 1;
  return `<svg viewBox="-56 0 266 204" aria-hidden="true"><g transform="translate(${100 - 100 * k} ${200 - 200 * k}) scale(${k})">${birdDrawing(kind, `F${++svgN}`)}</g></svg>`;
}

export function fillBirds(root = document) {
  for (const el of root.querySelectorAll('[data-avatar]')) el.innerHTML = birdSvg(el.dataset.avatar, 52);
  for (const el of root.querySelectorAll('[data-bird]')) { el.innerHTML = birdFigure(el.dataset.bird); el.style.background = BIRDS[el.dataset.bird].back; }
}
