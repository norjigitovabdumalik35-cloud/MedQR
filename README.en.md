# MedQR

[O‘zbekcha](README.md) · [Русский](README.ru.md) · English

MedQR is an interactive anatomy atlas for medical education. Rotate the heart or brain and select a number or the surface of a structure to read its card. The heart has 33 annotated structures and the brain has 34. Menus, search results and anatomy cards are available in Uzbek, Russian and English, with Latin anatomical terms in all three languages. [Open the atlas in English](https://yoqubn.tashmedunitf.uz/MedQr/?lang=en)

## Clinical simulator

In Med-Akson’s MedQR AI, students choose one of six fictional cases, take a history from a virtual patient and receive feedback on the interview. Google Gemini generates patient responses and educational assessments through the server. New conversations use the selected language. Saved conversations and reports retain their original language. [Open MedQR AI](https://yoqubn.tashmedunitf.uz/MedQr/ai/?lang=en)

## Run the atlas locally

From the folder containing `index.html`, run `python3 -m http.server --bind 127.0.0.1 8000`. The atlas loads Three.js and both models locally. The simulator also requires the Node.js service and a Gemini connection. [Open the local atlas](http://localhost:8000/?lang=en)

## Course material

Each system has four subject areas — Anatomy, Histology, Topography and Physiology.

| System | Interactive material |
| --- | --- |
| Musculoskeletal | In preparation |
| Cardiovascular | Anatomy → Heart, 33 markers |
| Respiratory | In preparation |
| Urinary | In preparation |
| Nervous | Anatomy → Brain, 34 markers |
| Lymphatic | In preparation |

Separate 3D materials on arteries, veins and circulation are in preparation. The current models show external anatomy. Heart chambers are indicated on their outer walls.

## Direct links and QR codes

With the local server above, these links open a specific structure. If your server uses another port, use the address shown in your browser.

- [Left ventricle — *Ventriculus sinister*](http://localhost:8000/?lang=en#/system/cardiovascular/anatomy/heart/model?part=lv)
- [Pons](http://localhost:8000/?lang=en#/system/nervous/anatomy/brain/model?part=pons)

For students, encode the complete public URL in the QR code. On a phone, `localhost` refers to the phone itself. [Download the MedQR QR code](assets/images/medqr-qr.png)

## Documentation

- [User guide](QOLLANMA.en.md) for lessons, model controls and QR links.
- [Technical documentation](TECHNICAL_DOCUMENTATION.en.md) for data, the 3D scene and content updates.
- [Project structure](PROJECT_STRUCTURE.en.md) for the source layout.

## Models and credits

**Heart.** The original GLB metadata lists grab3d.com as the source, “Created by grab3d” as the author credit and CC0-1.0 as the license. MedQR added markers and descriptions of external structures. [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

**Brain.** *human-brain* by **Yash_Dandavate** is licensed under Creative Commons Attribution 4.0 International. MedQR added numbered surface markers, selectable regions, anatomical descriptions and scene lighting. The original geometry and textures are preserved. When redistributing the model, credit the author, link to the source and license, and identify modifications. [Original model](https://sketchfab.com/3d-models/human-brain-e073c2590bc24daaa7323f4daa5b7784) · [Author](https://sketchfab.com/Yash_Dandavate) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
