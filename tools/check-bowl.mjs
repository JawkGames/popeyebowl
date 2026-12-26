// Bot denetimi: puan hesabı + fizik. Kanca ile cebe (1-3 arası) giden atış çoğunlukla strike olmalı,
// ıspanaklı süper top ortaya yakın her atışta strike yapmalı, oluğa giden top lobut devirmemeli.
import { newPins, newBall, newThrow, step, standing, isSplit, STEP } from '../js/physics.js';
import { finalScore, position } from '../js/score.js';
import { VENUES } from '../js/venues.js';
let fail = 0;
const ok = (c, m) => {
  if (!c) {
    fail++;
    console.log('HATA:', m);
  }
};
ok(finalScore(Array(12).fill(10)) === 300, '300');
ok(finalScore(Array(21).fill(5)) === 150, '5 spare');
ok(finalScore([10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1]) === 167, 'karışık');
ok(position([...Array(18).fill(0), 5, 5]).rack, '10. frame spare dizilim');
ok(isSplit([7, 10]) && !isSplit([2, 4, 5]) && !isSplit([1, 7, 10]), 'split');
const run = (V, x0, speed, a, spin, seed, sup) => {
  const T = newThrow(newPins(), newBall(x0, speed, a, spin, { super: sup }), { oil: V.oil, hook: V.hook }, seed);
  while (!T.over) step(T, STEP);
  return { left: standing(T.pins).length, gutter: T.ball.gutter, t: T.t };
};
for (const V of VENUES) {
  // cebe varan açıyı bul (sağdan sola kanca)
  let best = null;
  for (let a = -0.05; a <= 0.05; a += 0.0005) {
    const b = newBall(10, 330, a, -0.8),
      T = newThrow(newPins(), b, { oil: V.oil, hook: V.hook }, 1);
    while (b.z < 715 && !b.done) step(T, STEP);
    if (!b.gutter && (!best || Math.abs(b.x - 3) < Math.abs(best.x - 3))) best = { a, x: b.x };
  }
  let s = 0;
  for (let k = 0; k < 20; k++) s += run(V, 10, 330, best.a, -0.8, k + 1).left === 0;
  ok(s >= 14, V.id + ' cep strike oranı düşük ' + s + '/20');
  let sup = 0;
  for (let k = 0; k < 10; k++) sup += run(V, (k - 5) * 1.2, 330, 0, 0, k + 3, true).left === 0;
  ok(sup === 10, V.id + ' süper top strike ' + sup + '/10');
  const g = run(V, 0, 300, 0.06, 0, 9);
  ok(g.gutter && g.left === 10, V.id + ' oluk');
  console.log(V.id, 'cep', s + '/20', 'süper', sup + '/10', 'atış süresi', g.t.toFixed(1) + ' sn');
}
if (fail) process.exit(1);
console.log('Bot denetimi geçti.');
