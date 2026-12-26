// Çizim: perspektifli pist (kamera topu izler), komşu pistler, salon / güverte arka planları, lobutlar, top, efektler,
// Popeye paneli ve arayüz parçaları. Pist ve lobutlar tamamen kodla çizilir.
import { LANE_HALF, GUTTER_OUT, HEAD_Z, PIT_Z, BALL_R, PIN_H, SPOTS } from './physics.js';
const { sin, cos, PI, hypot, min, max, abs } = Math;
const TAU = PI * 2;
const F = 1390, // odak (px)
  D = 103, // kameranın topa uzaklığı (inç)
  NEAR = 14;
const BOARD = (LANE_HALF * 2) / 39;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Salon görünümleri
export const THEMES = [
  // Liman Salonu: kapalı salon, sıcak ışık, pencerede gün batımı
  { indoor: 1, wood: ['#d9a35c', '#e5b46e', '#c88f48'], deck: '#efcf98', floor: '#3a2416', wall: ['#5a3420', '#2c170c'], window: ['#ffb36b', '#ff7d5c', '#2f6fa8'], light: '#ffd9a0', neighbors: 1, sign: '#7a1d18' },
  // Gemi Güvertesi: açık hava, gündüz, deniz
  { indoor: 0, wood: ['#d6a867', '#e2b979', '#c69654'], deck: '#f0d39f', floor: '#9c8462', sky: ['#4fa3e8', '#bfe6ff'], sea: ['#1e78b8', '#0c4a82'], rail: '#f4efe6', neighbors: 0, sign: '#1d4f7a' },
  // Fener Salonu: gece, loş, fener huzmesi
  { indoor: 1, wood: ['#b9874b', '#c79659', '#a8763c'], deck: '#d7b884', floor: '#151a2c', wall: ['#1c2340', '#0a0e1d'], window: ['#0c1a3a', '#16285a', '#07122a'], light: '#a9c4ff', neighbors: 1, sign: '#123a6b', night: 1 },
  // Fırtına Güvertesi: gece, yağmur, şimşek, büyük dalgalar
  { indoor: 0, wood: ['#a97c45', '#b88a52', '#96693a'], deck: '#c9a874', floor: '#4b4338', sky: ['#0b1426', '#2a3653'], sea: ['#163a55', '#06182a'], rail: '#cfd6de', neighbors: 0, sign: '#3a1d4f', night: 1, storm: 1 },
];
export const SKINS = [
  ['#3a7bd5', '#0b1f4d'],
  ['#e8443a', '#5c0f0b'],
  ['#2fb35a', '#0a4220'],
  ['#ffcc33', '#8a5a00'],
  ['#a35cff', '#2c0a5c'],
  ['#f2f2f2', '#7a8796'],
  ['#ff7ac8', '#6a0f45'],
];
export const SKIN_NEED = [0, 2, 4, 6, 8, 10, 12];

