# MedQR technical documentation

[O‘zbekcha](TECHNICAL_DOCUMENTATION.md) · [Русский](TECHNICAL_DOCUMENTATION.ru.md) · English

## Runtime

The anatomical atlas is a static browser application. One HTTP or HTTPS site serves the HTML, CSS, JavaScript ES modules and GLB files. The atlas can run without a server-side database, authentication, an API key or a build step. Relative asset paths allow it to run under a subdirectory.

Three.js r160 renders the scene with WebGL. `GLTFLoader` reads the GLB scene and `OrbitControls` manages the camera. The local copies and their MIT licence are in `vendor/three/`. The browser needs WebGL to display a model.

The atlas supports Uzbek, Russian and English. `js/language.js` first checks the URL query for `?lang=uz`, `?lang=ru` or `?lang=en`, then checks `medqr.language` in browser storage. The default language is Uzbek. `js/atlas-copy.js` supplies translated catalogue and interface text.

## Clinical simulator

The simulator's browser files reside in `ai/`. The browser connects to the Node.js service through the `api/` path beneath that directory. The service uses the selected case to simulate a patient consultation and requests an assessment from Google Gemini. Clinical case notes, assessment rules and the provider key are stored on the server.

`ai/i18n.js` manages the interface language. The browser sends `Accept-Language` with API requests. `session/start` sets the language used for the new conversation, its assessments and the final report. `session/resume` returns the saved transcript in its original language and the patient card in the current interface language. `ai-server/history.js` stores history in SQLite. An `HttpOnly` cookie links history to the browser independently of the demonstration sign-in.

## Catalogue and URLs

`js/data.js` links organ systems, disciplines and topics. Each topic has a `systemId`, `subjectId`, `id`, `title` and `modelId`. When present, the model ID matches a model key in `js/model-data.js`. An unfinished topic uses `modelId: null` and displays the pending-content message.

| Level | Example keys |
| --- | --- |
| Organ system | `cardiovascular`, `nervous` |
| Discipline | `anatomy`, `histology`, `topography`, `physiology` |
| Topic | `heart`, `brain`, `arteries`, `veins`, `circulation` |
| Anatomical structure | `lv` in the heart, `pons` in the brain |

For example, `#/system/cardiovascular/anatomy/heart/model?part=lv` opens a structure within the heart. The value of `part` matches `items[].id` in the model. The browser reads the URL fragment, so the static server can serve a single HTML entry point for deep links. A QR code contains the full URL, including this fragment.

## Models and annotations

| Component | Contents |
| --- | --- |
| `assets/models/heart.glb` | Heart geometry, materials, textures and scene anchors for 33 annotations |
| `assets/models/brain.glb` | Brain geometry, materials, textures and scene anchors for 34 annotations |
| `js/model-data.js` | Compact records from the GLB metadata for the structure list and information cards on the model page |

The source GLB stores the full atlas in `asset.extras.atlasV2`. The accompanying JavaScript copy omits the larger surface ranges. The home page uses the smaller `js/model-index.js` for search and obtains Russian names from `js/anatomy-names-ru.js`. Opening a model loads the full cards and 3D library. The Russian descriptions in `js/heart-ru.js` and `js/brain-ru.js` are matched by structure ID and section key.

| Field | Meaning |
| --- | --- |
| `id`, `n` | Stable structure key and visible marker number |
| `uz`, `en`, `la` | Uzbek, English and Latin names |
| `parent`, `level` | Parent structure and level in the hierarchy |
| `sections`, `sources` | Original Uzbek and English descriptions organized by section, with links to sources |
| `node`, `primitive`, `triangle` | Original glTF node, mesh primitive and zero-based triangle index within that primitive |
| `bary` | Weights for the three vertices of the triangle. Their sum is 1. |
| `point`, `normal`, `view` | Surface point in the scene, its normal and the suggested viewing direction |
| `region.triangles` | Reviewed surface patch. Each range is a pair in the form `[firstTriangle, count]`. |
| `region.pickTriangles` | Additional reviewed surface ranges used for selecting a structure by clicking it |

The geometric anchors depend on triangle order. After reindexing vertices, simplifying the mesh or changing the model's axes, check `triangle`, `bary`, `point` and the surface ranges against the new geometry.

## Opening a topic

1. `js/navigation.js` reads the URL fragment. It looks up the organ system, discipline and topic in the catalogue and resolves the selected structure by `id` or `n`. Search covers the systems, disciplines and topics, and indexes the Uzbek, Russian, English and Latin names of anatomical structures.
2. `mountAnatomy` in `js/anatomy.js` attaches the structure list, information panel and controls to the selected model. Opening a model page starts loading its GLB.
3. `createModelViewer` in `js/model-viewer.js` manages scene loading. The viewer reads the embedded atlas and reconstructs the source scene from its stored JSON and original binary data. `GLTFLoader` loads geometry and materials. The browser positions numbered markers over the scene.
4. A click selects the nearest triangle intersected by a ray from the camera. Its surface region identifies the structure card to display. A reviewed target patch takes precedence over a broader picking region. Unannotated surfaces select the whole organ.
5. Leaving the model view releases scene resources. The next model loads its own points, materials and camera settings.

## Limits of surface selection

The original heart is a single closed surface mesh. The brain is also supplied as one surface mesh. Each numbered marker is anchored to a reviewed point and stays on that anatomical location as the model rotates. The extent of a reviewed surface patch depends on how clearly the structure's boundaries are visible.

A large structure can have a click area that extends beyond the reviewed surface patch around its marker. For example, clicking the outer wall of the left ventricle opens its card. That surface patch does not provide measurements of ventricular volume, wall thickness or the internal cavity. The physiological and clinical descriptions refer to typical human anatomy. Some deep structures mentioned on a card may have no separately visible geometry in the model.

## Updating content

1. Identify the topic and confirm the terms of use for new material. Record the author, source and licence for each image or GLB.
2. Compare the structure from at least two directions. After confirming its position, assign a stable `id`, a unique `n`, a parent key and verified names. Link sources to each record.
3. For a surface point, store the source node, mesh primitive, triangle and three barycentric weights. Mark the local patch according to the visible anatomical boundaries. Keep uncertain locations at the whole-organ level.
4. Update `atlasV2` in the GLB and `js/model-data.js` together. Check the keys, numbers, text, model URLs and surface addresses for consistency. Preserve IDs used in existing QR codes. From the project root, run `python3 tools/check_atlas.py . --write-index` to validate the models against the cards and refresh the search index. Add the corresponding Russian names and descriptions to their language modules.
5. Link new topics to the correct system and discipline in `js/data.js`. Keep the pending-content state for topics whose scientific content is still being prepared.
6. Use a local server to open the topic from the catalogue, a Latin-name search and a direct `?part=` link. Rotate the model in both directions, select by number and by surface, and open and close the information panel. Check the cards and controls in all three languages, including on a phone-sized screen.

The Three.js licence is bundled with the project. For model credits, source links and modifications, see the [README](README.en.md).
