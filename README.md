# MedQR

O‘zbekcha · [Русский](README.ru.md) · [English](README.en.md)

MedQR tibbiy ta’lim uchun interaktiv anatomik atlas. Talaba mavzuni ochadi, 3D modelni aylantiradi va raqam yoki model sirti orqali tuzilmani tanlaydi. Yurakda 33 ta, bosh miyada 34 ta tuzilma izohlangan. Menyu, qidiruv va anatomik kartochkalar o‘zbek, rus va ingliz tillarida ishlaydi. Lotincha nomlar barcha tillarda ko‘rsatiladi.

[MedQR atlasini ochish](https://yoqubn.tashmedunitf.uz/MedQr/)

## Klinik simulyator

Med-Akson jamoasining **MedQR AI** bo‘limida talaba oltita xayoliy klinik holatdan birini tanlaydi, virtual bemordan anamnez yig‘adi va suhbatiga fikr-mulohaza oladi. Bemor javoblari va o‘quv bahosini server orqali Google Gemini tayyorlaydi. [MedQR AI’ni ochish](https://yoqubn.tashmedunitf.uz/MedQr/ai/)

## Atlasning mahalliy nusxasini ochish

`index.html` joylashgan loyiha papkasida `python3 -m http.server --bind 127.0.0.1 8000` buyrug‘ini bajaring. [Mahalliy atlas](http://localhost:8000/) Three.js va ikkala modelni shu kompyuterdan yuklaydi. Klinik simulyator uchun serverdagi Node.js xizmati va Gemini ulanishi ham kerak.

## Katalogdagi material

Har bir tizimda **Anatomiya**, **Gistologiya**, **Topografiya** va **Fiziologiya** yo‘nalishlari mavjud.

| Tizim | Ushbu nashrdagi interaktiv material |
| --- | --- |
| Tayanch-harakat tizimi | Ma’lumot kiritilmoqda |
| Yurak-qon tomir tizimi | Anatomiya → Yurak tuzilishi, 33 ta belgi |
| Nafas olish tizimi | Ma’lumot kiritilmoqda |
| Siydik chiqarish tizimi | Ma’lumot kiritilmoqda |
| Nerv sistemasi | Anatomiya → Bosh miya tuzilishi, 34 ta belgi |
| Limfa sistemasi | Ma’lumot kiritilmoqda |

Yurak-qon tomir tizimi anatomiyasidagi arteriyalar, venalar va qon aylanish mavzularining alohida 3D materiallari tayyorlanmoqda. Hozirgi modellar tashqi anatomiyani ko‘rsatadi. Yurak kameralari tashqi devorlarida belgilangan.

## Mavzuga to‘g‘ridan-to‘g‘ri o‘tish

Mahalliy server yuqoridagi Python buyrug‘i bilan ishga tushirilganida, quyidagi manzillar kerakli tuzilmani ochadi. Live Server boshqa port tanlasa, brauzerdagi haqiqiy manzilni ishlating.

- [Chap qorincha — *Ventriculus sinister*](http://localhost:8000/#/system/cardiovascular/anatomy/heart/model?part=lv)
- [Miya ko‘prigi — *Pons*](http://localhost:8000/#/system/nervous/anatomy/brain/model?part=pons)

Talabalar uchun QR kod tayyorlashda o‘sha sahifaning ularga ochiladigan **to‘liq URL** manzilini kodlang. Telefon uchun `localhost` telefonning o‘zini bildiradi. Auditoriya bo‘ylab tarqatiladigan QR uchun hammaga ochiladigan server manzilidan foydalaning.

## Hujjatlar

- [Foydalanuvchi qo‘llanmasi](QOLLANMA.md) — o‘qituvchi va talaba uchun dars jarayoni, modelni ko‘rish va QR havolalar.
- [Texnik hujjat](TECHNICAL_DOCUMENTATION.md) — ma’lumot shakli, 3D sahna, tanlash va yangilash tartibi.
- [Loyiha tuzilishi](PROJECT_STRUCTURE.md) — papkalar va ularning vazifalari.

## Modellar va mualliflik

**Yurak.** Asl GLB metama’lumotida manba `grab3d.com`, muallif yozuvi «Created by grab3d» va litsenziya **CC0-1.0** deb ko‘rsatilgan. MedQR uchun tashqi tuzilmalar belgilandi va izohlar tayyorlandi. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

**Bosh miya.** *human-brain*, muallif **Yash_Dandavate**. Asl model litsenziyasi **Creative Commons Attribution 4.0 International**. MedQR uchun model sirtida raqamli belgilar va tanlash hududlari aniqlandi, anatomik izohlar va sahna yoritishi qo‘shildi. Asl geometriya va teksturalar saqlandi. Modelni qayta tarqatganda muallifni, manbani, litsenziyani va kiritilgan o‘zgarishlarni ko‘rsating. [Asl model](https://sketchfab.com/3d-models/human-brain-e073c2590bc24daaa7323f4daa5b7784) · [Muallif](https://sketchfab.com/Yash_Dandavate) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
