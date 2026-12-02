# MedQR xizmatini chiqarish va qaytarish

## Klinik simulyator

Simulyator `/MedQr/ai/` da ochiladi. Brauzer `/MedQr/ai/api/` orqali serverga murojaat qiladi. `ai/` ichidan faqat sahifa, JS, CSS va rasmlar ommaviy nashrga kiradi. Node 22 xizmati, klinik vaziyatlar va ichki qoidalar `~/.local/share/medqr/ai-backends/` ichida saqlanadi.

Provider sozlamalari uchun yo‘l `~/.config/medqr/ai.env`. Fayl egasi xizmat foydalanuvchisi bo‘lishi va huquqi `0600` bo‘lishi kerak. Systemd uni jarayon ishga tushganda o‘qiydi. Kalit `GEMINI_API_KEY`, model `GEMINI_MODEL` orqali beriladi. Sirlar ommaviy va xususiy nashr nusxalariga kirmaydi. Moderator daqiqalik yoki kunlik umumiy sarf limitini tanlamaganida ilova umumiy kvota qo‘ymaydi. Parallel so‘rov, takror xabar va xotira himoyalari ishlaydi. Providerning o‘z kvotalari uning hisobida boshqariladi.

Yangi API versiyasi `medqr-ai@8482.service` yoki `medqr-ai@8483.service` sifatida faqat loopback manzilida ishga tushadi. Eski suhbatlarni ko‘chirish davom etayotganda yangi nashr vaqtincha 8484-portni ham ishlatishi mumkin. Yig‘uvchi yangi API sog‘ligini tekshiradi, keyin tegishli UI va API yo‘nalishlarini birgalikda faollashtiradi. Faqat sayt matni, stil yoki rasm o‘zgarsa, ishlab turgan API jarayoni davom etadi. Ikkala API nusxasi systemd ajratgan xususiy holat papkasidagi `conversations.sqlite` bazasidan foydalanadi. Suhbatlar xizmat qayta ishga tushganda va yangi nashrga o‘tganda saqlanadi. Eski xotira versiyasidan birinchi o‘tishda, avvalgi xizmat ikki soatgacha ishlaydi. Shu muddatda brauzer amaldagi eski cookie bilan qaytsa, avvalgi mashg‘ulot tarixga olinadi. Qaytarish oldingi UI bilan uning API kodini ham tiklaydi.

Tashqi Nginx faqat `/MedQr/ai/api/` uchun alohida konfiguratsiya oladi. Ko‘pi bilan 32 KiB hajmli so‘rov qabul qilinadi, oqimli javoblar buferlanmasdan uzatiladi. AI xizmati uchun proxy bir vaqtda 80 ta faol HTTP so‘roviga ruxsat beradi. API javoblari umumiy keshga yozilmaydi. `/ai/api/health` lokal nusxada klinik baza va model konfiguratsiyasi tayyorligini ko‘rsatadi. Provider bilan haqiqiy aloqani alohida mashg‘ulot so‘rovi tekshiradi.

Ishlab turgan muhit uchun 1 000 ta faol mashg‘ulot va bir paytda 48 ta generatsiya tanlangan. Node eski avlod obyektlari uchun 320 MiB gacha heap ishlatadi, systemd jarayonlar guruhiga jami 512 MiB ajratadi. Lokal sinovda sun’iy provider ishlatilib, 1 000 ta odatiy sessiya va 48 ta parallel xabar bilan taxminan 103 MiB eng yuqori xotira sarfi kuzatildi. Haqiqiy provider kvotasi, tashqi tarmoq tezligi, har bir sessiyaning maksimal uzunligi va generatsiya kechikishi bu sinovdan alohida o‘lchanadi.

Tashqi manzil `https://yoqubn.tashmedunitf.uz/MedQr/`. QR havolalardagi `#` bilan boshlanadigan yo‘l brauzerda ishlaydi. Serverdagi mavjud Nginx /MedQr/ so‘rovlarini 127.0.0.1:8481 manziliga uzatadi. U yerda `medqr.service` nomli foydalanuvchi xizmati statik fayllarni yuboradi. TLS universitet shlyuzida tugaydi.

## Versiyani chiqarish

Quyidagi buyruqlarni `yoqub` foydalanuvchisi sifatida bajaring. Birinchi ko‘chirishda, tahrirlanadigan loyiha papkasi ustiga yangilanishni yozishdan oldin, hozir ishlayotgan versiyani ham `apply` orqali chiqaring. Shunda keyingi qaytarish eski manba papkasi o‘zgarganidan keyin ham ishlaydi.

```sh
cd /home/yoqub/MedQR
python3 tools/check_atlas.py .
node --experimental-default-type=module tools/check_routes.mjs .
python3 -B ops/verify.py --load-proof .
bash ops/deploy.sh apply .
```

