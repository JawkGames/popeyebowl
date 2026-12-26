# Popeye Bowl

- Dikey (portrait) bovling, Phaser 4 (yalnız döngü + yükleyici) üstünde canvas 2D perspektif çizim. Ekran 720 geniş; yükseklik cihaz oranına göre 1080-1640 (`main.js` Hs).
- Fizik `js/physics.js` (saf modül, inç/saniye, node'da da çalışır), puan `js/score.js` (10 frame), salonlar `js/venues.js` (veri tabanlı: yağ, kanca, yalpa, yıldız puanları), çizim `js/view.js` (kamera topu izler), akış / kontroller / arayüz `js/main.js`, diller `js/i18n.js` (16 dil, yeni yazı = anahtar + tüm dillere çeviri).
- Her değişiklikte `js/config.js` `C.surum` artır. Reklam kimlikleri yalnız `AD_CONFIG`'de (gerçek, test kimliği yok).
- Fizik / salon değeri değişince `node tools/check-bowl.mjs` çalıştır: cebe giden kancalı atış çoğunlukla strike, süper top her zaman strike, oluk topu lobut devirmez.
- Görseller: `python3 tools/assets.py` (atlas, kapak, simge, logo). Pist, lobut, top kodla çizilir; logo yazısı yalnız Lilita One fontuyla dizilir.
- Android hazırlığı `scripts/hazirla.js` (paket com.jawk.popeyebowl, dikey, uses-feature hep required=false, R8). `android.yml` yalnız elle çalışır.
- Test: `npm test` = `tools/check-bowl.mjs` (bot) + `tools/smoke.mjs` (tarayıcısız taklitle tüm ekranlar ve 4 salonda tam oyun; `window.__bowl` test kancası yalnız tarayıcıda).
