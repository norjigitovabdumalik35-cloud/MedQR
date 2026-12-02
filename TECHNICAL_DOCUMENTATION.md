# MedQR texnik hujjati

O‘zbekcha · [Русский](TECHNICAL_DOCUMENTATION.ru.md) · [English](TECHNICAL_DOCUMENTATION.en.md)

## Ishlash muhiti

MedQR’ning anatomik atlas qismi brauzerda bajariladigan statik ilova. HTML, CSS, JavaScript ES modullari va GLB fayllari bitta HTTP yoki HTTPS manzilidan beriladi. Anatomik atlasni ishga tushirish uchun server tomonda ma’lumotlar bazasi, autentifikatsiya, API kaliti yoki paketlar yig‘ish jarayoni talab etilmaydi. Fayllarning nisbiy yo‘llari saqlansa, ilova saytning quyi papkasiga ham joylanadi.

3D tasvirni WebGL orqali Three.js r160 chizadi. `GLTFLoader` GLB sahnasini o‘qiydi, `OrbitControls` kamerani boshqaradi. Ularning mahalliy nusxalari va MIT litsenziyasi `vendor/three/` ichida. Brauzer 3D sahifani ko‘rsatishi uchun WebGL yoqilgan bo‘lishi kerak.

Atlas o‘zbek, rus va ingliz tillarida ishlaydi. `js/language.js` manzildagi `?lang=uz|ru|en` parametrini, so‘ng brauzer xotirasidagi `medqr.language` qiymatini tekshiradi. Dastlabki til o‘zbekcha. `js/atlas-copy.js` katalog va interfeys tarjimalarini beradi.

## Klinik simulyatorning ishlashi

`ai/` ichida simulyatorning brauzer fayllari joylashadi. Brauzer shu manzil ostidagi `api/` orqali Node.js xizmatiga ulanadi. Xizmat tanlangan holat bo‘yicha virtual suhbatni yuritadi va suhbat asosida Google Gemini’dan baho oladi. Tibbiy o‘quv holatlari, baholash qoidalari va provayder kaliti server tomonida saqlanadi.

Interfeys tilini `ai/i18n.js` boshqaradi, API so‘rovlarida `Accept-Language` yuboriladi. `session/start` yangi suhbat tilini belgilaydi. Suhbat, o‘quv bahosi va yakuniy hisobot shu tilda saqlanadi. `session/resume` saqlangan yozishmani asl tilida va bemor kartasini joriy interfeys tilida qaytaradi. `ai-server/history.js` tarixni SQLite bazasida saqlaydi. Uni brauzerga bog‘laydigan `HttpOnly` cookie demo kirishdan mustaqil ishlaydi.

## Katalog va manzillar

`js/data.js` tizimlar, fanlar va mavzularni bog‘laydi. Har bir mavzu `systemId`, `subjectId`, `id`, `title`, `modelId` yozuviga ega. `modelId` qiymati mavjud bo‘lsa, u `js/model-data.js` ichidagi model kalitiga mos keladi. Bo‘sh mavzu uchun `modelId: null` yoziladi va «Ma’lumot kiritilmoqda» holati ko‘rsatiladi.

| Qatlam | Kalitlarga misollar |
| --- | --- |
| Tizim | `cardiovascular`, `nervous` |
| Fan | `anatomy`, `histology`, `topography`, `physiology` |
| Mavzu | `heart`, `brain`, `arteries`, `veins`, `circulation` |
| Anatomik tuzilma | Yurakdagi `lv`, bosh miyadagi `pons` |

Masalan, `#/system/cardiovascular/anatomy/heart/model?part=lv` bir organ ichidagi tuzilmani manzillaydi. `part` qiymati modelning `items[].id` maydoniga mos keladi. URL fragmenti brauzer tomonidan o‘qiladi. Statik server chuqur havolalar uchun alohida HTML fayl yaratmaydi. QR kodga shu fragmenti bor to‘liq URL yoziladi.

## Model va annotatsiya

| Qism | Vazifasi |
| --- | --- |
| `assets/models/heart.glb` | Yurak geometriyasi, materiallar, teksturalar va 33 ta izohning sahna bilan bog‘lanishi |
| `assets/models/brain.glb` | Bosh miya geometriyasi, materiallar, teksturalar va 34 ta izohning sahna bilan bog‘lanishi |
| `js/model-data.js` | Model sahifasidagi ro‘yxat va ilmiy kartochkalar uchun GLB metama’lumotidan olingan ixcham yozuvlar |

Manba GLB ichidagi `asset.extras.atlasV2` obyektida to‘liq atlas ma’lumoti saqlanadi. Loyiha yonidagi JavaScript nusxasi kattaroq sirt diapazonlarini takrorlamaydi. Bosh sahifada qidiruv uchun ixcham `js/model-index.js` ishlatiladi. Qidiruv ruscha nomlarni `js/anatomy-names-ru.js` dan oladi. To‘liq kartochkalar va 3D kutubxonasi model sahifasida yuklanadi. Ruscha izohlar `js/heart-ru.js` va `js/brain-ru.js` fayllaridan tuzilma kaliti hamda bo‘lim kaliti bo‘yicha olinadi.

