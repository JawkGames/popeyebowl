# Popeye Bowl

## Görsel ve kod

- Popeye pozları (poses.png, flex.png), ıspanak kutusu (spinach.png): JawkGames/popeyefish ve popeyegolf projelerinin kaynak görselleri. Pist, lobutlar, bovling topu, salonlar, güverte, pano ve tüm efektler kodla çizilir (`js/view.js`, `tools/assets.py`).
- Reklam, platform, dil listesi ve Android hazırlık araçları JawkGames/popeyegolf'tan uyarlandı.
- Phaser 4, Phaser Studio, MIT. Bkz. lib/LICENSE.md.
- Lilita One, Juan Montoreano, SIL Open Font License 1.1. Bkz. lib/Lilita-OFL.txt.

## Sesler

Hepsi Ogg Vorbis. Kaynak: [Wyzowl SFX Kit](https://github.com/wyzowl/sfx-kit), CC0 1.0 (ticari kullanım serbest). Müzik: JawkGames'in mevcut döngüsü (`tide.ogg`), her salonda farklı hızda çalar.

| Dosya | Olay | Kaynak |
| --- | --- | --- |
| click.ogg | Düğme | interface/click-button-medium (popeyegolf üzerinden) |
| release.ogg | Top piste bırakıldı | impacts/impact-deep-soft |
| roll.ogg | Top yuvarlanma döngüsü (hıza göre ses / ton) | booms-and-bass/bass-rumble-long (0.6-3.6 sn, alçak geçiren, uçlarda yumuşak geçiş) |
| pin.ogg | Lobut çarpması | impacts/impact-medium-firm |
| pinheavy.ogg | Topun lobuta sert vuruşu | impacts/impact-heavy-firm |
| knock.ogg | Hafif lobut / tampon değmesi | foley/foley-wood-touch |
| crash.ogg | Strike çarpışması | impact-heavy-firm, impact-medium-firm, impact-medium-hard, impact-light-hard, foley-wood-touch katmanlı ve aralıklı karışım |
| gutter.ogg | Oluğa düşme | foley/foley-wood-slide |
| super.ogg | Ispanaklı süper atış | whooshes/whoosh-fast-hard |
| miss.ogg | Oluk sonucu | notifications/notification-failure-thud |
| pickup.ogg | Ispanak yendi | notifications/notification-success-sparkle (popeyegolf üzerinden) |
| birdie.ogg | Strike | notifications/notification-success-flourish |
| popper.ogg | Kutlama konfetisi | celebration/celebration-popper |
| applause.ogg | Double / Turkey, iyi oyun sonu | celebration/celebration-applause-small (kısaltıldı) |
| clear.ogg | Spare | notifications/notification-success-fanfare |
| bogey.ogg | Split, 0 | notifications/notification-failure-wobble |
| tick.ogg | Lobut sayısı, sonuç | writing-and-drawing/writing-pencil-tick |
| tide.ogg | Müzik | JawkGames döngüsü |
