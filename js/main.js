// Popeye Bowl: sahne, akış, kontroller (kaydırarak atış + falso), kamera, arayüz.
import { C } from './config.js';
import { VENUES, swayAt, starsFor } from './venues.js';
import { newPins, newBall, newThrow, step, standing, isSplit, STEP, HEAD_Z } from './physics.js';
import { score, position, finalScore } from './score.js';
import { View, SKINS, SKIN_NEED, THEMES } from './view.js';
import { platform } from './platform.js';
import { LANGUAGES } from './languages.js';
import { t, lang, rtl, select, CALL } from './i18n.js';
import { read, save } from './save.js';
import { ads } from './ads.js';
import { audio } from './audio.js';

platform.applyBodyClass();
const web = !platform.isNativeApp();
const W = C.width;
// Ekran yüksekliği cihaz oranına göre (kenarda boşluk yerine sahne uzar)
const Hs = (() => {
  const a = innerHeight / innerWidth;
  return a > 1 ? Math.round(Math.min(1640, Math.max(1080, W * a))) : C.height;
})();
document.documentElement.style.setProperty('--ar', String(Hs / W));

let mode = 'menu',
  v,
  cover,
  canvas,
  clock = 0,
  acc = 0,
  lowTime = 0,
  error = 0,
  game = null;
