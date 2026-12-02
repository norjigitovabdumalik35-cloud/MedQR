# MedQR loyiha tuzilishi

O‘zbekcha · [Русский](PROJECT_STRUCTURE.ru.md) · [English](PROJECT_STRUCTURE.en.md)

VS Code’da **MedQR** papkasini oching. `index.html` shu papkaning ichida, `assets`, `css`, `js` va `vendor` kataloglari bilan bir qatorda turadi.

## Kirish va interfeys

| Fayl | Vazifa |
| --- | --- |
| `index.html` | Sayt sarlavhasi, rasmiy logotip, asosiy navigatsiya, qidiruv va sahifa mazmuni joylashadigan element |
| `css/style.css` | Saytning umumiy dizayni va katalog ko‘rinishlari |
| `css/anatomy.css` | 3D model sahnasi, anatomik nishonlar, panel va boshqaruv elementlari |
| `css/responsive.css` | Kichik ekranlarga moslashuv |
| `js/startup.js` | Ilovani ochish va tarmoq uzilsa qayta yuklash |
| `js/app.js` | Ilovani ishga tushirish va katalogdan kerakli sahifani ochish |
| `js/navigation.js` | URL fragmentlarini o‘qish va yozish, global qidiruv, sahifalar tarixi |
| `js/data.js` | Tizimlar, fanlar, mavzular va model kalitlari orasidagi bog‘lanish |
| `js/model-index.js` | Katalog, qidiruv va QR havolalar uchun ixcham nomlar ro‘yxati |
| `js/model-data.js` | Yurak va bosh miyaning tuzilmalar ro‘yxati, nomlari, kartochkalari, manbalari va nishon nuqtalari |
| `js/language.js`, `js/atlas-copy.js` | Til tanlovi va atlas interfeysi matnlari |
| `js/anatomy-names-ru.js`, `js/heart-ru.js`, `js/brain-ru.js` | Barqaror tuzilma kalitlariga bog‘langan ruscha nomlar va izohlar |
| `js/anatomy.js` | Modelga tegishli tuzilmalar ro‘yxati, batafsil ma’lumot, ko‘rish darajasi va boshqaruv paneli |
| `js/model-viewer.js` | GLB yuklash, Three.js sahnasi, kamera, anatomik raqamlar va model sirtini bosib tanlash |

## MedQR AI

| Papka | Vazifa |
| --- | --- |
| `ai/` | Virtual bemor, baholash paneli va yakuniy hisobot interfeysi |
| `ai/i18n.js` | Simulyator interfeysi matnlari va til tanlovi |
| `ai-server/` | Ichki API, Gemini bilan aloqa va suhbatlarni SQLite bazasida saqlash |
| `ai-server/locale.js`, `ai-server/case-locales.js` | API tilini aniqlash, xabarlar, bemor kartalari va hisobotdagi klinik javoblar tarjimalari |
| `ai-server/AI_KNOWLEDGE/` | Oltita klinik holat va baholash mezonlari |

## Tasvir va modellar

| Fayl yoki katalog | Vazifa |
| --- | --- |
| `assets/images/medqr-logo.webp`, `medqr-icon.png` | Sarlavhadagi logotip va brauzer belgisi |
| `assets/images/medqr-qr.png` | MedQR saytiga olib boradigan QR kod |
| `assets/images/medqr-background.webp` | Interfeysda ishlatiladigan fon tasviri |
| `assets/images/heart-preview.webp` | Yurak mavzusi muqovasidagi model ko‘rinishi |
| `assets/images/brain-preview.webp` | Bosh miya mavzusi muqovasidagi model ko‘rinishi |
| `assets/icons/interface.svg` | Boshqaruv va navigatsiyada ishlatiladigan belgilar to‘plami |
| `assets/models/heart.glb` | Anatomik izohlari kiritilgan yurak modeli, glTF 2.0 binar fayli |
| `assets/models/brain.glb` | Anatomik izohlari kiritilgan bosh miya modeli, glTF 2.0 binar fayli |
| `assets/textures/` | Alohida teksturalar uchun joy. Ushbu ikki modelning teksturalari o‘z GLB fayliga joylangan |

## 3D kutubxona

| Fayl | Vazifa |
| --- | --- |
| `vendor/three/three.module.js` | Three.js r160 yadrosi |
| `vendor/three/GLTFLoader.js` | glTF 2.0 va GLB o‘qish |
| `vendor/three/OrbitControls.js` | Aylantirish, yaqinlashtirish va siljitish |
| `vendor/three/BufferGeometryUtils.js` | Yuklagich foydalanadigan geometriya yordamchi funksiyalari |
| `vendor/three/LICENSE` | Three.js uchun MIT litsenziyasi |

## O‘qish tartibi

| Maqsad | Hujjat |
| --- | --- |
| O‘rnatish, ishga tushirish va model litsenziyalarini ko‘rish | [README.md](README.md) |
| Amaliy dars, 3D boshqaruv va QR manzil tayyorlash | [QOLLANMA.md](QOLLANMA.md) |
| Dastur ishlashi va yangi anatomik yozuv kiritish | [TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md) |
| Faylning loyihadagi vazifasini topish | [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md) |