export class View {
  constructor(ctx, image, frames, W, Hs) {
    this.c = ctx;
    this.image = image;
    this.frames = frames;
    this.W = W;
    this.Hs = Hs;
    this.low = false;
    this.fx = Array.from({ length: 160 }, () => ({ life: 0 }));
    this.rain = Array.from({ length: 110 }, (_, i) => ({ x: (i * 97) % 760, y: (i * 151) % 1640, s: 0.6 + (i % 5) / 6 }));
    // kamera yüksekliği: ekran uzadıkça pist daha dik görünür
    this.pinY = 300 + (Hs - 1280) * 0.32;
    const s0 = F / D,
      sp = F / (HEAD_Z + 8 + D);
    this.camH = (Hs - 262 - this.pinY) / (s0 - sp);
    this.yH = Hs - 262 - this.camH * s0; // ufuk
    this.pinImg = this.makePin();
    this.bg = [];
    this.cam = { x: 0, z: -8 };
  }
  // ---------- izdüşüm ----------
  setCam(x, z) {
    this.cam.x = x;
    this.cam.z = z;
  }
  scale(z) {
    return F / max(NEAR, z - this.cam.z + D);
  }
  P(x, z, y = 0) {
    const s = this.scale(z);
    return [this.W / 2 + (x - this.cam.x) * s, this.yH + (this.camH - y) * s, s];
  }
  nearZ() {
    return this.cam.z - D + (F * this.camH) / (this.Hs + 40 - this.yH);
  }
  quad(x0, x1, z0, z1, y0 = 0, y1 = y0) {
    const c = this.c,
      a = this.P(x0, z0, y0),
      b = this.P(x1, z0, y0),
      d = this.P(x1, z1, y1),
      e = this.P(x0, z1, y1);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineTo(d[0], d[1]);
    c.lineTo(e[0], e[1]);
    c.closePath();
  }
  // dikey düzlem (x sabit): z0..z1, y0..y1
  wallX(x, z0, z1, y0, y1) {
    const c = this.c,
      a = this.P(x, z0, y0),
      b = this.P(x, z1, y0),
      d = this.P(x, z1, y1),
      e = this.P(x, z0, y1);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(b[0], b[1]);
    c.lineTo(d[0], d[1]);
    c.lineTo(e[0], e[1]);
    c.closePath();
  }
  // ---------- dokular ----------
  makePin() {
    // 15 inç lobut, 1 inç = 24 px
    const k = 24,
      w = 5 * k,
      h = 15.2 * k,
      cv = canvas(w + 8, h + 8),
      c = cv.getContext('2d');
    c.translate(4 + w / 2, 4 + h);
    // profil (yükseklik inç, yarıçap inç)
    const prof = [
      [0, 1.0],
      [1.2, 1.7],
      [3, 2.3],
      [4.5, 2.39],
      [6.2, 2.2],
      [8.2, 1.45],
      [9.6, 0.92],
      [10.6, 0.9],
      [12, 1.15],
      [13.4, 1.25],
      [14.5, 1.0],
      [15, 0.45],
    ];
    const pts = prof.map(([y, r]) => [r * k, -y * k]);
    c.beginPath();
    c.moveTo(-pts[0][0], 0);
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1],
        [x1, y1] = pts[i];
      c.quadraticCurveTo(-x0, (y0 + y1) / 2, -(x0 + x1) / 2, (y0 + y1) / 2);
    }
    c.quadraticCurveTo(-pts[pts.length - 1][0], pts[pts.length - 1][1], 0, -15.2 * k);
    for (let i = pts.length - 1; i > 0; i--) {
      const [x0, y0] = pts[i],
        [x1, y1] = pts[i - 1];
      c.quadraticCurveTo(x0, (y0 + y1) / 2, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    c.lineTo(pts[0][0], 0);
    c.closePath();
    const gr = c.createLinearGradient(-2.4 * k, 0, 2.4 * k, 0);
    gr.addColorStop(0, '#9aa3ad');
    gr.addColorStop(0.28, '#ffffff');
    gr.addColorStop(0.5, '#f4f4f2');
    gr.addColorStop(0.85, '#b9bec6');
    gr.addColorStop(1, '#7e8792');
    c.fillStyle = gr;
    c.fill();
    c.save();
    c.clip();
    // boyun şeritleri
    c.fillStyle = '#d6232a';
    c.fillRect(-3 * k, -10.3 * k, 6 * k, 0.55 * k);
    c.fillRect(-3 * k, -9.35 * k, 6 * k, 0.55 * k);
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillRect(-1.25 * k, -14 * k, 0.32 * k, 12 * k);
    c.restore();
    c.lineWidth = 5;
    c.strokeStyle = '#1b2230';
    c.stroke();
    return cv;
  }
  sprite(id, x, y, w, angle = 0, flip = false, height = 0, alpha = 1) {
    const f = this.frames[id];
    if (!f) return;
    const [sx, sy, sw, sh] = f,
      h = height || (w * sh) / sw,
      c = this.c;
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    if (angle) c.rotate(angle);
    if (flip) c.scale(-1, 1);
    c.drawImage(this.image, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
    c.restore();
  }
  box(x, y, w, h, color, stroke = '', rad = 16) {
    const c = this.c;
    c.beginPath();
    c.roundRect(x - w / 2, y - h / 2, w, h, rad);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 3;
      c.stroke();
    }
  }
  text(str, x, y, size = 26, color = 'white', maxW = 700, align = 'center') {
    const c = this.c;
    c.font = size + 'px Lilita, sans-serif';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.strokeStyle = '#1a0d05';
    c.lineWidth = Math.min(8, size * 0.17);
    c.strokeText(str, x, y, maxW);
    c.fillStyle = color;
    c.fillText(str, x, y, maxW);
  }
  glow(x, y, r0, col) {
    const c = this.c,
      g = c.createRadialGradient(x, y, 0, x, y, r0);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r0, y - r0, r0 * 2, r0 * 2);
  }
  // ---------- arka plan (salon başına bir kez çizilir) ----------
  background(vi) {
    if (this.bg[vi]) return this.bg[vi];
    const th = THEMES[vi],
      W = this.W + 80,
      H = Math.ceil(this.yH + 140),
      cv = canvas(W, H),
      c = cv.getContext('2d'),
      R = rng(vi * 31 + 7),
      hy = this.yH;
    if (th.indoor) {
      let g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, th.wall[1]);
      g.addColorStop(1, th.wall[0]);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      // tavan kirişleri
      c.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < 6; i++) c.fillRect(0, i * 34, W, 10);
      // pencere bandı (deniz manzarası)
      const wy = hy - 150,
        wh = 110;
      for (let i = 0; i < 5; i++) {
        const x = 20 + i * ((W - 40) / 5),
          ww = (W - 40) / 5 - 18;
        g = c.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, th.window[0]);
        g.addColorStop(0.55, th.window[1]);
        g.addColorStop(0.56, th.window[2]);
        g.addColorStop(1, th.window[2]);
        c.fillStyle = '#20120a';
        c.fillRect(x - 6, wy - 6, ww + 12, wh + 12);
        c.fillStyle = g;
        c.fillRect(x, wy, ww, wh);
        c.fillStyle = 'rgba(255,255,255,0.15)';
        for (let k = 0; k < 6; k++) c.fillRect(x + R() * ww, wy + wh * 0.6 + R() * wh * 0.35, 10 + R() * 20, 2);
        if (th.night) {
          c.fillStyle = '#fff';
          for (let k = 0; k < 8; k++) c.fillRect(x + R() * ww, wy + R() * wh * 0.5, 2, 2);
        }
        c.fillStyle = '#20120a';
        c.fillRect(x + ww / 2 - 2, wy, 4, wh);
        c.fillRect(x, wy + wh / 2 - 2, ww, 4);
      }
      if (th.night) {
        // uzakta fener
        const lx = W * 0.72,
          ly = wy + wh * 0.56;
        c.fillStyle = '#d9dde6';
        c.beginPath();
        c.moveTo(lx - 7, ly);
        c.lineTo(lx + 7, ly);
        c.lineTo(lx + 4, ly - 46);
        c.lineTo(lx - 4, ly - 46);
        c.fill();
        c.fillStyle = '#c23b2e';
        c.fillRect(lx - 5, ly - 32, 10, 8);
        c.fillStyle = '#fff3b0';
        c.fillRect(lx - 4, ly - 54, 8, 8);
      }
      // tavan lambaları
      for (let i = 0; i < 4; i++) {
        const x = 70 + i * ((W - 140) / 3);
        const gl = c.createRadialGradient(x, 30, 0, x, 30, 90);
        gl.addColorStop(0, th.light);
        gl.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gl;
        c.globalAlpha = 0.55;
        c.fillRect(x - 90, -60, 180, 180);
        c.globalAlpha = 1;
        c.fillStyle = '#1a0f08';
        c.fillRect(x - 18, 18, 36, 10);
        c.fillStyle = th.light;
        c.fillRect(x - 14, 26, 28, 5);
      }
    } else {
      let g = c.createLinearGradient(0, 0, 0, hy);
      g.addColorStop(0, th.sky[0]);
      g.addColorStop(1, th.sky[1]);
      c.fillStyle = g;
      c.fillRect(0, 0, W, hy);
      // bulutlar
      c.fillStyle = th.storm ? 'rgba(40,48,70,0.9)' : 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 9; i++) {
        const x = R() * W,
          y = 30 + R() * (hy - 140),
          s = 30 + R() * 40;
        c.beginPath();
        c.ellipse(x, y, s * 2, s * 0.6, 0, 0, TAU);
        c.ellipse(x + s, y - s * 0.3, s * 1.2, s * 0.55, 0, 0, TAU);
        c.fill();
      }
      g = c.createLinearGradient(0, hy - 30, 0, H);
      g.addColorStop(0, th.sea[0]);
      g.addColorStop(1, th.sea[1]);
      c.fillStyle = g;
      c.fillRect(0, hy - 30, W, H);
      // uzak kıyı
      c.fillStyle = th.storm ? '#0d1a2a' : '#5c8a6a';
      c.beginPath();
      c.moveTo(0, hy - 30);
      for (let x = 0; x <= W; x += 40) c.lineTo(x, hy - 34 - (sin(x * 0.02) + 1) * 8 - (x > W * 0.6 ? 20 : 0));
      c.lineTo(W, hy - 30);
      c.fill();
      c.fillStyle = th.storm ? 'rgba(200,220,255,0.18)' : 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 70; i++) c.fillRect(R() * W, hy - 26 + R() * 160, 14 + R() * 30, 2);
    }
    this.bg[vi] = cv;
    return cv;
  }
  // ---------- dünya ----------
  world(g, now) {
    const c = this.c,
      th = THEMES[g.vi],
      W = this.W,
      Hs = this.Hs;
    c.save();
    // gemi yalpası: dünya ufkun ortası çevresinde döner
    if (g.tilt) {
      c.translate(W / 2, this.yH + 200);
      c.rotate(g.tilt);
      c.translate(-W / 2, -this.yH - 200);
    }
    // ufuk biraz aşağı yukarı (dalga)
    const bob = g.tilt ? sin(now * 1.3) * 6 : 0;
    const bg = this.background(g.vi);
    c.drawImage(bg, -40, bob - 70 + 70);
    if (!th.indoor) this.sea(now, th);
    // zemin (pistlerin çevresi)
    const zN = this.nearZ(),
      zF = PIT_Z + 60;
    let gr = c.createLinearGradient(0, this.yH, 0, Hs);
    gr.addColorStop(0, th.indoor ? '#120a05' : th.floor);
    gr.addColorStop(1, th.floor);
    c.fillStyle = gr;
    this.quad(-400, 400, zN - 40, zF + 400);
    c.fill();
    if (!th.indoor) this.deckBoards(zN, zF + 300, th);
    if (th.neighbors) for (const o of [-126, -63, 63, 126]) this.neighbor(o, zN, th);
    this.lane(zN, th, g);
    if (!th.indoor) this.rails(zN, th, now);
    this.masking(g, th, now);
    this.objects(g, now);
    if (th.night) this.nightLight(g, now, th);
    c.restore();
    if (th.storm) this.storm(now);
  }
  sea(now, th) {
    if (this.low) return;
    const c = this.c,
      y0 = this.yH - 20;
    c.strokeStyle = th.storm ? 'rgba(210,230,255,0.25)' : 'rgba(255,255,255,0.35)';
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 14; i++) {
      const y = y0 + i * 14 + ((now * 10) % 14),
        x = ((i * 137 + now * (th.storm ? 60 : 20)) % (this.W + 200)) - 100;
      c.moveTo(x, y);
      c.lineTo(x + 40 + i * 3, y);
    }
    c.stroke();
  }
  deckBoards(zN, zF, th) {
    const c = this.c;
    c.strokeStyle = 'rgba(0,0,0,0.22)';
    c.lineWidth = 1.5;
    c.beginPath();
    for (let x = -300; x <= 300; x += 9) {
      if (abs(x) < GUTTER_OUT + 6) continue;
      const a = this.P(x, zN),
        b = this.P(x, zF);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
    }
    for (let z = Math.ceil(zN / 70) * 70; z < zF; z += 70) {
      const a = this.P(-300, z),
        b = this.P(-GUTTER_OUT - 6, z),
        d = this.P(GUTTER_OUT + 6, z),
        e = this.P(300, z);
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      c.moveTo(d[0], d[1]);
      c.lineTo(e[0], e[1]);
    }
    c.stroke();
  }
  rails(zN, th, now) {
    // güverte korkulukları ve can simitleri
    const c = this.c;
    for (const sx of [-1, 1]) {
      const x = sx * 150;
      c.fillStyle = th.rail;
      for (let z = Math.ceil((zN + 20) / 60) * 60; z < PIT_Z + 200; z += 60) {
        const a = this.P(x, z, 0),
          b = this.P(x, z, 34);
        c.fillRect(a[0] - a[2] * 0.8, b[1], a[2] * 1.6, a[1] - b[1]);
      }
      c.strokeStyle = th.rail;
      c.lineWidth = 3;
      c.beginPath();
      for (const y of [34, 20]) {
        const a = this.P(x, max(zN + 20, 0), y),
          b = this.P(x, PIT_Z + 200, y);
        c.moveTo(a[0], a[1]);
        c.lineTo(b[0], b[1]);
      }
      c.stroke();
      for (const z of [200, 480]) {
        const [px, py, s] = this.P(x, z, 22);
        if (s < 0.6) continue;
        c.lineWidth = s * 3.5;
        c.strokeStyle = '#f2f2f2';
        c.beginPath();
        c.arc(px, py, s * 7, 0, TAU);
        c.stroke();
        c.strokeStyle = '#e2352c';
        c.setLineDash([s * 5, s * 6]);
        c.stroke();
        c.setLineDash([]);
      }
    }
  }
  neighbor(ox, zN, th) {
    // komşu pist: ahşap, oluklar, uzakta lobutlar
    const c = this.c;
    c.fillStyle = th.wood[2];
    this.quad(ox - LANE_HALF, ox + LANE_HALF, zN, HEAD_Z + 40);
    c.fill();
    c.fillStyle = 'rgba(0,0,0,0.35)';
    this.quad(ox - LANE_HALF, ox + LANE_HALF, zN, HEAD_Z + 40);
    c.fill();
    c.fillStyle = '#111';
    this.quad(ox - GUTTER_OUT, ox - LANE_HALF, zN, PIT_Z);
    c.fill();
    this.quad(ox + LANE_HALF, ox + GUTTER_OUT, zN, PIT_Z);
    c.fill();
    c.fillStyle = '#050302';
    this.quad(ox - GUTTER_OUT, ox + GUTTER_OUT, HEAD_Z + 40, PIT_Z + 40);
    c.fill();
    for (let i = 9; i >= 0; i--) {
      const [x, z] = SPOTS[i];
      this.standPin(ox + x, z, 0, 0.75);
    }
  }
  lane(zN, th, g) {
    const c = this.c,
      zEnd = HEAD_Z + 46;
    // oluklar
    for (const sx of [-1, 1]) {
      const g2 = c.createLinearGradient(0, this.yH, 0, this.Hs);
      g2.addColorStop(0, '#0a0a0c');
      g2.addColorStop(1, '#2d2f36');
      c.fillStyle = g2;
      this.quad(sx * LANE_HALF, sx * (LANE_HALF + 9.25), zN, PIT_Z);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.08)';
      this.quad(sx * (LANE_HALF + 4), sx * (LANE_HALF + 5.4), zN, PIT_Z);
      c.fill();
      // oluk dışı kapak (ahşap / kenar)
      c.fillStyle = th.indoor ? '#2a1a10' : '#6e5a3c';
      this.quad(sx * (LANE_HALF + 9.25), sx * (GUTTER_OUT + 6), zN, PIT_Z);
      c.fill();
    }
    // tahtalar (dönüşümlü renk)
    const g1 = c.createLinearGradient(0, this.yH, 0, this.Hs);
    g1.addColorStop(0, th.wood[2]);
    g1.addColorStop(0.35, th.wood[0]);
    g1.addColorStop(1, th.wood[1]);
    c.fillStyle = g1;
    this.quad(-LANE_HALF, LANE_HALF, zN, zEnd);
    c.fill();
    c.fillStyle = 'rgba(120,60,10,0.12)';
    for (let k = 0; k < 39; k += 2) {
      const x0 = -LANE_HALF + k * BOARD;
      this.quad(x0, x0 + BOARD, zN, HEAD_Z - 10);
      c.fill();
    }
    // lobut alanı (daha açık akçaağaç)
    c.fillStyle = th.deck;
    this.quad(-LANE_HALF, LANE_HALF, HEAD_Z - 10, zEnd);
    c.fill();
    // tahta çizgileri
    if (!this.low) {
      c.strokeStyle = 'rgba(70,35,8,0.22)';
      c.lineWidth = 1;
      c.beginPath();
      for (let k = 1; k < 39; k++) {
        const x = -LANE_HALF + k * BOARD,
          a = this.P(x, max(zN, -40)),
          b = this.P(x, zEnd);
        c.moveTo(a[0], a[1]);
        c.lineTo(b[0], b[1]);
      }
      c.stroke();
    }
    // parlak yağ yansıması (ortada)
    const gl = c.createLinearGradient(0, this.yH, 0, this.Hs);
    gl.addColorStop(0, 'rgba(255,255,255,0.18)');
    gl.addColorStop(0.5, 'rgba(255,255,255,0.03)');
    gl.addColorStop(1, 'rgba(255,255,255,0.1)');
    c.fillStyle = gl;
    this.quad(-LANE_HALF * 0.55, LANE_HALF * 0.55, zN, g.V.oil);
    c.fill();
    // faul çizgisi
    c.fillStyle = '#1d0c06';
    this.quad(-LANE_HALF - 9.25, LANE_HALF + 9.25, -0.8, 0.8);
    c.fill();
    // yaklaşma alanı (faul çizgisinin gerisi)
    c.fillStyle = 'rgba(0,0,0,0.12)';
    this.quad(-LANE_HALF, LANE_HALF, zN, -0.8);
    c.fill();
    // noktalar (7 ft) ve oklar (15 ft)
    c.fillStyle = '#3b1a0a';
    for (const b of [3, 5, 8, 11, 14]) {
      for (const sx of [-1, 1]) {
        const [px, py, s] = this.P(sx * (LANE_HALF - b * BOARD + BOARD / 2), 84);
        c.beginPath();
        c.ellipse(px, py, s * 0.45, s * 0.2, 0, 0, TAU);
        c.fill();
      }
    }
    for (const b of [5, 10, 15, 20, 25, 30, 35]) {
      const x = -LANE_HALF + (b - 0.5) * BOARD,
        z = 192 - abs(b - 20) * 2.4;
      const a = this.P(x, z),
        l = this.P(x - 0.55, z - 7),
        r = this.P(x + 0.55, z - 7);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(l[0], l[1]);
      c.lineTo(r[0], r[1]);
      c.closePath();
      c.fill();
    }
    // lobut yerleri
    c.fillStyle = 'rgba(120,40,20,0.35)';
    for (const [x, z] of SPOTS) {
      const [px, py, s] = this.P(x, z);
      c.beginPath();
      c.ellipse(px, py, s * 1.1, s * 0.32, 0, 0, TAU);
      c.fill();
    }
    // yan tamponlar (kickback)
    for (const sx of [-1, 1]) {
      c.fillStyle = th.indoor ? '#3a2416' : '#5a4630';
      this.wallX(sx * GUTTER_OUT, HEAD_Z - 30, PIT_Z + 30, 0, 26);
      c.fill();
      c.fillStyle = 'rgba(0,0,0,0.25)';
      this.wallX(sx * GUTTER_OUT, HEAD_Z - 30, PIT_Z + 30, 20, 26);
      c.fill();
    }
    // çukur
    c.fillStyle = '#050302';
    this.quad(-GUTTER_OUT, GUTTER_OUT, zEnd, PIT_Z + 40);
    c.fill();
  }
  masking(g, th, now) {
    // lobut makinesinin önündeki pano: salon adı ve çapa süsleri
    const c = this.c,
      z = PIT_Z + 30,
      x0 = -GUTTER_OUT - 6,
      x1 = GUTTER_OUT + 6;
    const a = this.P(x0, z, 26),
      b = this.P(x1, z, 70);
    const w = b[0] - a[0],
      h = a[1] - b[1];
    c.fillStyle = '#0a0604';
    c.fillRect(a[0], b[1] - h * 0.4, w, h * 1.4);
    const gr = c.createLinearGradient(0, b[1], 0, a[1]);
    gr.addColorStop(0, th.sign);
    gr.addColorStop(1, '#0d0604');
    c.fillStyle = gr;
    c.fillRect(a[0] + w * 0.02, b[1], w * 0.96, h);
    c.strokeStyle = '#ffd36a';
    c.lineWidth = max(1.5, h * 0.04);
    c.strokeRect(a[0] + w * 0.04, b[1] + h * 0.08, w * 0.92, h * 0.84);
    const s = h / 44;
    this.text('POPEYE', a[0] + w / 2, b[1] + h * 0.38, 16 * s, '#ffe58a', w * 0.7);
    this.text('BOWL', a[0] + w / 2, b[1] + h * 0.72, 13 * s, '#fff6d8', w * 0.5);
    // çapalar
    for (const sx of [0.13, 0.87]) this.anchorIcon(a[0] + w * sx, b[1] + h * 0.5, h * 0.3);
    // pano üstü ışıklar
    c.fillStyle = th.light || '#fff2c0';
    for (let i = 0; i < 6; i++) {
      const on = (now * 3 + i) % 6 < 3;
      c.globalAlpha = on ? 0.95 : 0.3;
      c.beginPath();
      c.arc(a[0] + w * (0.1 + i * 0.16), b[1] - h * 0.18, max(1.5, h * 0.05), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }
  anchorIcon(x, y, r) {
    const c = this.c;
    c.save();
    c.strokeStyle = '#ffd36a';
    c.lineWidth = max(1, r * 0.16);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(x, y - r * 0.75, r * 0.2, 0, TAU);
    c.moveTo(x, y - r * 0.55);
    c.lineTo(x, y + r * 0.8);
    c.moveTo(x - r * 0.45, y - r * 0.3);
    c.lineTo(x + r * 0.45, y - r * 0.3);
    c.moveTo(x - r * 0.75, y + r * 0.25);
    c.quadraticCurveTo(x - r * 0.6, y + r * 0.85, x, y + r * 0.85);
    c.quadraticCurveTo(x + r * 0.6, y + r * 0.85, x + r * 0.75, y + r * 0.25);
    c.stroke();
    c.restore();
  }
  // ayakta lobut (taban noktası x,z)
  standPin(x, z, wob = 0, dim = 1, now = 0, refl = false) {
    const c = this.c,
      [px, py, s] = this.P(x, z);
    if (s <= 0.2 || py < this.yH - 5) return;
    const img = this.pinImg,
      w = (img.width / 24) * s,
      h = (img.height / 24) * s;
    if (refl && !this.low) {
      c.save();
      c.globalAlpha = 0.16;
      c.translate(px, py);
      c.scale(1, -0.55);
      c.drawImage(img, -w / 2, -h + 4 * s / 24, w, h);
      c.restore();
    }
    // gölge
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath();
    c.ellipse(px + s * 0.6, py, s * 2.6, s * 0.7, 0, 0, TAU);
    c.fill();
    c.save();
    c.translate(px, py);
    if (wob) c.rotate(sin(now * 34) * wob * 0.16);
    if (dim < 1) c.globalAlpha = dim;
    c.drawImage(img, -w / 2, -h + (4 / 24) * s, w, h);
    c.restore();
  }
  // yatan / uçan lobut
  downPin(p, now) {
    const c = this.c,
      L = 7.5,
      lift = p.h + 2.4,
      pitch = p.h > 0 ? p.h * 0.18 + p.rot : 0,
      ax = sin(p.rot) * cos(pitch) * L,
      az = cos(p.rot) * cos(pitch) * L,
      ay = sin(pitch) * L;
    const base = this.P(p.x - ax, p.z - az, lift - ay),
      head = this.P(p.x + ax, p.z + az, lift + ay),
      mid = this.P(p.x, p.z, 0);
    if (mid[2] < 0.2 || head[1] < this.yH - 40) return;
    // gölge
    c.fillStyle = `rgba(0,0,0,${p.h > 0 ? 0.18 : 0.3})`;
    c.beginPath();
    c.ellipse(mid[0], mid[1], mid[2] * 6, mid[2] * 1.4, 0, 0, TAU);
    c.fill();
    const dx = head[0] - base[0],
      dy = head[1] - base[1],
      len = max(hypot(dx, dy), mid[2] * 5),
      ang = Math.atan2(dx, -dy),
      img = this.pinImg,
      w = (img.width / 24) * mid[2];
    c.save();
    c.translate(base[0], base[1]);
    c.rotate(ang);
    c.drawImage(img, -w / 2, -len * 1.05, w, len * 1.05);
    c.restore();
  }
  ball(b, skin, now, superBall) {
    const c = this.c,
      [px, py, s] = this.P(b.x, b.z, b.gutter ? 1.5 : BALL_R),
      r = BALL_R * s;
    if (s < 0.25) return;
    const [, gy] = this.P(b.x, b.z, b.gutter ? -2.5 : 0);
    // yansıma ve gölge
    if (!this.low && !b.gutter) {
      const g = c.createRadialGradient(px, gy + r * 0.6, 0, px, gy + r * 0.6, r);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(px, gy + r * 0.55, r * 0.9, r * 0.5, 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath();
    c.ellipse(px + r * 0.2, gy, r * 1.05, r * 0.3, 0, 0, TAU);
    c.fill();
    if (superBall) this.glow(px, py, r * 2.4, 'rgba(120,255,110,0.55)');
    const sk = SKINS[skin] || SKINS[0];
    const g = c.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.18, sk[0]);
    g.addColorStop(1, sk[1]);
    c.fillStyle = g;
    c.beginPath();
    c.arc(px, py, r, 0, TAU);
    c.fill();
    // mermer damarları
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(255,255,255,0.18)';
    c.lineWidth = r * 0.12;
    const rot = b.roll || 0;
    for (let i = 0; i < 3; i++) {
      const ph = rot + i * 2.1,
        yy = py + sin(ph) * r * 0.9;
      if (cos(ph) < 0) continue;
      c.beginPath();
      c.moveTo(px - r, yy + r * 0.2);
      c.quadraticCurveTo(px, yy - r * 0.35, px + r, yy + r * 0.1);
      c.stroke();
    }
    // parmak delikleri (dönerek görünür)
    for (const [ox, oph] of [
      [-0.22, 0],
      [0.22, 0],
      [0, 0.55],
    ]) {
      const ph = rot + oph + (b.spin || 0) * 0.2;
      const cz = cos(ph);
      if (cz < 0.1) continue;
      const hx = px + (ox + (b.spin || 0) * 0.15) * r,
        hy = py - sin(ph) * r * 0.85;
      c.fillStyle = '#05070c';
      c.beginPath();
      c.ellipse(hx, hy, r * 0.11, r * 0.11 * cz + 0.5, 0, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  objects(g, now) {
    const list = [];
    for (const p of g.pins) if (!p.gone) list.push([p.z, 'p', p]);
    if (g.ball && g.ballVisible) list.push([g.ball.z - (g.ball.gutter ? 0 : 0), 'b', g.ball]);
    list.sort((a, b) => b[0] - a[0]);
    for (const [, k, o] of list) {
      if (k === 'b') this.ball(o, g.skin, now, g.superBall);
      else if (o.up) this.standPin(o.x, o.z, o.wob, 1, now, true);
      else this.downPin(o, now);
    }
    // süpürme çubuğu
    if (g.sweep) {
      const c = this.c,
        z = HEAD_Z + 50 - g.sweep * 60;
      c.fillStyle = 'rgba(30,30,34,0.92)';
      const a = this.P(-GUTTER_OUT, z, 18),
        b = this.P(GUTTER_OUT, z, 0);
      c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      c.fillStyle = '#ffd24a';
      c.fillRect(a[0], a[1], b[0] - a[0], (b[1] - a[1]) * 0.18);
    }
  }
  nightLight(g, now, th) {
    const c = this.c;
    // pist üstü spot ışığı ve dönen fener huzmesi
    const [hx, hy, s] = this.P(0, HEAD_Z + 15);
    c.save();
    c.globalCompositeOperation = 'lighter';
    this.glow(hx, hy, 70 + s * 30, 'rgba(160,190,255,0.18)');
    const a = now * 0.7;
    c.fillStyle = 'rgba(255,240,180,0.05)';
    c.beginPath();
    c.moveTo(this.W * 0.75, this.yH - 120);
    c.arc(this.W * 0.75, this.yH - 120, 1800, a % TAU, (a % TAU) + 0.22);
    c.closePath();
    c.fill();
    c.restore();
    c.fillStyle = 'rgba(5,10,30,0.16)';
    c.fillRect(-60, -60, this.W + 120, this.Hs + 120);
  }
  storm(now) {
    const c = this.c;
    if (!this.low) {
      c.strokeStyle = 'rgba(190,210,255,0.35)';
      c.lineWidth = 1.5;
      c.beginPath();
      for (const r0 of this.rain) {
        const y = (r0.y + now * 950 * r0.s) % (this.Hs + 40),
          x = (r0.x + now * 160 * r0.s) % (this.W + 40);
        c.moveTo(x, y);
        c.lineTo(x - 7, y - 24 * r0.s);
      }
      c.stroke();
    }
    const f = (now % 8) / 8;
    if (f > 0.965) {
      c.fillStyle = `rgba(230,240,255,${(1 - f) * 8 * 0.4})`;
      c.fillRect(0, 0, this.W, this.Hs);
    }
  }
  // ---------- efektler (ekran koordinatı) ----------
  add(kind, x, y, vx, vy, life, extra) {
    const e = this.fx.find((e) => e.life <= 0);
    if (!e) return;
    Object.assign(e, { kind, x, y, vx, vy, life, dur: life, extra });
  }
  burst(kind, x, y, n, speed, life, extra) {
    n = this.low ? Math.ceil(n / 3) : n;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        s = speed * (0.4 + Math.random() * 0.8);
      this.add(kind, x, y, cos(a) * s, sin(a) * s - speed * 0.3, life * (0.6 + Math.random() * 0.6), extra ?? (Math.random() * 6) | 0);
    }
  }
  effects(dt) {
    const c = this.c;
    for (const e of this.fx) {
      if (e.life <= 0) continue;
      if (dt) {
        e.life -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.kind === 'confetti') (e.vy += 300 * dt), (e.vx *= 0.98);
        if (e.kind === 'chip') e.vy += 600 * dt;
        if (e.kind === 'smoke') (e.vx *= 0.97), (e.vy *= 0.97);
        continue;
      }
      const k = e.life / e.dur;
      if (e.kind === 'confetti') {
        c.fillStyle = ['#ff4d4d', '#ffd84a', '#4dd2ff', '#7cff6b', '#ff8af0', '#ffffff'][e.extra];
        c.save();
        c.translate(e.x, e.y);
        c.rotate(e.life * 9 + e.extra);
        c.fillRect(-5, -3, 10, 6);
        c.restore();
      } else if (e.kind === 'chip') {
        c.fillStyle = `rgba(255,250,240,${k})`;
        c.fillRect(e.x - 2, e.y - 2, 4, 4);
      } else if (e.kind === 'spark') {
        c.fillStyle = `rgba(160,255,140,${k})`;
        c.fillRect(e.x - 3, e.y - 3, 6, 6);
      } else if (e.kind === 'ring') {
        c.strokeStyle = `rgba(190,255,170,${k})`;
        c.lineWidth = 6 * k;
        c.beginPath();
        c.arc(e.x, e.y, (1 - k) * (e.extra || 80) + 6, 0, TAU);
        c.stroke();
      } else if (e.kind === 'label') {
        const [txt, col, size] = e.extra;
        c.save();
        c.globalAlpha = Math.min(1, k * 2);
        const pop = 1 + max(0, (k - 0.85) * 3);
        this.text(txt, e.x, e.y, size * pop, col);
        c.restore();
      }
    }
  }
  smoke() {
    const c = this.c;
    for (const e of this.fx)
      if (e.kind === 'smoke' && e.life > 0) {
        const k = e.life / e.dur;
        c.fillStyle = `rgba(230,230,235,${k * 0.5})`;
        c.beginPath();
        c.arc(e.x, e.y, 5 + (1 - k) * 10, 0, TAU);
        c.fill();
      }
  }
  // Popeye paneli (sol alt). Bekleme pozunda elinde bovling topu.
  popeye(x, y, state, now, super_, skin) {
    const id = { idle: 'p0', throw: 'p1', cheer: 'flex', spare: 'p3', sad: 'p4', super: 'p2' }[state] || 'p0';
    const bob = sin(now * 2.2) * 2;
    if (super_) this.glow(x, y, 120, 'rgba(120,255,110,0.45)');
    this.sprite(id, x, y + bob, state === 'cheer' ? 190 : 170);
    if (state === 'idle') {
      const sk = SKINS[skin] || SKINS[0],
        c = this.c,
        bx = x + 52,
        by = y + 44 + bob;
      const g = c.createRadialGradient(bx - 8, by - 9, 2, bx, by, 26);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.2, sk[0]);
      g.addColorStop(1, sk[1]);
      c.fillStyle = g;
      c.beginPath();
      c.arc(bx, by, 24, 0, TAU);
      c.fill();
      c.strokeStyle = '#120a05';
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = '#05070c';
      for (const [ox, oy] of [
        [-6, -8],
        [6, -8],
        [0, 4],
      ]) {
        c.beginPath();
        c.arc(bx + ox, by + oy, 3, 0, TAU);
        c.fill();
      }
    }
    if (!this.low && state === 'idle' && Math.random() < 0.05) this.add('smoke', x + 24, y - 34, 10 + Math.random() * 10, -30, 1.6, 0);
  }
  // küçük lobut şeması (ayakta olanlar dolu)
  rack(x, y, up, size = 13) {
    const c = this.c;
    SPOTS.forEach(([sx, sz], i) => {
      const px = x + (sx / 6) * size,
        py = y - ((sz - HEAD_Z) / 10.392) * size * 0.95;
      c.beginPath();
      c.arc(px, py, size * 0.42, 0, TAU);
      c.fillStyle = up.includes(i + 1) ? '#fffdf2' : 'rgba(255,255,255,0.12)';
      c.fill();
      c.strokeStyle = up.includes(i + 1) ? '#d6232a' : 'rgba(255,255,255,0.3)';
      c.lineWidth = 2;
      c.stroke();
    });
  }
}
