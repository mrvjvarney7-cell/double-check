// engine.js - the page's side of the card engine: starts the worker and loads its files.
//
//   await boot();                     the engine itself (0.3 MB)
//   await loadPoker(onProgress);      poker's trained strategy (7.6 MB), only when poker is opened
//   const view = await call('deal', seat);
//   onBusy(fn)                        fn(true | false) as the engine starts and stops working

const STRATEGY_BYTES = 7.7e6;      // roughly, for the progress bar

const calls = new Map();
let worker = null, lastId = 0, booted = null, busyFn = () => {};

export const onBusy = (fn) => { busyFn = fn; };

export function call(cmd, a) {
  return new Promise((ok, no) => {
    calls.set(++lastId, [ok, no]);
    busyFn(true);
    worker.postMessage({ id: lastId, cmd, a });
  });
}

function reply({ data: { id, view, err } }) {
  const [ok, no] = calls.get(id);
  calls.delete(id);
  if (!calls.size) busyFn(false);
  if (err) no(Error(err)); else ok(view);
}

async function load(url, onBytes = () => {}) {
  const r = await fetch(url);
  if (!r.ok) throw Error(`couldn't download part of the game (${r.status})`);
  const reader = r.body.getReader(), parts = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(parts);
    parts.push(value);
    onBytes(value.length);
  }
}

export function boot() {
  booted ||= (async () => {
    worker = new Worker(new URL('./worker.js', import.meta.url));
    worker.onmessage = reply;
    worker.onerror = () => { for (const [, no] of calls.values()) no(Error('the engine stopped')); calls.clear(); busyFn(false); };
    const wasm = await (await load(new URL('./cards.wasm', import.meta.url))).arrayBuffer();
    await call('boot', { wasm });
  })();
  return booted;
}

export async function loadPoker(onProgress) {
  let got = 0;
  const [zip] = await Promise.all([
    load(new URL('../../data/poker.bin', import.meta.url), (n) => { got += n; onProgress(Math.min(1, got / STRATEGY_BYTES)); }),
    boot(),
  ]);
  const bp = await new Response(zip.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  await call('init', { bp, turn: 4000, river: 900 });
}
