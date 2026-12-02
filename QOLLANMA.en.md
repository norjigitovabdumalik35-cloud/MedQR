# MedQR user guide

[O‘zbekcha](QOLLANMA.md) · [Русский](QOLLANMA.ru.md) · English

## Your first lesson

1. [Open the atlas](https://yoqubn.tashmedunitf.uz/MedQr/?lang=en) or scan the [MedQR QR code](assets/images/medqr-qr.png). Select English in the header. For a presentation, open the demo sign-in and choose the demo account. Guests can start a lesson immediately.
2. Open the cardiovascular system, choose anatomy, select the heart topic and open the 3D model.
3. View the heart from the front. Select the left ventricle in the list or tap its numbered marker. Compare the English name with the Latin *Ventriculus sinister*.
4. Rotate the model to trace the outer wall towards the apex. Use the card to read about the left ventricle’s role in circulation.
5. Open the brain topic under the nervous system and anatomy. Search for *pons*. Compare the pons with the adjacent medulla oblongata, which has a separate marker.

## Working with 3D models

| Action | Mouse | Touch |
| --- | --- | --- |
| Rotate | Drag with the left button | Drag with one finger |
| Zoom | Scroll the wheel | Pinch or spread two fingers |
| Pan | Drag with the right button | Move two fingers together |
| Select a structure | Click its number, list entry or marked surface | Tap the same target |

Choose a structure in the list if it is behind the model. Right and left refer to the person's anatomical position. Use the framing and centering controls to bring the model back into view. The reset control restores the initial view.

Toggle the numbers to hide or show markers. The detail filter can show the whole organ, major parts, smaller structures or all levels. The information panel covers description, location, structure and function. Open the details to read clinical context and sources.

The left ventricle marker identifies the outer wall. The model does not separately outline the valve leaflets, chordae tendineae or layers of the wall. Deep brain nuclei and individual cerebellar folia are also outside the resolution of these surface models.

## Search

Search the catalog by system, subject, topic or structure. For example, *left ventricle*, *левый желудочек*, *chap qorincha* and *ventriculus sinister* identify the same structure. Use the arrow keys to move through results, Enter to open and Escape to close. A topic marked as being prepared has a catalog entry awaiting material. [Available topics](README.en.md)

## Interview a virtual patient

1. Open MedQR AI from the atlas or search for “virtual patient”. Choose a language and one of the clinical cases.
2. Ask a question in the doctor's role. Google Gemini processes the conversation. Use fictional training information.
3. Read the feedback after the reply. End the interview to open the educational assessment and final report.
4. Open conversation history to review the transcript, grade or report. You can continue an unfinished interview. Starting over or choosing another case keeps the previous conversation in history. Saved interviews use their original language.
5. History is stored on the server and linked to a browser cookie. Clearing the site’s cookies removes access from that browser. People sharing a browser profile can see the same history.

## Share a QR link with a class

Open the page at a public address accessible to students. To share a topic, copy its full URL. To select a specific structure, use its model link, including the `#` and everything after it. For example, the left ventricle route ends with `#/system/cardiovascular/anatomy/heart/model?part=lv`. Keeping `?lang=en` before the hash opens the link in English. Generate the QR code from the complete URL, place it on the slide or handout and test it on a student's phone.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| The page opens incompletely from a ZIP | Extract the entire archive, then open the project with a local HTTP server such as Live Server. |
| The menu works but the model does not load | Check that both GLB files are under `assets/models/`. The browser needs WebGL and hardware acceleration. |
| A link works on the computer but not on a phone | Use an address the phone can reach. A class using mobile data needs a public address. |
| A larger structure is selected | Use the specific number or list entry. Some surface areas are mapped only to the organ as a whole. |
| A marker disappears when rotating | It may be behind the model. Rotate the model or select the name in the list. |