const buttons = [];
const keys = new Set();
// kayıtlar
let unlocked = +read('unlocked', 1);
const bests = JSON.parse(read('bests', '{}'));
const stars = JSON.parse(read('stars', '{}'));
let skin = +read('skin', 0);
let tutorial = read('tut', '0') !== '1';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const totalStars = () => Object.values(stars).reduce((a, b) => a + b, 0);
function change(m) {
  mode = m;
  buttons.length = 0;
  gesture = null;
  error = 0;
}
// ---------- oyun akışı ----------
function startGame(vi) {
  const V = VENUES[vi];
  game = {
    vi,
    V,
    rolls: [],
    pins: newPins(),
    ball: newBall(0, 0, 0, 0),
    ballVisible: true,
    x0: 0,
    phase: 'ready',
    timer: 0,
    meter: 0,
    superNext: false,
    superBall: false,
    adSpin: false,
    redoUsed: false,
    offer: 0,
    streak: 0,
    strikes: 0,
    spares: 0,
    tilt: 0,
    sweep: 0,
    camZ: -8,
    camX: 0,
    pop: { state: 'idle', until: 0 },
    keyAngle: 0,
    keySpin: 0,
    newBest: false,
    seed: (Math.random() * 1e9) | 0,
    swayShown: false,
  };
  game.ball.z = -6;
  audio.venue(V.music);
  change('play');
}
function pose(state, sec = 1.6) {
  game.pop = { state, until: clock + sec };
}
function label(txt, col = '#fff6b0', size = 64, y = Hs * 0.36) {
  v.add('label', W / 2, y, 0, -30, 1.8, [txt, col, size]);
}
function physVenue(g) {
  const t0 = clock;
  return { oil: g.V.oil, hook: g.V.hook, sway: g.V.sway ? (tt) => swayAt(g.V, t0 + tt) : null };
}
function snapshot(g) {
  return {
    rolls: [...g.rolls],
    pins: g.pins.map((p) => ({ ...p })),
    meter: g.meter,
    superNext: g.superNext,
    streak: g.streak,
    strikes: g.strikes,
    spares: g.spares,
    x0: g.x0,
  };
}
function throwBall(angle, speed, spin) {
  const g = game;
  if (g.phase !== 'ready') return;
  g.snap = snapshot(g);
  g.before = standing(g.pins).length;
  g.superBall = g.superNext;
  g.superNext = false;
  if (g.superBall) {
    speed += 70;
    audio.play('super');
  }
  g.ball = newBall(g.x0, speed, angle, spin, { super: g.superBall });
  g.T = newThrow(g.pins, g.ball, physVenue(g), g.seed++);
  g.phase = 'roll';
  g.timer = 0;
  g.offer = 0;
  g.lastSpin = spin;
  acc = 0;
  pose('throw', 1.2);
  audio.play('release', 0.9);
  navigator.vibrate?.(12);
  if (tutorial) {
    tutorial = false;
    save('tut', '1');
  }
  if (Math.abs(spin) > 0.15) v.add('label', W / 2 + (spin > 0 ? 120 : -120), Hs - 420, 0, -20, 1.1, [t.spin + (spin > 0 ? ' ⟳' : ' ⟲'), '#bfe9ff', 30]);
}
function events(e, d) {
  const g = game;
  if (e === 'pin') {
    const now = clock;
    if (now - (g.lastPinSnd || 0) > 0.025) {
      g.lastPinSnd = now;
      const k = clamp(d.rel / 260, 0.15, 1);
      audio.play(d.ball && d.rel > 140 ? 'pinheavy' : Math.random() < 0.5 ? 'pin' : 'knock', 0.35 + k * 0.65, 0.85 + Math.random() * 0.35);
    }
    if (!g.crashed && g.T.firstHit && d.ball) {
      g.crashed = true;
      if (d.rel > 120 && g.before >= 8) audio.play('crash', 0.9, 0.95 + Math.random() * 0.1);
      navigator.vibrate?.(30);
    }
    if (d.rel > 60 && !v.low) {
      const [sx, sy] = v.P(d.p.x, d.p.z, 6);
      v.burst('chip', sx, sy, 3, 140, 0.5);
    }
  } else if (e === 'gutter') {
    audio.play('gutter', 0.8);
  } else if (e === 'wave') {
    const [sx, sy] = v.P(d.x, d.z, 4);
    v.add('ring', sx, sy, 0, 0, 0.6, 160);
    v.burst('spark', sx, sy, 24, 320, 0.8);
    navigator.vibrate?.(60);
  } else if (e === 'kick') audio.play('knock', 0.5, 0.7);
}
function settle() {
  const g = game;
  const up = standing(g.pins),
    down = g.before - up.length,
    first = g.before === 10;
  g.rolls.push(down);
  g.phase = 'settle';
  g.timer = 0;
  g.ballVisible = false;
  audio.roll(0);
  const pos = position(g.rolls);
  let call = null;
  if (first && down === 10) {
    g.streak++;
    g.strikes++;
    g.meter = Math.min(3, g.meter + 1);
    call = g.streak >= 3 ? (g.streak === 12 ? CALL.perfect : g.streak === 3 ? CALL.turkey : g.streak + 'X!') : g.streak === 2 ? CALL.double : CALL.strike;
    label(call, '#ffe14a', 86);
    audio.play('crash', 0.5, 1.2);
    audio.play('birdie');
    audio.play('popper');
    if (g.streak >= 2) audio.play('applause', 0.8);
    pose('cheer', 2.6);
    v.burst('confetti', W / 2, Hs * 0.36, g.streak >= 2 ? 70 : 44, 460, 2.2);
  } else if (!first && up.length === 0) {
    g.streak = 0;
    g.spares++;
    g.meter = Math.min(3, g.meter + 0.5);
    label(CALL.spare, '#8dff7a', 80);
    audio.play('clear');
    pose('spare', 2.2);
    v.burst('confetti', W / 2, Hs * 0.36, 26, 360, 1.8);
  } else {
    g.streak = 0;
    if (g.ball.gutter && down === 0) {
      label(t.gutter, '#ffb38a', 64);
      audio.play('miss');
      pose('sad', 2.2);
    } else if (first && isSplit(up)) {
      label(CALL.split, '#ffb38a', 70);
      audio.play('bogey');
      pose('sad', 1.8);
    } else if (down === 0) {
      label('0', '#ffb38a', 64);
      audio.play('bogey');
      pose('sad', 1.8);
    } else {
      label(String(down), '#ffffff', 70);
      audio.play('tick');
    }
    // kötü atışta "tekrarla" teklifi (oyun başına 1)
    if (!g.redoUsed && !pos.over && (down <= 3 || (g.ball.gutter && down < 5))) g.offerNext = true;
  }
  if (pos.over) g.done = true;
}
function nextBall() {
  const g = game,
    pos = position(g.rolls);
  if (pos.rack) g.pins = newPins();
  else for (const p of g.pins) if (!p.up) p.gone = true;
  g.ball = newBall(g.x0, 0, 0, 0);
  g.ball.z = -6;
  g.ballVisible = true;
  g.superBall = false;
  g.crashed = false;
  g.phase = 'ready';
  if (g.offerNext) {
    g.offer = clock + 7;
    g.offerNext = false;
  }
}
function endGame() {
  const g = game,
    s = finalScore(g.rolls),
    vi = g.vi;
  g.final = s;
  if (bests[vi] == null || s > bests[vi]) {
    g.newBest = bests[vi] != null || s > 0;
    bests[vi] = s;
    save('bests', JSON.stringify(bests));
  }
  const st = starsFor(g.V, s);
  if ((stars[vi] || 0) < st) {
    stars[vi] = st;
    save('stars', JSON.stringify(stars));
  }
  if (st > 0 && unlocked < vi + 2 && vi < VENUES.length - 1) {
    unlocked = vi + 2;
    save('unlocked', unlocked);
  }
  g.stars = st;
  audio.roll(0);
  audio.play(st >= 2 ? 'applause' : 'tick');
  if (st > 0) v.burst('confetti', W / 2, Hs * 0.3, 60, 460, 2.4);
  change('result');
}
async function redo() {
  const g = game;
  const ok = await ads.showRewardedInterstitial();
  if (!ok) {
    error = clock + 2;
    return;
  }
  const s = g.snap;
  Object.assign(g, { rolls: s.rolls, pins: s.pins, meter: s.meter, superNext: s.superNext, streak: s.streak, strikes: s.strikes, spares: s.spares, x0: s.x0 });
  g.redoUsed = true;
  g.offer = 0;
  g.ball = newBall(g.x0, 0, 0, 0);
  g.ball.z = -6;
  g.ballVisible = true;
  g.phase = 'ready';
}
async function adSpinach() {
  const g = game;
  const ok = await ads.showRewarded();
  if (!ok) {
    error = clock + 2;
    return;
  }
  g.adSpin = true;
  eatSpinach(true);
}
function eatSpinach(free = false) {
  const g = game;
  if (!free && g.meter < 3) return;
  if (!free) g.meter = 0;
  g.superNext = true;
  audio.play('pickup');
  pose('super', 2);
  label(t.super, '#8dff7a', 58, Hs * 0.5);
  v.burst('spark', 110, Hs - 160, 20, 260, 0.8);
}
// ---------- girdi ----------
let gesture = null;
function pt(e) {
  const b = canvas.getBoundingClientRect();
  return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * Hs];
}
function hitButton(x, y) {
  return buttons.findLast((b) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2);
}
// kaydırma çizgisinden atış: ilk bölümün yönü = nişan, yön değişimi = falso, hız = güç
export function swipeToThrow(pts) {
  const n = pts.length;
  const S = pts[0],
    E = pts[n - 1];
  const head = (i, j) => Math.atan2(pts[j][0] - pts[i][0], -(pts[j][1] - pts[i][1]));
  const k = Math.max(1, Math.floor(n * 0.35));
  const initial = n > 2 ? head(0, k) : head(0, n - 1),
    final = n > 3 ? head(n - 1 - k, n - 1) : initial;
  let turn = final - initial;
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  const dur = Math.max(0.05, (E[2] - S[2]) / 1000),
    sp = Math.hypot(E[0] - S[0], E[1] - S[1]) / dur,
    power = clamp((sp - 700) / 2600, 0, 1);
  const spin = Math.abs(turn) < 0.1 ? 0 : clamp((turn - Math.sign(turn) * 0.1) / 0.55, -1, 1);
  return { angle: clamp(initial, -0.6, 0.6) * 0.055, speed: 230 + power * 200, spin, power };
}
function bind() {
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    e.preventDefault();
    if (ads.busy) return;
    audio.init();
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = pt(e);
    const b = hitButton(x, y);
    if (b) {
      audio.play('click');
      b.fn();
      return;
    }
    if (mode !== 'play') return;
    const g = game;
    if (g.phase !== 'ready') return;
    if (y > Hs * 0.42)
      gesture = { id: e.pointerId, pts: [[x, y, performance.now()]], mode: null, x: x, y: y, x0: g.x0 };
  };
  canvas.onpointermove = (e) => {
    if (!gesture || e.pointerId !== gesture.id || mode !== 'play') return;
    const [x, y] = pt(e);
    const gs = gesture,
      g = game;
    gs.pts.push([x, y, performance.now()]);
    if (gs.pts.length > 90) gs.pts.splice(1, 1);
    const dx = x - gs.x,
      dy = y - gs.y;
    if (!gs.mode) {
      if (dy < -26) {
        gs.mode = 'swipe';
        gs.pts = gs.pts.slice(-3);
      } else if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy)) gs.mode = 'move';
    }
    if (gs.mode === 'move') {
      const s = v.scale(-6);
      g.x0 = clamp(gs.x0 + dx / s, -16, 16);
      if (dy < -60) {
        // yana kaydırırken yukarı atış
        gs.mode = 'swipe';
        gs.pts = gs.pts.slice(-3);
      }
    }
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    const gs = gesture;
    gesture = null;
    if (mode !== 'play' || e.type !== 'pointerup' || gs.mode !== 'swipe') return;
    const p = gs.pts;
    if (p.length < 2 || p[0][1] - p[p.length - 1][1] < 80) return;
    const r = swipeToThrow(p);
    throwBall(r.angle, r.speed, r.spin);
  };
  if (web) {
    window.onkeydown = (e) => {
      if (ads.busy) return;
      audio.init();
      keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'KeyP' && (mode === 'play' || mode === 'pause')) pause();
      if (e.code === 'KeyO') full();
      if (e.code === 'Escape') back();
      if (mode !== 'play') return;
      const g = game;
      if ((e.code === 'Space' || e.code === 'ArrowUp') && g.phase === 'ready') throwBall(g.keyAngle, 340, g.keySpin);
      if (e.code === 'KeyZ') g.keySpin = clamp(g.keySpin - 0.5, -1, 1);
      if (e.code === 'KeyX') g.keySpin = clamp(g.keySpin + 0.5, -1, 1);
      if (e.code === 'KeyS' && g.meter >= 3 && !g.superNext) eatSpinach();
    };
    window.onkeyup = (e) => keys.delete(e.code);
  }
  const background = () => {
    gesture = null;
    keys.clear();
    if (mode === 'play') change('pause');
  };
  window.addEventListener('blur', background);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      background();
      audio.ctx?.suspend();
    } else if (!ads.busy) audio.ctx?.resume();
  });
}
function keyboard(dt) {
  const g = game;
  if (g.phase !== 'ready') return;
  const mv = keys.has('ArrowRight') - keys.has('ArrowLeft'),
    an = keys.has('KeyD') - keys.has('KeyA');
  if (mv) g.x0 = clamp(g.x0 + mv * dt * 14, -16, 16);
  if (an) g.keyAngle = clamp(g.keyAngle + an * dt * 0.02, -0.033, 0.033);
}
function pause() {
  if (mode === 'play') change('pause');
  else if (mode === 'pause') change('play');
}
function back() {
  if (ads.busy) return true;
  if (mode === 'menu') return false;
  if (mode === 'play' || mode === 'pause') pause();
  else if (mode === 'language') change('menu');
  else leave(() => change('menu'));
  return true;
}
window.bowlBack = back;
// sonuç ekranından çıkarken geçiş reklamı (bekleme süresine uyar)
async function leave(fn) {
  if (mode === 'result') await ads.maybeInterstitial();
  fn();
}
// Test kancası (yalnız tarayıcı sürümü; tools/smoke.mjs kullanır)
if (web)
  window.__bowl = {
    get game() {
      return game;
    },
    get mode() {
      return mode;
    },
    startGame,
    throwBall,
    change,
    endGame,
    pause,
    eatSpinach,
  };
