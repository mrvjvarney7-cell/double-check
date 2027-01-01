// worker.js - runs cards.wasm, the poker and blackjack engine, away from the page.
// In: {id, cmd, a}. Out: {id, view} or {id, err}.

let x;
const dec = new TextDecoder();
const view = (f = 'view') => { const n = x[f](); return JSON.parse(dec.decode(new Uint8Array(x.memory.buffer, x.view_ptr(), n))); };

async function run(cmd, a) {
  if (cmd === 'boot') {
    const m = await WebAssembly.instantiate(a.wasm, { env: { now: () => performance.now() } });
    x = m.instance.exports;
    return 1;
  }
  const seed = crypto.getRandomValues(new Uint32Array(2));
  if (cmd === 'bj_edge') return x.bj_edge();
  if (cmd.startsWith('bj_')) {
    if (cmd === 'bj_open') x.bj_open(a, seed[0], seed[1]);
    else if (x[cmd](a || 0) === 0) throw Error('that move is not allowed here');
    return view('bj_view');
  }
  if (cmd === 'init') {
    const bp = new Uint8Array(a.bp), p = x.alloc(bp.length);
    new Uint8Array(x.memory.buffer, p, bp.length).set(bp);
    if (!x.init(p, bp.length, seed[0], seed[1], a.turn, a.river)) throw Error('strategy file is damaged');
    return 1;
  }
  if (cmd === 'act') { if (!x.act(a.kind, a.to)) throw Error('that move is not allowed here'); } else x[cmd](a || 0);
  return view();
}

onmessage = async ({ data: { id, cmd, a } }) => {
  try { postMessage({ id, view: await run(cmd, a) }); } catch (e) { postMessage({ id, err: String(e.message || e) }); }
};
