# MedQR project structure

[O‘zbekcha](PROJECT_STRUCTURE.md) · [Русский](PROJECT_STRUCTURE.ru.md) · English

Open the **MedQR** directory in VS Code. Its top level contains `index.html` alongside `assets`, `css`, `js` and `vendor`.

## Entry point and interface

| File | Purpose |
| --- | --- |
| `index.html` | Site header, logo, navigation, search and the container for page content |
| `css/style.css` | Global styles and catalogue layouts |
| `css/anatomy.css` | 3D scene, anatomical markers, panels and controls |
| `css/responsive.css` | Small-screen layouts |
| `js/startup.js` | Application startup and retry after a connection failure |
| `js/app.js` | Application setup, catalogue pages and navigation actions |
| `js/navigation.js` | URL fragments, global search and browser history |
| `js/data.js` | Links between systems, disciplines, topics and model keys |
| `js/model-index.js` | Lightweight index of names for the catalogue, search and QR links |
| `js/model-data.js` | Heart and brain structures, names, information cards, references and marker locations |
| `js/language.js`, `js/atlas-copy.js` | Language selection and atlas interface text |
| `js/anatomy-names-ru.js`, `js/heart-ru.js`, `js/brain-ru.js` | Russian structure names and descriptions, keyed by stable structure IDs |
| `js/anatomy.js` | Model-specific structure list, descriptions, visibility levels and controls |
| `js/model-viewer.js` | GLB loading, Three.js scene and camera, numbered markers and surface picking |

## MedQR AI

| Directory or file | Purpose |
| --- | --- |
| `ai/` | Virtual patient consultation, assessment panel and final report interface |
| `ai/i18n.js` | Simulator interface text and language selection |
| `ai-server/` | Private API, Gemini integration and SQLite conversation history |
| `ai-server/locale.js`, `ai-server/case-locales.js` | API language selection, messages, patient cards and clinical reference answers in reports |
| `ai-server/AI_KNOWLEDGE/` | Six clinical cases, simulation instructions and assessment criteria |

## Images and models

| File or directory | Purpose |
| --- | --- |
| `assets/images/medqr-logo.webp`, `assets/images/medqr-icon.png` | Header logo and browser icon |
| `assets/images/medqr-qr.png` | QR code linking to the MedQR site |
| `assets/images/medqr-background.webp` | Interface background |
| `assets/images/heart-preview.webp` | Heart model preview |
| `assets/images/brain-preview.webp` | Brain model preview |
| `assets/icons/interface.svg` | Navigation and control icons |
| `assets/models/heart.glb` | Binary glTF 2.0 heart model with anatomical annotations |
| `assets/models/brain.glb` | Binary glTF 2.0 brain model with anatomical annotations |
| `assets/textures/` | Reserved for separate textures. Both current models embed their textures in the GLB. |

## 3D library

| File | Purpose |
| --- | --- |
| `vendor/three/three.module.js` | Three.js r160 core |
| `vendor/three/GLTFLoader.js` | glTF 2.0 and GLB loader |
| `vendor/three/OrbitControls.js` | Rotation, zoom and pan |
| `vendor/three/BufferGeometryUtils.js` | Geometry helpers used by the loader |
| `vendor/three/LICENSE` | Three.js MIT licence |

## Reading guide

| Task | Document |
| --- | --- |
| Set up and run the project, check model licences | [README](README.en.md) |
| Use the atlas in class, control a model or prepare a QR link | [User guide](QOLLANMA.en.md) |
| Understand the application or add an annotation | [Technical documentation](TECHNICAL_DOCUMENTATION.en.md) |
| Find a file by its role | [Project structure](PROJECT_STRUCTURE.en.md) |
