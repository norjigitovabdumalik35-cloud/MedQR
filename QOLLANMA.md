# MedQR foydalanuvchi qo‘llanmasi

O‘zbekcha · [Русский](QOLLANMA.ru.md) · [English](QOLLANMA.en.md)

## Birinchi darsni ochish

1. [MedQR atlasini](https://yoqubn.tashmedunitf.uz/MedQr/) brauzerda oching yoki [MedQR QR-kodini](assets/images/medqr-qr.png) skanerlang. Taqdimotda yuqori menyudan **Demo kirish → Demo hisob bilan kirish** tugmalarini bosing. Mehmon sifatida ham darhol darsni boshlashingiz mumkin.
2. **Yurak-qon tomir tizimi → Anatomiya → Yurak tuzilishi** yo‘lidan yuring va 3D modelni oching.
3. Modelni old tomondan ko‘ring. Ro‘yxatdan **Chap qorincha**ni tanlang yoki modelda uning raqamini bosing. Kartochkadagi o‘zbekcha nomni lotincha *Ventriculus sinister* bilan solishtiring.
4. Modelni aylantiring va cho‘qqi tomon davom etadigan tashqi devorni kuzating. Kartochkadagi batafsil ma’lumotdan chap qorinchaning qon aylanishidagi vazifasini o‘qing.
5. **Nerv sistemasi → Anatomiya → Bosh miya tuzilishi** mavzusiga o‘ting. Qidiruvga **Pons** deb yozib, ko‘prikni toping. Atlasda ko‘prik va unga qo‘shni uzunchoq miya alohida belgilangan.

## 3D model bilan ishlash

| Amal | Sichqonchada | Sensorli ekranda |
| --- | --- | --- |
| Modelni aylantirish | Chap tugmani ushlab suring | Bir barmoq bilan suring |
| Yaqinlashtirish yoki uzoqlashtirish | G‘ildirakni aylantiring | Ikki barmoqni yoying yoki yaqinlashtiring |
| Ko‘rinishni yon tomonga siljitish | O‘ng tugmani ushlab suring | Ikki barmoqni birga suring |
| Tuzilmani tanlash | Raqam, ro‘yxatdagi nom yoki tekshirilgan sirt nuqtasini bosing | Shu elementga bir marta teging |

O‘rganmoqchi bo‘lgan qism boshqa tomonda qolgan bo‘lsa, uning nomini **Tuzilmalar** ro‘yxatidan tanlang. **O‘ng** va **chap** anatomik holatdagi insonning tomonlarini bildiradi. **Sig‘dirish** modelni ekranga sig‘diradi, **Markazga olish** uni markazga qaytaradi, **↺** boshlang‘ich ko‘rinishni tiklaydi.

**Raqamlar** tugmasi nishonlarni vaqtincha yashiradi va qayta ko‘rsatadi. **Belgilar darajasi** orqali butun a’zo, asosiy qismlar, mayda qismlar yoki barcha darajalarni tanlang. **Ma’lumot** panelida tavsif, joylashuv, tuzilish va vazifa berilgan. **Batafsil ma’lumot** bandida klinik ahamiyat va manbalar ochiladi.

**Tashqi modelni o‘qish.** Yurakda «chap qorincha» belgisi tashqi devorda turadi. Modelda klapan tavaqalari, pay ipchalari va devor qatlamlarining chegaralari ko‘rsatilmagan. Bosh miyadagi chuqur yadrolar va miyachaning yaproqsimon tuzilishi ham bu modelda alohida ajralmaydi.

## Qidiruv

Tizim, fan, mavzu yoki anatomik tuzilma nomini kiriting. Masalan, `chap qorincha`, `ventriculus sinister` va `left ventricle` bir tuzilmaning uch tildagi qidiruv variantlaridir. Klaviaturada pastga yoki yuqoriga yo‘nalish tugmasi bilan natijani tanlang, **Enter** bilan oching, **Esc** bilan natijalar oynasini yoping.

Mavzuda «Ma’lumot kiritilmoqda» chiqsa, u katalogga kiritilgan va mazmuni hali tayyorlanmoqda. O‘quv materiali mavjud bo‘lgan ikki yo‘l [katalog jadvali](README.md)da berilgan.

## Virtual bemor bilan mashg‘ulot

1. Atlas menyusidan **MedQR AI** bo‘limini oching yoki qidiruvga **virtual bemor** deb yozib, **Enter** tugmasini bosing. Simulyatorda klinik holatni tanlang.
2. Yuqorida mashg‘ulot tilini tanlang. Shifokor rolida bitta savol yuboring. Matn Google Gemini xizmatida qayta ishlanadi. Mashqda faqat xayoliy holat ma’lumotlarini kiriting.
3. Bemorning javobidan so‘ng baholash panelida izohlarni ko‘ring. Yakunlash tugmasi mashg‘ulot hisobotini ochadi. Ball o‘quv uchun fikr-mulohaza beradi.
4. **Suhbatlar tarixi** orqali avvalgi yozishma, baho va yakuniy hisobotni oching. Tugallanmagan mashg‘ulotni davom ettirishingiz mumkin. **Qayta boshlash** yoki yangi holat tanlash avvalgi suhbatni tarixda saqlaydi.
5. Tarix serverda saqlanadi va shu brauzerning cookie fayliga bog‘lanadi. Sayt cookie fayllarini o‘chirsangiz, avvalgi tarixga kirish yo‘qoladi. Umumiy kompyuterda bir brauzer profilidan foydalanganlar bir tarixni ko‘radi.

## O‘qituvchi uchun QR havola

1. Ulashiladigan sahifani talabalar kira oladigan server manzilida oching.
2. Butun mavzuga havola kerak bo‘lsa, mavzu sahifasining URL manzilini nusxalang. Muayyan tuzilma uchun model sahifasining `/model?part=` bilan tugaydigan manzilidan foydalaning. Chap qorincha uchun yakuniy fragment `#/system/cardiovascular/anatomy/heart/model?part=lv`.
3. QR tayyorlash vositasida to‘liq URLni, shu jumladan `#` belgisi va undan keyingi qismni kiriting. Dars slaydi yoki tarqatmaga kodni joylang.
4. QRni talabaning telefonida skanerlab tekshiring. Kutilgan model va kartochka ochilishi lozim. Kompyuterdagi `localhost` manzilini boshqa qurilmaga ulashishda telefon va server bir tarmoqda bo‘lishi hamda URLda serverning telefon kira oladigan tarmoq manzili turishi kerak.

## Muammoni topish

| Kuzatilgan holat | Tekshirish |
| --- | --- |
| ZIP ichidan ochilganda sahifa to‘liq ishlamaydi | Butun arxivni chiqaring. `index.html`ni VS Code orqali **Open with Live Server** bilan oching. |
| Menyu ochiladi, 3D model yuklanmaydi | `assets/models/` ichidagi ikkala GLB fayli chiqarilganini tekshiring. Ilova ishlayotgan brauzerda WebGL va apparat tezlashtirish mavjudligini tekshiring. |
| QR kod kompyuterda ishlaydi, telefonda ochilmaydi | Telefonga kira oladigan URLni ishlating. Mobil internetdan ochiladigan dars uchun sayt ommaviy serverda bo‘lishi kerak. |
| Tanlangan nuqtada yirikroq tuzilma chiqadi | Aniq anatomik qismni uning raqami yoki nomidan tanlang. Materialda ayrim maydonlar faqat umumiy organ darajasida ajratilgan. |
| 3D model aylantirilganda raqam ko‘rinmay qoladi | Qism model orqasida qolgan bo‘lishi mumkin. Modelni aylantiring yoki nomni ro‘yxatdan tanlang. |
