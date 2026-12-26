// Tarayıcısız duman testi: DOM / canvas / Phaser taklitleriyle main.js'i yükler, her ekranı çizer, 4 salonda tam oyun oynar.
// Amaç çalışma anı hatalarını (tanımsız değişken vb.) yakalamak. Kullanım: node tools/smoke.mjs
import { readFileSync } from 'node:fs';
const noop = () => {};
const grad = { addColorStop: noop };
const ctx = new Proxy(
  {},
  {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return () => ({ width: 10 });
      return noop;
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  },
);
const mkCanvas = () => ({ width: 1, height: 1, getContext: () => ctx, style: {} });
const store = new Map();
const H = 1440;
const canvas = { ...mkCanvas(), getBoundingClientRect: () => ({ left: 0, top: 0, width: 720, height: H }), setPointerCapture: noop, addEventListener: noop };
Object.assign(globalThis, {
  window: globalThis,
  innerWidth: 400,
  innerHeight: 800,
  addEventListener: noop,
  localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
  document: {
    createElement: () => mkCanvas(),
    getElementById: () => ({ style: {}, remove: noop }),
    documentElement: { style: { setProperty: noop }, lang: '' },
    body: { classList: { add: noop, toggle: noop } },
    fonts: { load: () => Promise.resolve(), ready: Promise.resolve() },
    addEventListener: noop,
  },
  AudioContext: class {
    constructor() {
      const node = () => ({ connect: noop, gain: { value: 0, setTargetAtTime: noop }, playbackRate: { value: 1, setTargetAtTime: noop }, start: noop });
      Object.assign(this, { createGain: node, createBufferSource: node, destination: {}, state: 'running', resume: noop, suspend: noop, currentTime: 0, decodeAudioData: () => Promise.reject() });
    }
  },
  fetch: () => Promise.reject(new Error('yok')),
});
Object.defineProperty(globalThis, 'navigator', { value: { languages: ['tr'], vibrate: noop }, configurable: true });
const frames = JSON.parse(readFileSync(new URL('../assets/atlas.json', import.meta.url)));
let tick;
globalThis.Phaser = {
  CANVAS: 1,
  Scene: class {},
  Game: class {
    constructor(cfg) {
      const s = new cfg.scene();
      s.load = { image: noop, json: noop, on: noop };
      s.textures = { get: () => ({ getSourceImage: () => ({ width: 720, height: 1280 }) }) };
      s.cache = { json: { get: () => frames } };
      s.game = { canvas, events: { on: (e, fn) => (tick = fn) }, loop: { delta: 16 } };
      s.preload();
      s.create();
    }
  },
};
globalThis.setTimeout = (fn) => fn();
globalThis.setTimeout = (fn) => fn();
await import('../js/main.js');
await new Promise((r) => setImmediate(r));
await new Promise((r) => setImmediate(r));
const G = globalThis.__bowl;
const run = (n) => {
  for (let i = 0; i < n; i++) tick();
};
const click = (x, y) => {
  const e = { clientX: x, clientY: y, pointerId: 1, button: 0, preventDefault: noop, type: 'pointerup' };
  canvas.onpointerdown(e);
  canvas.onpointerup(e);
};
run(5);
click(360, H - 300 + 135); // dil
run(3);
click(205, H / 2 - 300); // English
run(3);
click(360, H - 300 + 25); // oyna -> salonlar
run(3);
if (G.mode !== 'venues') throw new Error('salon ekranı açılmadı: ' + G.mode);
let throws = 0,
  swipes = 0;
const scores = [];
for (let vi = 0; vi < 4; vi++) {
  G.startGame(vi);
  let guard = 0;
  while (G.mode === 'play') {
    const g = G.game;
    if (g.phase === 'ready') {
      if (throws % 3 === 0) {
        // parmakla kavisli kaydırma
        let y = H - 300,
          x = 360;
        canvas.onpointerdown({ clientX: x, clientY: y, pointerId: 2, button: 0, preventDefault: noop });
        for (let k = 1; k <= 8; k++) canvas.onpointermove({ clientX: x + k * k * 1.5, clientY: y - k * 40, pointerId: 2 });
        canvas.onpointerup({ clientX: x + 100, clientY: y - 330, pointerId: 2, type: 'pointerup' });
        if (g.phase !== 'roll') throw new Error('kaydırma atış yapmadı');
        if (!g.lastSpin) throw new Error('kavisli kaydırma falso vermedi');
        swipes++;
      } else G.throwBall((Math.random() - 0.5) * 0.03, 250 + Math.random() * 180, (Math.random() - 0.5) * 2);
      throws++;
    }
    if (throws === 5 && vi === 0) {
      g.meter = 3;
      run(1);
      G.eatSpinach();
      if (!g.superNext) throw new Error('ıspanak çalışmadı');
    }
    run(30);
    if (++guard > 5000) throw new Error('oyun bitmedi');
  }
  if (G.mode !== 'result') throw new Error('sonuç ekranı yok: ' + G.mode);
  scores.push(G.game.final);
  run(5);
}
// kötü atış teklifi (tekrarla)
G.startGame(0);
G.throwBall(0.06, 300, 0); // oluğa
while (G.game.phase !== 'ready') run(10);
if (!G.game.offer) throw new Error('oluk sonrası tekrar teklifi yok');
G.change('pause');
run(3);
G.change('menu');
run(3);
console.log('Duman testi geçti:', throws, 'atış (' + swipes + ' kaydırma), puanlar', scores.join(' / '));
