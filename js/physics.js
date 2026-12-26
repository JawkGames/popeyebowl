// Bovling fiziği (saf modül, node'da da çalışır). Birim: inç ve saniye. Pist kuşbakışı: x yana (sağ +), z ileri (faul çizgisi 0).
// Top: kayma + kanca (falso), gemi salınımı. Lobutlar: daire çarpışmaları, devrilme, havalanma, kenar tamponları, çukur.
export const LANE_HALF = 20.75; // pist yarı genişliği (41.5 inç)
export const GUTTER_OUT = 30; // oluk dışı / yan tampon
export const HEAD_Z = 720; // 1 numaralı lobut (60 ft)
export const PIT_Z = 772; // bu çizgiden sonrası çukur
export const BALL_R = 4.3;
export const PIN_R = 2.4;
export const PIN_H = 15;
const DOWN_R = 3.3; // yatan lobutun çarpışma payı (boyu uzun)
const BALL_M = 7.2;
const PIN_M = 1.55;
const KNOCK = 16; // bu hızın üstündeki darbe lobutu devirir
const G = 386; // yerçekimi (inç/s²)
export const STEP = 1 / 240;

// standart dizilim: 1 önde, 7-10 arkada (12 inç aralık)
export const SPOTS = [
  [0, 0],
  [-6, 10.392],
  [6, 10.392],
  [-12, 20.785],
  [0, 20.785],
  [12, 20.785],
  [-18, 31.177],
  [-6, 31.177],
  [6, 31.177],
  [18, 31.177],
].map(([x, z]) => [x, HEAD_Z + z]);

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function newPins(standing = null) {
  return SPOTS.map(([x, z], i) => ({
    n: i + 1,
    x,
    z,
    vx: 0,
    vz: 0,
    h: 0, // havada yükseklik
    vh: 0,
    up: standing ? standing.includes(i + 1) : true,
    gone: standing ? !standing.includes(i + 1) : false, // süpürüldü / çukura düştü
    rot: 0, // yatan lobutun yönü
    spin: 0,
    wob: 0, // sallanma (ayakta)
    late: 0, // gecikmeli düşme sayacı
    hit: 0,
  }));
}

/**
 * Atış: x0 başlangıç konumu, speed (inç/s), angle (radyan, + sağa), spin (-1..1, + sağa döner).
 * opt: { hook, oil, sway(t) -> yanal ivme, super }
 */
export function newBall(x0, speed, angle, spin, opt = {}) {
  return {
    x: x0,
    z: -6,
    vx: Math.sin(angle) * speed,
    vz: Math.cos(angle) * speed,
    spin,
    roll: 0, // görsel dönüş
    gutter: false,
    done: false,
    super: !!opt.super,
    m: opt.super ? BALL_M * 4 : BALL_M,
    t: 0,
  };
}

export function newThrow(pins, ball, venue, seed) {
  return {
    pins,
    ball,
    venue,
    r: rng(seed),
    t: 0,
    deckT: 0, // top lobutlara ulaştıktan sonraki süre
    over: false,
    firstHit: false,
  };
}

function knock(p, s, r, dir, toss) {
  p.up = false;
  p.h = 0.01;
  p.vh = Math.min(140, 20 + s * toss * (0.4 + r() * 0.6));
  p.rot = dir + (r() - 0.5) * 1.2;
  p.spin = (r() - 0.5) * 18;
}

// iki daire arası esnek çarpışma (m1, m2 kütle), e sekme. Dönen: normal yönde bağıl hız.
function collide(a, b, ra, rb, ma, mb, e, r, noise) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = Math.hypot(dx, dz),
    min = ra + rb;
  if (d >= min || d === 0) return 0;
  let nx = dx / d,
    nz = dz / d;
  if (noise) {
    const k = (r() - 0.5) * noise,
      c = Math.cos(k),
      s = Math.sin(k);
    [nx, nz] = [nx * c - nz * s, nx * s + nz * c];
  }
  const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  // iç içe geçmeyi ayır
  const over = min - d,
    ta = mb / (ma + mb),
    tb = ma / (ma + mb);
  a.x -= nx * over * ta;
  a.z -= nz * over * ta;
  b.x += nx * over * tb;
  b.z += nz * over * tb;
  if (rel <= 0) return 0;
  const j = ((1 + e) * rel) / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx;
  a.vz -= (j / ma) * nz;
  b.vx += (j / mb) * nx;
  b.vz += (j / mb) * nz;
  return rel;
}

