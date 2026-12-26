// 10 frame bovling puanı. rolls: her atışta devrilen lobut sayısı.
// Dönen: frames[10] = { marks: ['X','/','-','7',...], total: birikimli puan ya da null }
export function score(rolls) {
  const frames = [];
  let i = 0,
    sum = 0;
  for (let f = 0; f < 10; f++) {
    const fr = { marks: [], total: null };
    frames.push(fr);
    if (i >= rolls.length) continue;
    if (f < 9) {
      if (rolls[i] === 10) {
        fr.marks = ['', 'X'];
        if (rolls.length > i + 2) fr.total = sum += 10 + rolls[i + 1] + rolls[i + 2];
        i += 1;
      } else {
        const a = rolls[i],
          b = rolls[i + 1];
        fr.marks = [mark(a)];
        if (b == null) {
          i += 1;
          continue;
        }
        fr.marks.push(a + b === 10 ? '/' : mark(b));
        if (a + b === 10) {
          if (rolls.length > i + 2) fr.total = sum += 10 + rolls[i + 2];
        } else fr.total = sum += a + b;
        i += 2;
      }
    } else {
      // 10. frame: en çok 3 atış
      const r = rolls.slice(i, i + 3);
      let pinsUp = 10;
      r.forEach((v, k) => {
        if (v === 10 && pinsUp === 10) fr.marks.push('X');
        else if (v === pinsUp && pinsUp < 10) fr.marks.push('/');
        else fr.marks.push(mark(v));
        pinsUp = pinsUp - v === 0 ? 10 : pinsUp - v;
      });
      if (tenthDone(r)) fr.total = sum += r.reduce((a, b) => a + b, 0);
      i += r.length;
    }
  }
  return frames;
}
const mark = (v) => (v === 0 ? '-' : String(v));

// 10. frame bitti mi?
export function tenthDone(r) {
  if (r.length < 2) return false;
  if (r.length === 3) return true;
  return r[0] + r[1] < 10;
}

/** Oyun durumu: hangi frame, kaçıncı atış, yeni dizilim gerekir mi, oyun bitti mi */
export function position(rolls) {
  let i = 0;
  for (let f = 0; f < 9; f++) {
    if (i >= rolls.length) return { frame: f, ball: 0, rack: true, over: false };
    if (rolls[i] === 10) {
      i++;
      continue;
    }
    if (i + 1 >= rolls.length) return { frame: f, ball: 1, rack: false, over: false };
    i += 2;
  }
  const r = rolls.slice(i);
  if (tenthDone(r)) return { frame: 9, ball: r.length, rack: false, over: true };
  const ball = r.length;
  // 10. framede strike ya da spare sonrası yeni dizilim
  let rack = ball === 0;
  if (ball === 1) rack = r[0] === 10;
  if (ball === 2) rack = r[0] === 10 ? r[1] === 10 : r[0] + r[1] === 10;
  return { frame: 9, ball, rack, over: false };
}

export function finalScore(rolls) {
  const fr = score(rolls);
  let last = 0;
  for (const f of fr) if (f.total != null) last = f.total;
  return last;
}