`verify.py` vaqtinchalik papkada alohida lokal Nginx ochadi. `--load-proof` 50 ta bir vaqtlik so‘rov bilan bitta cheklangan sinovni yoqadi. Oddiy tekshiruv uchun bu parametrni olib tashlash mumkin. Nginx 1.18 foydalanuvchi nomidan ishga tushganda avval tizimning log papkasini ochishga urinib, ruxsat haqida xabar chiqarishi mumkin. Konfiguratsiya yuklangandan keyin xatolar stderr orqali systemd jurnaliga tushadi.

`deploy.sh apply` tayyor manba papkasini qabul qiladi. Versiya `~/.local/share/medqr/releases/<sha256>/` ichiga to‘liq yig‘ilgach, `current` havolasi atomar almashtiriladi. Xizmat konfiguratsiyasi o‘zgarganda skript uni tekshirib, ishlayotgan Nginx jarayoniga HUP yuboradi. Kontent yangilanganda havolani almashtirishning o‘zi yetarli. Skript lokal HTTP orqali bosh sahifaning xeshi va kesh sarlavhasini tekshiradi. Yakunda u aynan shu o‘zgarishni qaytarish buyrug‘ini chiqaradi.

```sh
bash /home/yoqub/MedQR/ops/deploy.sh rollback change.SNAPSHOT
systemctl --user status medqr.service
curl -sSI https://yoqubn.tashmedunitf.uz/MedQr/
```

`change.SNAPSHOT` o‘rniga skript chiqargan identifikatorni yozing. Versiyalar va konfiguratsiya nusxalari avvalgi holatga qaytish uchun saqlanadi. Eski versiya ochiq turgan brauzer ham avvalgi modelni yuklay olishi uchun `model-cache/` ichidagi nashr qilingan obyektlar saqlanadi.

## Trafik va kesh

HTML, JS, CSS va eski manzillardagi modellar uchun brauzer ETag orqali versiyani tekshiradi. Javob o‘zgarmaganda server 304 qaytaradi. Yig‘uvchi dasturdagi GLB manzillarini faylning SHA-256 xeshiga bog‘laydi. Bu manzillardagi obyektlar brauzer va umumiy keshlar uchun bir yil davomida `immutable`. Eski `assets/models/*.glb` havolalari ham ishlaydi.

Server gzip variantlarini chiqarish paytida tayyorlaydi. Oddiy to‘liq so‘rovda brauzer gzip qabul qilsa, siqilgan fayl uzatiladi. Bayt oralig‘i so‘ralganda server asl faylning shu qismini 206 bilan uzatadi. `Vary: Accept-Encoding` keshga ikki variantni ajratish imkonini beradi. Tashqi Nginxdagi mavjud `proxy_buffering off` katta javobni diskka yig‘ish xarajatini kamaytiradi.

Yurakning gzip nusxasi taxminan 16,7 MB, miyaniki 9,0 MB. Bir vaqtning o‘zida 50 ta foydalanuvchi sovuq keshdan yurakni ochsa, taxminan 835 MB uzatiladi. Aynan shu oqimga 100 Mbit/s foydali o‘tkazish tezligi ajratilganda uzatishning nazariy minimal vaqti 67 soniya, 1 Gbit/s tezlikda 6,7 soniya. Bu hisob shlyuz cheklovi, boshqa trafik, ushlanish va qurilmaning 3D tasvirni chizish vaqtini qamramaydi. Universitetning tashqi o‘tkazish tezligi lokal sinov orqali o‘lchanmaydi.

## GitHub bilan avtomatik sinxronlash

`medqr-git-sync.timer` serverdagi `~/MedQR` manbalarini taxminan har besh soniyada tekshiradi. Ishchi tarmoq `main` bo‘lganda o‘zgarishlarni commit qiladi va `origin/main` ga yuboradi. GitHub vaqtincha ochilmasa yoki server kaliti uchun yozish ruxsati berilmagan bo‘lsa, commitlar serverda saqlanadi va push bir daqiqadan so‘ng qayta sinab ko‘riladi. GitHub’da boshqa tarix paydo bo‘lsa, Git pushni rad etadi. Sinxronizator masofaviy tarixni majburan almashtirmaydi. Holatni `systemctl --user list-timers medqr-git-sync.timer`, natijani `journalctl --user -u medqr-git-sync.service -n 20` bilan ko‘ring.

Xizmat fayllari `ops/medqr-git-sync.service` va `ops/medqr-git-sync.timer`. Ular `~/.config/systemd/user/` ga o‘rnatiladi. Kalitning yopiq qismi foydalanuvchining `~/.config/medqr-git/` papkasida. Repozitoriyga yozish vakolati GitHub’dagi **Settings → Deploy keys → Allow write access** orqali beriladi. Saytga nashr chiqarish yuqoridagi `deploy.sh` orqali bajariladi.