| Maydon | Mazmuni |
| --- | --- |
| `id`, `n` | Tuzilmaning barqaror kaliti va ko‘rinadigan raqami |
| `uz`, `en`, `la` | O‘zbekcha, inglizcha va lotincha nomlar |
| `parent`, `level` | Ota tuzilma va ierarxik daraja |
| `sections`, `sources` | Asl o‘zbekcha va inglizcha ilmiy tavsif bo‘limlari hamda manba havolalari |
| `node`, `primitive`, `triangle` | Asl glTF tuguni, mesh qismi va shu qism ichidagi noldan boshlangan uchburchak indeksi |
| `bary` | Uchburchakning uchta uchiga tegishli vaznlar. Ularning yig‘indisi 1 ga teng |
| `point`, `normal`, `view` | Sahnadagi sirt nuqtasi, uning normali va tavsiya etilgan ko‘rish yo‘nalishi |
| `region.triangles` | Tekshirilgan sirt maydoni. Har bir diapazon `[birinchiUchburchak, soni]` shaklida yoziladi |
| `region.pickTriangles` | Strukturani bevosita bosish uchun ko‘rib chiqilgan qo‘shimcha sirt diapazonlari |

Geometriya bilan bog‘lanish uchburchaklar tartibiga tayanadi. Vertexlarni qayta indekslash, meshni soddalashtirish yoki modelni boshqa o‘qqa o‘girishda avvalgi `triangle`, `bary`, `point` va sirt diapazonlarini yangi geometriyada qayta tekshirish lozim.

## Mavzu ochilganda

1. `navigation.js` URL fragmentini tekshiradi. Tizim, fan va mavzuni katalogdan, tanlangan qismni esa modelning `id` yoki `n` maydonidan topadi. Qidiruv tizimlar, fanlar, mavzular hamda tuzilmalarning o‘zbekcha, ruscha, inglizcha va lotincha nomlarini indekslaydi.
2. `anatomy.js` tanlangan modelga ro‘yxat, **Ma’lumot** paneli va boshqaruv tugmalarini ulaydi. Model sahifasi ochilganda tegishli GLB yuklanadi.
3. `model-viewer.js` GLB ichidan atlas yozuvini o‘qiydi, saqlangan manba JSONi va original binar qismidan asl sahnani tiklaydi. `GLTFLoader` uning geometriyasi va materiallarini yuklaydi. Brauzer ko‘rsatkichlarni sahna ustida boshqaradi.
4. Bosilgan joyda kamera nuri bilan kesishgan eng yaqin uchburchak aniqlanadi. Sirt hududining kaliti orqali shu tuzilma kartochkasi tanlanadi. Aniq nishon maydoni kengroq bosish hududidan ustun turadi. Belgilanmagan sirtda umumiy a’zo tanlanadi.
5. Model ko‘rinishidan chiqilganda sahna resurslari bo‘shatiladi. Keyingi model o‘z nuqtalari, materiallari va kamerasi bilan yuklanadi.

## Sirtni tanlash chegaralari

Asl yurak bitta yopiq sirt to‘ridan iborat. Bosh miya ham bitta sirt to‘ri bilan berilgan. Raqam tekshirilgan nuqtaga bog‘lanadi. Modellarni aylantirganda anatomik nuqta o‘z o‘rnida qoladi. Tekshirilgan maydon kengligi tuzilmaning chegaralari qanchalik aniq ko‘rinishiga bog‘liq.

Yirik tuzilmada bosish hududi nishon atrofidagi tekshirilgan mahalliy sirt maydonidan kengroq bo‘lishi mumkin. Masalan, o‘quvchi chap qorinchaning tashqi devorini bosib kartochkani ochadi. Devordagi maydon orqali butun qorincha hajmini, devor qalinligini yoki ichki bo‘shlig‘ini o‘lchab bo‘lmaydi. Yozuvdagi fiziologik va klinik mazmun odatiy inson anatomiyasiga tegishli. Ilmiy kartochkada tilga olingan chuqur tuzilma modelda alohida ko‘rinmasligi mumkin.

## Kontentni yangilash

1. Yangi materialning mavzusi va foydalanish huquqini aniqlang. Tasvir yoki GLB uchun muallif, manba va litsenziyani qayd eting.
2. Tuzilmani kamida ikki yo‘nalishda solishtiring. Joylashuvi aniq bo‘lsa, barqaror `id`, takrorlanmaydigan `n`, ota kaliti va tekshirilgan nomlarni belgilang. Manbalarini har bir yozuv bilan bog‘lang.
3. Sirt nuqtasi uchun asl tugun, primitive, uchburchak va uchta barysentrik vaznni saqlang. Mahalliy maydonni modelning haqiqiy chegaralariga muvofiq belgilang. Noaniq joyni umumiy organ darajasida qoldiring.
4. GLBdagi `atlasV2` yozuvini va `js/model-data.js` nusxasini birga yangilang. Kalitlar, raqamlar, matnlar, model URLlari va sirt manzillari o‘zaro mos bo‘lsin. Ilgari QR kod sifatida tarqatilgan `id`larni saqlang. Loyiha papkasida `python3 tools/check_atlas.py . --write-index` orqali model va kartochkalar mosligini tekshiring hamda qidiruv indeksini yangilang. Mos ruscha nom va izohlarni ham tegishli til moduliga kiriting.
5. Yangi mavzuni `js/data.js` ichida kerakli tizim va fanga ulang. Tayyor ilmiy kontenti bo‘lmagan mavzuda bo‘sh holatni qoldiring.
6. Mahalliy serverda mavzuni katalog, lotincha qidiruv va bevosita `?part=` havolasidan oching. Modelni ikki tomonga aylantiring, raqam va sirt orqali tanlang, ma’lumotni ochib-yoping. Kartochka va tugmalarni uch tilda, telefon ekranida ham sinang.

Three.js litsenziyasi paket ichida. Modellarning to‘liq mualliflik ma’lumotlari, asl havolalari va kiritilgan o‘zgarishlar [README](README.md)da berilgan.