/** Bir sabit adım. ev(olay, veri) sesler ve efektler için. */
export function step(T, dt, ev = () => {}) {
  const b = T.ball,
    V = T.venue,
    r = T.r;
  T.t += dt;
  // ---- top ----
  if (!b.done) {
    b.t += dt;
    if (!b.gutter) {
      // kanca: yağlı bölgede az, kuru bölgede tam; yavaş top daha çok döner
      const dry = b.z > V.oil ? 1 : 0.12;
      b.vx += b.spin * V.hook * dry * dt;
      if (V.sway) b.vx += V.sway(T.t) * dt;
      b.vz = Math.max(60, b.vz - 7 * dt);
      // pist kenarı: oluğa düşme (lobut alanında da)
      if (Math.abs(b.x) > LANE_HALF + 0.6) {
        b.gutter = true;
        b.vx = 0;
        b.x = Math.sign(b.x) * (LANE_HALF + 4.6);
        ev('gutter', b);
      }
    } else b.vz = Math.max(90, b.vz - 10 * dt);
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.roll += (Math.hypot(b.vx, b.vz) * dt) / BALL_R;
    if (b.z > PIT_Z + 30) {
      b.done = true;
      ev('pit', b);
    }
  }
  if (b.z > HEAD_Z - 12) T.deckT += dt;
  // ---- lobutlar ----
  const P = T.pins;
  if (!b.done && !b.gutter)
    for (const p of P) {
      if (p.gone || p.h > PIN_H * 0.7) continue;
      const rel = collide(b, p, BALL_R, p.up ? PIN_R : DOWN_R, b.m, PIN_M, p.up ? 0.62 : 0.4, r, 0.18);
      if (rel > 0) {
        if (b.super && !T.firstHit) {
          // ıspanak gücü: ilk temasta şok dalgası, yakındaki tüm lobutlar savrulur
          for (const q of P)
            if (q.up && !q.gone && q !== p) {
              const dx = q.x - b.x,
                dz = q.z - b.z,
                d = Math.hypot(dx, dz);
              if (d < 40) {
                const k = (40 - d) * 6 + 90;
                q.vx = (dx / d) * k + (r() - 0.5) * 40;
                q.vz = (dz / d) * k + 60;
                knock(q, k, r, Math.atan2(q.vx, q.vz), 1.2);
              }
            }
          ev('wave', b);
        }
        T.firstHit = true;
        if (p.up) {
          knock(p, rel, r, Math.atan2(p.vx, p.vz), b.super ? 1.6 : 0.55);
          if (b.super) (p.vx *= 1.3), (p.vz *= 1.3);
        }
        ev('pin', { p, rel, ball: true });
      }
    }
  for (let i = 0; i < P.length; i++) {
    const a = P[i];
    if (a.gone) continue;
    for (let j = i + 1; j < P.length; j++) {
      const c = P[j];
      if (c.gone || (a.up && c.up)) continue;
      if (Math.abs(a.h - c.h) > 7) continue;
      const rel = collide(a, c, a.up ? PIN_R : DOWN_R, c.up ? PIN_R : DOWN_R, PIN_M, PIN_M, 0.7, r, 0.5);
      if (rel <= 0) continue;
      // ayaktaki lobut: güçlü darbede devrilir, hafifte sallanır ve yerinde kalır
      for (const [p, q] of [
        [a, c],
        [c, a],
      ])
        if (p.up) {
          if (rel > KNOCK) knock(p, rel, r, Math.atan2(p.vx, p.vz), 0.35);
          else {
            p.vx = p.vz = 0;
            p.wob = Math.max(p.wob, rel / KNOCK);
            if (rel > KNOCK * 0.45 && r() < 0.35) p.late = 0.25 + r() * 0.5;
            q.vx *= -0.3;
            q.vz *= -0.3;
          }
        }
      ev('pin', { p: a, rel });
    }
  }
  for (const p of P) {
    if (p.gone) continue;
    if (p.up) {
      p.wob = Math.max(0, p.wob - dt * 1.4);
      if (p.late > 0 && (p.late -= dt) <= 0) {
        knock(p, 10, r, r() * 6.28, 0.2);
        p.vx = (r() - 0.5) * 20;
        p.vz = (r() - 0.5) * 20;
        ev('pin', { p, rel: 12, late: true });
      }
      continue;
    }
    // yatan / uçan lobut
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.rot += p.spin * dt;
    if (p.h > 0) {
      p.vh -= G * dt;
      p.h += p.vh * dt;
      if (p.h <= 0) {
        p.h = 0;
        if (p.vh < -60) ev('land', p);
        p.vh = 0;
      }
    }
    if (p.h === 0) {
      const sp = Math.hypot(p.vx, p.vz),
        f = Math.max(0, sp - 150 * dt) / (sp || 1);
      p.vx *= f;
      p.vz *= f;
      p.spin *= 1 - 2.5 * dt;
    }
    // yan tamponlar (lobut alanında) geri sektirir
    if (p.z > HEAD_Z - 30 && Math.abs(p.x) > GUTTER_OUT - 3) {
      p.x = Math.sign(p.x) * (GUTTER_OUT - 3);
      p.vx *= -0.55;
      ev('kick', p);
    }
    if (p.z > PIT_Z || p.z < HEAD_Z - 120) {
      p.gone = true;
      p.fell = true;
    }
  }
  // atış bitti mi?
  const still = P.every((p) => p.gone || (p.up ? p.late <= 0 && p.wob < 0.05 : Math.hypot(p.vx, p.vz) < 4 && p.h === 0));
  if ((b.done && still) || T.deckT > 5 || T.t > 14) T.over = true;
  if (b.done && T.deckT > 2.6 && P.every((p) => p.gone || p.up || Math.hypot(p.vx, p.vz) < 25)) T.over = true;
}

export const standing = (pins) => pins.filter((p) => p.up && !p.gone).map((p) => p.n);

// Komşu lobutlar (12 inç). Split: 1 numara düştü ve ayakta kalanlar en az iki ayrı gruba bölündü.
const NB = SPOTS.map((a, i) => SPOTS.map((b, j) => (i !== j && Math.hypot(a[0] - b[0], a[1] - b[1]) < 12.5 ? j + 1 : 0)).filter(Boolean));
export function isSplit(up) {
  if (up.includes(1) || up.length < 2) return false;
  const set = new Set(up),
    seen = new Set([up[0]]),
    st = [up[0]];
  while (st.length)
    for (const n of NB[st.pop() - 1])
      if (set.has(n) && !seen.has(n)) {
        seen.add(n);
        st.push(n);
      }
  return seen.size < up.length;
}