async function full() {
  try {
    if (document.fullscreenElement) {
      screen.orientation?.unlock?.();
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
      await screen.orientation?.lock?.('portrait');
    }
  } catch {}
}
// ---------- arayüz ----------
function button(x, y, w, h, label, fn, tone = 'blue', size = 30) {
  const [fill, border, shadow] = {
    gold: ['#f9a41a', '#ffea91', '#aa430c'],
    green: ['#0ba678', '#9cffbd', '#05515c'],
    red: ['#e35441', '#ffad79', '#912f28'],
    dark: ['#2a1d14', '#d8b88f', '#0e0805'],
  }[tone] || ['#125482', '#70d6f5', '#06243f'];
  v.box(x, y + 5, w + 4, h + 4, shadow, '#0e0805', h * 0.36);
  v.box(x, y, w, h, fill, border, h * 0.36);
  v.box(x, y - h * 0.31, w * 0.78, 3, '#ffffff52');
  if (label) v.text(label, x, y + 1, size, '#fffcef', w - 16);
  buttons.push({ x, y, w, h: h + 6, fn });
}
function toolbar(y) {
  button(668, y, 64, 56, ['♫', '♪', '×'][audio.mode], () => audio.cycle(), 'blue', 32);
  if (audio.mode === 1) v.box(668, y, 40, 4, '#ff6a5a', '', 2);
  if (web) {
    const fy = y + 68;
    button(668, fy, 64, 56, '', full);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        v.box(668 + i * 13, fy + j * 8, 4, 14, 'white');
        v.box(668 + i * 8, fy + j * 13, 14, 4, 'white');
      }
  }
}
function drawCover() {
  const s = Math.max(W / cover.width, Hs / cover.height);
  v.c.drawImage(cover, (W - cover.width * s) / 2, (Hs - cover.height * s) / 2, cover.width * s, cover.height * s);
}
function starRow(x, y, n, size = 34, of = 3) {
  for (let i = 0; i < of; i++) v.text('★', x + (i - (of - 1) / 2) * size * 1.15, y, size, i < n ? '#ffd84a' : '#ffffff40');
}
function menu() {
  drawCover();
  const y = Hs - 300;
  v.box(360, y + 70, 560, 330, '#1a0d05e0', '#ffdc85', 34);
  const best = Object.values(bests);
  v.text(t.best + '  ' + (best.length ? Math.max(...best) : '—') + '     ★ ' + totalStars() + '/12', 360, y - 50, 30, '#ffe778', 500);
  button(360, y + 25, 400, 92, t.play.toLocaleUpperCase(lang.code), () => change('venues'), 'green', 52);
  button(360, y + 135, 400, 64, t.language + '  ·  ' + lang.name, () => change('language'), 'blue', 28);
  toolbar(50);
  v.text('v' + C.surum, 60, Hs - 30, 22, '#ffffffcc');
  if (web) v.text('← →  ·  A D  ·  Z X  ·  SPACE  ·  S  ·  P  ·  O ⛶', 360, Hs - 30, 20, '#ffe9c4', 560);
}
function modal(w, h, y = Hs / 2) {
  v.box(360, Hs / 2, W, Hs, '#0a0502b0', '', 0);
  v.box(360, y, w, h, '#2a170bf5', '#ffdb8a', 32);
}
function languages() {
  modal(660, 900);
  v.text(t.language, 360, Hs / 2 - 395, 48, '#ffe170');
  button(640, Hs / 2 - 400, 60, 55, '×', () => change('menu'), 'red', 36);
  LANGUAGES.forEach((l, i) => {
    const col = rtl ? 1 - (i % 2) : i % 2;
    button(205 + col * 310, Hs / 2 - 300 + Math.floor(i / 2) * 94, 290, 74, l.flag + '  ' + l.name, () => {
      select(l.code);
      change('menu');
    }, l === lang ? 'green' : 'blue', 28);
  });
}
function venues() {
  drawCover();
  v.box(360, Hs / 2, W, Hs, '#140904cc', '', 0);
  v.text(t.venues, 360, 110, 54, '#ffe170');
  button(70, 50, 70, 58, '←', () => change('menu'), 'red', 34);
  toolbar(50);
  const top = 200,
    gap = Math.min(230, (Hs - 470) / 4);
  VENUES.forEach((V, i) => {
    const y = top + i * gap + 70,
      open = i < unlocked;
    if (open) button(360, y, 620, gap - 30, '', () => startGame(i), ['green', 'blue', 'dark', 'gold'][i], 30);
    else v.box(360, y, 620, gap - 30, '#2a2a2ecc', '#6a6a72', 30);
    v.text(i + 1 + '. ' + t['v' + (i + 1)], 360, y - 30, 38, open ? '#fffcef' : '#9aa7b4', 560);
    if (open) {
      starRow(250, y + 24, stars[i] || 0, 30);
      v.text(t.best + ' ' + (bests[i] ?? '—'), 470, y + 24, 28, '#ffe9a6', 240);
    } else v.text('🔒 ' + t.unlock.replace('{n}', VENUES[i - 1].stars[0]), 360, y + 22, 26, '#9aa7b4', 560);
  });
  // top görünümü (yıldızlarla açılır)
  const sy = Hs - 130;
  v.box(360, sy, 620, 120, '#1a0d05e0', '#ffdc85', 26);
  const ts = totalStars();
  SKINS.forEach((sk, i) => {
    const x = 120 + i * 80,
      ok = ts >= SKIN_NEED[i];
    const c = v.c;
    c.save();
    c.globalAlpha = ok ? 1 : 0.35;
    const gr = c.createRadialGradient(x - 8, sy - 10, 2, x, sy, 26);
    gr.addColorStop(0, '#fff');
    gr.addColorStop(0.25, sk[0]);
    gr.addColorStop(1, sk[1]);
    c.fillStyle = gr;
    c.beginPath();
    c.arc(x, sy, 26, 0, 7);
    c.fill();
    c.fillStyle = '#05070c';
    for (const [ox, oy] of [
      [-6, -8],
      [6, -8],
      [0, 3],
    ]) {
      c.beginPath();
      c.arc(x + ox, sy + oy, 3.2, 0, 7);
      c.fill();
    }
    if (i === skin) {
      c.strokeStyle = '#ffd84a';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(x, sy, 33, 0, 7);
      c.stroke();
    }
    c.restore();
    v.text(ok ? '' : '★' + SKIN_NEED[i], x, sy + 42, 18, '#ffe9a6');
    if (ok)
      buttons.push({
        x,
        y: sy,
        w: 70,
        h: 80,
        fn: () => {
          skin = i;
          save('skin', i);
        },
      });
  });
}
function scoreboard(g) {
  const fr = score(g.rolls),
    pos = position(g.rolls),
    x0 = 12,
    y0 = 12,
    w = 64,
    w10 = 92,
    h = 84;
  v.box(360, y0 + h / 2 + 2, 704, h + 8, '#140a05e8', '#ffd68a', 14);
  const c = v.c;
  for (let f = 0; f < 10; f++) {
    const x = x0 + 6 + f * w + (f === 9 ? 0 : 0),
      ww = f === 9 ? w10 : w - 2,
      cur = !pos.over && pos.frame === f;
    c.fillStyle = cur ? '#ffd84a33' : '#ffffff10';
    c.fillRect(x, y0 + 4, ww, h - 8);
    c.strokeStyle = cur ? '#ffd84a' : '#ffffff40';
    c.lineWidth = cur ? 3 : 1.5;
    c.strokeRect(x, y0 + 4, ww, h - 8);
    const cells = f === 9 ? 3 : 2,
      cw = 22;
    for (let k = 0; k < cells; k++) {
      const cx = x + ww - cw * (cells - k);
      c.strokeStyle = '#ffffff40';
      c.lineWidth = 1.2;
      c.strokeRect(cx, y0 + 4, cw, 26);
      const m = f === 9 ? fr[f].marks[k] : fr[f].marks.length === 2 && fr[f].marks[1] === 'X' ? (k === 1 ? 'X' : '') : fr[f].marks[k];
      if (m) v.text(m, cx + cw / 2, y0 + 18, 20, m === 'X' ? '#ffe14a' : m === '/' ? '#8dff7a' : 'white');
    }
    v.text(String(f + 1), x + 12, y0 + 16, 14, '#ffffff80');
    if (fr[f].total != null) v.text(String(fr[f].total), x + ww / 2, y0 + 56, 26, 'white', ww - 4);
  }
}
function hud() {
  const g = game,
    pos = position(g.rolls);
  scoreboard(g);
  button(50, 140, 62, 56, '', pause, 'blue');
  for (const x of [42, 58]) v.box(x, 140, 9, 26, 'white');
  v.text(t['v' + (g.vi + 1)], 360, 128, 30, '#ffe9c4', 420);
  v.text(t.frame + ' ' + Math.min(10, pos.frame + 1) + '   ·   ' + t.best + ' ' + (bests[g.vi] ?? '—'), 360, 162, 24, 'white', 420);
  toolbar(140);
  // ayaktaki lobutlar şeması
  v.box(70, 252, 112, 92, '#140a05c0', '#ffd68a60', 16);
  v.rack(70, 284, standing(g.pins).filter((n) => !g.pins[n - 1].gone));
  // gemi yalpası göstergesi
  if (g.V.sway) {
    const a = swayAt(g.V, clock) / g.V.sway;
    const sy = Hs - 40;
    v.box(360, sy, 220, 30, '#140a05c0', '', 14);
    v.box(360 + a * 90, sy, 22, 22, Math.abs(a) > 0.6 ? '#ff7a5a' : '#8fe0ff', '', 11);
    v.text('⚓', 360, sy, 20, '#ffe9c4');
    if (!g.swayShown && g.phase === 'ready') {
      g.swayShown = true;
      label(t.sway, '#bfe9ff', 40, Hs * 0.42);
    }
  }
  // Popeye
  const st = clock < g.pop.until ? g.pop.state : g.superNext ? 'super' : 'idle';
  v.popeye(95, Hs - 108, st, clock, g.superNext, skin);
  v.smoke();
  // ıspanak ölçeri
  const mx = 610,
    my = Hs - 70;
  if (g.superNext) {
    v.box(mx, my, 200, 64, '#006c43e8', '#adff76', 28);
    v.sprite('can', mx - 66, my - 2, 40);
    v.text(t.super, mx + 18, my + 2, 24, '#eaffdf', 130);
  } else if (g.meter >= 3) {
    const p = 1 + Math.sin(clock * 7) * 0.05;
    button(mx, my, 200 * p, 66 * p, '', eatSpinach, 'green');
    v.sprite('can', mx - 66, my - 2, 44);
    v.text(t.ready, mx + 22, my + 2, 22, '#eaffdf', 130);
  } else {
    v.box(mx, my, 200, 60, '#140a05d0', '#ffd68a80', 26);
    v.text(t.spinach, mx, my - 16, 18, '#cfffbf', 180);
    for (let i = 0; i < 3; i++) {
      const f = clamp(g.meter - i, 0, 1);
      v.box(mx - 56 + i * 56, my + 10, 46, 16, '#ffffff20', '', 8);
      if (f > 0) v.box(mx - 56 + i * 56 - (46 * (1 - f)) / 2, my + 10, 46 * f, 16, '#57d84a', '', 8);
    }
    if (!g.adSpin && g.phase === 'ready')
      button(mx, my - 76, 200, 54, (web ? '' : '▶ ') + t.getSpin, adSpinach, 'gold', 22);
  }
  if (g.phase === 'ready') {
    // konum okları
    const [bx, by] = v.P(g.x0, -6, 4.3);
    button(bx - 120, by, 60, 60, '◀', () => (g.x0 = clamp(g.x0 - 2, -16, 16)), 'dark', 30);
    button(bx + 120, by, 60, 60, '▶', () => (g.x0 = clamp(g.x0 + 2, -16, 16)), 'dark', 30);
    if (web && (g.keySpin || g.keyAngle))
      v.text(t.spin + ' ' + (g.keySpin > 0 ? '+' : '') + g.keySpin + '   ∠ ' + (g.keyAngle * 1000).toFixed(0), 360, by + 70, 22, '#bfe9ff');
    if (tutorial) {
      v.box(360, Hs * 0.47, 600, 118, '#140a05e8', '#ffd68a', 22);
      v.text(t.hint, 360, Hs * 0.47 - 30, 30, '#fffdbb', 570);
      v.text(t.hint2, 360, Hs * 0.47 + 6, 22, '#bfe9ff', 570);
      v.text(t.move, 360, Hs * 0.47 + 36, 22, '#ffe9c4', 570);
      const k = (clock % 1.4) / 1.4;
      v.text('👆', bx + 10 + Math.sin(k * 3) * 16, by + 70 - k * 230, 50);
    }
  }
  // kaydırma izi
  if (gesture && gesture.mode === 'swipe' && gesture.pts.length > 1) {
    const c = v.c;
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 12;
    c.beginPath();
    gesture.pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    c.strokeStyle = g.superNext ? '#8dff7a' : '#ffd84a';
    c.lineWidth = 5;
    c.stroke();
    c.restore();
  }
  if (g.offer > clock && g.phase === 'ready' && !g.redoUsed)
    button(360, Hs * 0.3, 470, 70, (web ? '' : '▶ ' + t.ad + ' · ') + t.redo, redo, 'gold', 28);
  if (error > clock) v.text(t.error, 360, Hs * 0.3 + 60, 28, '#ff9684');
}
function pausePanel() {
  modal(560, 520);
  v.text(t.pause, 360, Hs / 2 - 180, 54, '#ffdf61');
  button(360, Hs / 2 - 60, 400, 84, t.resume, pause, 'green', 38);
  button(360, Hs / 2 + 50, 360, 66, t.again, () => startGame(game.vi), 'blue', 28);
  button(360, Hs / 2 + 140, 360, 66, t.menu, () => change('menu'), 'blue', 28);
}
function result() {
  const g = game;
  drawCover();
  v.box(360, Hs / 2, W, Hs, '#140904d8', '', 0);
  v.text(t.over, 360, 110, 54, '#ffe170');
  v.text(t['v' + (g.vi + 1)], 360, 170, 32, '#ffe9c4');
  const y = Hs * 0.36;
  v.box(360, y + 60, 640, 470, '#2a170bf0', '#ffdb8a', 30);
  v.text(t.score, 360, y - 120, 32, '#ffe9a6');
  v.text(String(g.final), 360, y - 40, 120 + Math.sin(clock * 4) * 3, '#ffffff');
  starRow(360, y + 60, g.stars, 64);
  if (g.newBest) v.text(t.newBest, 360, y + 130, 36, '#8dff7a');
  v.text(t.strikes + ' ' + g.strikes + '     ' + t.spares + ' ' + g.spares, 360, y + 180, 28, 'white', 600);
  v.text(t.best + ' ' + bests[g.vi], 360, y + 225, 26, '#ffe9a6');
  let by = y + 340;
  button(360, by, 440, 80, t.again, () => leave(() => startGame(g.vi)), 'green', 36);
  if (g.vi < VENUES.length - 1 && unlocked > g.vi + 1) {
    by += 96;
    button(360, by, 440, 70, t.nextVenue, () => leave(() => startGame(g.vi + 1)), 'gold', 30);
  } else if (g.vi < VENUES.length - 1) {
    by += 70;
    v.text('🔒 ' + t.unlock.replace('{n}', g.V.stars[0]), 360, by, 24, '#c9b8a6', 600);
  }
  button(360, by + 90, 300, 58, t.menu, () => leave(() => change('menu')), 'blue', 26);
}
// ---------- döngü ----------
function update(dt) {
  const g = game;
  if (mode !== 'play') return;
  if (web) keyboard(dt);
  g.tilt = g.V.sway ? swayAt(g.V, clock) * 0.0046 : 0;
  let camZ = -8,
    camX = g.x0 * 0.3;
  if (g.phase === 'roll') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      step(g.T, STEP, events);
      if (g.T.over) {
        acc = 0;
        settle();
        break;
      }
    }
    if (g.phase === 'roll') {
      const b = g.ball;
      audio.roll(b.done ? 0 : clamp(Math.hypot(b.vx, b.vz) / 430, 0.2, 1), clamp(b.z / 800, 0, 1));
      camZ = clamp(b.z - 10, -8, 500);
      camX = clamp(b.x * 0.35, -8, 8);
    }
  }
  if (g.phase === 'settle') {
    g.timer += dt;
    camZ = g.camZ;
    camX = g.camX;
    if (g.timer > 1.5) {
      if (g.done) {
        endGame();
        return;
      }
      g.phase = 'sweep';
      g.timer = 0;
    }
  } else if (g.phase === 'sweep') {
    g.timer += dt;
    const k = g.timer / 0.9;
    g.sweep = k < 0.5 ? k * 2 : 2 - k * 2;
    if (k >= 0.5 && !g.swept) {
      g.swept = true;
      const pos = position(g.rolls);
      if (pos.rack) g.pins = newPins();
      else for (const p of g.pins) if (!p.up) p.gone = true;
    }
    camZ = g.camZ;
    camX = g.camX;
    if (k >= 1) {
      g.sweep = 0;
      g.swept = false;
      nextBall();
    }
  }
  const f = Math.min(1, dt * (g.phase === 'roll' ? 9 : 3));
  g.camZ += (camZ - g.camZ) * f;
  g.camX += (camX - g.camX) * f;
}
function tick(ms) {
  const dt = Math.min(0.05, ms / 1000);
  clock += dt;
  lowTime = Math.max(0, lowTime + (ms > 1000 / C.lowFPS ? dt : -dt * 0.4));
  if (lowTime > 2 && !v.low) v.low = true; // otomatik grafik düşürme
  update(dt);
  v.effects(dt);
  buttons.length = 0;
  v.c.direction = rtl ? 'rtl' : 'ltr';
  document.documentElement.lang = lang.code;
  if (mode === 'menu' || mode === 'language') {
    menu();
    if (mode === 'language') {
      buttons.length = 0;
      languages();
    }
  } else if (mode === 'venues') venues();
  else if (mode === 'result') result();
  else {
    v.setCam(game.camX, game.camZ);
    v.c.fillStyle = '#000';
    v.c.fillRect(0, 0, W, Hs);
    v.world(game, clock);
    hud();
    if (mode === 'pause') {
      buttons.length = 0;
      pausePanel();
    }
  }
  v.effects(0);
}
class Lanes extends Phaser.Scene {
  preload() {
    this.load.image('atlas', 'assets/atlas.webp');
    this.load.json('frames', 'assets/atlas.json');
    this.load.image('cover', 'assets/cover.webp');
    this.load.on('progress', (p) => {
      const el = document.getElementById('color');
      if (el) el.style.clipPath = 'inset(0 ' + (100 - p * 100) + '% 0 0)';
    });
  }
  create() {
    canvas = this.game.canvas;
    v = new View(canvas.getContext('2d'), this.textures.get('atlas').getSourceImage(), this.cache.json.get('frames'), W, Hs);
    cover = this.textures.get('cover').getSourceImage();
    // salon arka planlarını önceden hazırla (ilk atışta takılma olmasın)
    THEMES.forEach((_, i) => v.background(i));
    this.game.events.on('postrender', () => tick(this.game.loop.delta));
    bind();
    ads.init(audio);
    setTimeout(() => document.getElementById('load')?.remove(), 250);
  }
}
Promise.all([document.fonts.load('24px Lilita', 'POPEYE BOWL Ğ'), document.fonts.ready]).then(
  () =>
    new Phaser.Game({
      type: Phaser.CANVAS,
      width: W,
      height: Hs,
      scene: Lanes,
      audio: { noAudio: true },
      input: { keyboard: false, mouse: false, touch: false },
      fps: { target: C.fps },
      banner: false,
      transparent: true,
    }),
);
