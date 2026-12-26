# Popeye Bowl — notlar (v0.02)

## Oynanış
- Dikey bovling, kamera topun arkasından izler, top lobutlara yaklaşınca yakınlaşır. 10 frame, standart puan (strike, spare, 10. framede ek atışlar).
- Kontrol: topun bulunduğu alt yarıda parmağı YUKARI kaydır = atış. Kaydırmanın ilk bölümünün yönü = nişan, sona doğru dönüşü = falso (sağa dönen kaydırma topu sağa kıvırır), hız = güç (230-430 inç/s). Yana sürükle ya da ◀ ▶ düğmeleri = topun yeri (±16 inç).
- Tarayıcı: fare aynı; ← → yer, A D açı, Z X falso (−1..+1, 0.5 adım), Boşluk / ↑ atış, S ıspanak, P duraklat, O tam ekran, Esc geri.
- Sonuç etiketleri uluslararası: Strike!, Spare!, Double!, Turkey!, 4X!.., Split!, 300!. Oluk ve sayılar dile göre.
- Ispanak ölçeri: strike +1, spare +0,5; 3 dolunca "Ispanak hazır" düğmesi. Yenince sonraki atış süper top: kütle ×4, +70 inç/s, ilk temasta 40 inçlik şok dalgası (lobutlar savrulur).
- 4 salon: Liman Salonu (kapalı salon, gün batımı penceresi), Gemi Güvertesi (gündüz, hafif yalpa), Fener Salonu (gece, kuru pist = daha çok kanca), Fırtına Güvertesi (gece, yağmur, şimşek, güçlü yalpa). Bir salonda 1 yıldız alınca sonraki açılır.
- Yıldız puanları: Liman 80/130/180, Güverte 90/140/190, Fener 100/150/200, Fırtına 100/155/205. Top görünümleri toplam yıldızla açılır: 0, 2, 4, 6, 8, 10, 12.
- Kayıt (localStorage `bowl.*`): açılan salon, salon rekorları, yıldızlar, top görünümü, öğretici görüldü mü, dil, ses.

## Fizik değerleri (js/physics.js, inç ve saniye)
- Pist 41,5 genişlik, oluk dışı 30, 1 numaralı lobut z=720 (60 ft), çukur z=772. Top yarıçapı 4,3 (kütle 7,2), lobut yarıçapı 2,4 (yatarken 3,3, kütle 1,55), lobut boyu 15.
- Kanca: yağlı bölgede (z < oil) %12, sonra tam: yanal ivme = falso × hook. Yalpa: yanal ivme = sway × (0,8 sin(ωt) + 0,2 sin(2,3ωt+1,3)). Ekranda dünya ufkun altında aynı yönde döner (0,0046 rad / inç·s⁻²).
- Devrilme: darbe 16 inç/s üstü. Altındaki darbede lobut sallanır, %35 olasılıkla 0,25-0,75 sn sonra düşer. Lobut-lobut sekme 0,7, top-lobut 0,62; çarpışma normaline küçük rastgele sapma (gerçekçi saçılma). Yatan lobut 150 inç/s² sürtünme, havalanır (yerçekimi 386), yan tamponlardan 0,55 ile seker.
- Atış biter: top çukura düştü ve lobutlar durdu, ya da top lobutlara vardıktan 5 sn sonra.
- Bot (tools/check-bowl.mjs): sağdan 0,8 falsoyla cebe giden atış her salonda 20'de 19-20 strike; düz cep ~%50.

## Reklam (AdMob, js/config.js AD_CONFIG)
| Tür | Kimlik | Kullanım |
| --- | --- | --- |
| Uygulama | ca-app-pub-7983529419004158~8994184883 | Android manifest (scripts/hazirla.js) |
| Geçiş (bowlgecis) | ca-app-pub-7983529419004158/8767274970 | Sonuç ekranından çıkarken (Tekrar oyna / Sonraki salon / Menü), en az 60 sn arayla, ödülden sonra 45 sn yok. Oyun ortasında asla. |
| Ödüllü (bowlodullu, 1 Ispanak) | ca-app-pub-7983529419004158/9874499203 | "Ispanak al": oyun başına 1, sonraki atış süper top. |
| Ödüllü geçiş (bowlodullugecis, 1 Tekrar) | ca-app-pub-7983529419004158/4828029968 | Kötü atıştan (≤3 lobut ya da oluk) sonra 7 sn "Atışı tekrarla": atış ve puan geri alınır. Oyun başına 1. |
- AdMob ana yayıncı hesabı (pub-7983529419004158), Android uygulaması "Popeye Bowl", mağazaya bağlı değil (Play kaydından sonra bağlanacak).
- maxAdContentRating Teen (13+), isTestMode false. Tarayıcıda reklam yok, ödül hemen verilir.
