// Salonlar (veri tabanlı). oil: yağlı bölgenin bittiği yer (inç), hook: kuru bölgede falso ivmesi,
// sway: gemi salınımı (inç/s², yanal), swayT: salınım periyodu (sn), stars: 1-2-3 yıldız puanı, music: müzik hızı.
export const VENUES = [
  { id: 'harbor', oil: 440, hook: 34, sway: 0, swayT: 1, stars: [80, 130, 180], music: 1 },
  { id: 'deck', oil: 430, hook: 34, sway: 7, swayT: 5.2, stars: [90, 140, 190], music: 1.06 },
  { id: 'lighthouse', oil: 360, hook: 42, sway: 0, swayT: 1, stars: [100, 150, 200], music: 0.92 },
  { id: 'storm', oil: 410, hook: 36, sway: 13, swayT: 3.6, stars: [100, 155, 205], music: 1.12 },
];
// salınım: iki dalganın toplamı (tahmin edilmesi kolay ama tekdüze değil)
export function swayAt(v, t) {
  if (!v.sway) return 0;
  const w = (Math.PI * 2) / v.swayT;
  return v.sway * (Math.sin(t * w) * 0.8 + Math.sin(t * w * 2.3 + 1.3) * 0.2);
}
export const starsFor = (v, s) => v.stars.filter((x) => s >= x).length;
