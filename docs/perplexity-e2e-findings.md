# End-to-end test: EM Evidence Procedural Sedation Record

26 December 2026, on top of commit `431a268`. **Nothing has been committed, pushed or deployed.**

- **Result:** 16 problems confirmed. 15 are fixed, each with a lasting test. 1 (E16) needs your decision.
- **Most serious:** scrolling the page with a mouse wheel could change the patient's typed weight, age or height (E01, fixed).
- **Clinical content:** no dose, threshold, guideline wording or letter advice was changed.
- **SharePoint:** `index-standalone.html` was rebuilt with the fixes. **The copy already on SharePoint must be replaced by hand.**

## How it was tested

There is no README. The app is one static page with no sign-in, guest mode, payments or database, so those journeys do not apply. It was served from this computer only, with every other address blocked, in Chromium with made-up patient details.

- **Sizes:** phone 390x844 (touch) and desktop 1280x800.
- **Confirmed twice:** two full walks of the unfixed app gave the same 36 failed checks out of 225. The same problem often fails several checks and at both sizes, so these come to the 16 findings below.
- **To repeat:** `node tests/e2e-explore/walk.mjs latest`. It is not part of `npm test`.
- **Screenshots** are in `tests/e2e-explore/screenshots/`. `before1-` is the unfixed app and `after-` the fixed one. Files marked * below also have a `phone` version.

## Findings

"How sure" covers both that the problem is real and, where fixed, that the fix works in Chromium.

| ID | Severity | Journey and size | Steps | Expected | Actual | Screenshot | How sure | Status |
|---|---|---|---|---|---|---|---|---|
| E01 | High | Patient details; desktop with a mouse | Type weight 70. Leave the pointer on the box and scroll the page | Weight stays 70 | Weight became 69, with no warning. Age and height did the same. Doses and the log use the changed figure | `before1-desktop-wheel-weight.png` | High | Fixed |
| E02 | Medium | Copy to the EPR; desktop | Scroll down the form, then press Copy Rich Text in the side panel | The button stays in view | The header (123 px) covered the top 43 px of the panel, including the button. The "Not saved: copy the record now" warning makes the header taller still | `before1-desktop-side-panel.png` | High | Fixed |
| E03 | Medium | Discharge letter; both | Open the letter and type when sedation ended. Go back to tick the discharge criteria, as the letter asks. Open the letter again | The typed time is still there | The box was blank. A reload also lost it. The letter did go back to DRAFT, so no wrong time was printed | `before1-desktop-letter-end-time.png` * | High | Fixed |
| E04 | Medium | Discharge letter, Back button; both | Open the letter, then press the browser or phone Back button | Back to the form | Left the app altogether. The record was still there on return | `before1-desktop-letter-back.png` * (blank page) | High | Fixed |
| E05 | Medium | Discharge letter, "Jump to" bar; both | Open the letter, then press Intra-Sedation in the bar | Goes to that section | Nothing happened | `before1-desktop-letter-jump.png` * | High | Fixed |
| E06 | Medium | Copy to the EPR; both | Press Copy twice within 2 seconds | The button returns to "Copy Rich Text" | It said "Copied!" until the page was reloaded, even after later changes that had not been copied | `before1-desktop-copy-twice.png` * | High | Fixed |
| E07 | Medium | Copy to the EPR; both | Type complications or notes on several lines, copy, and paste as rich text | Separate lines | All lines ran together. The log on screen looked right, so this was easy to miss | `before1-desktop-pasted-notes.png` * | High in a web page; not tried in a real EPR | Fixed |
| E08 | Medium | ASA grade; both | Press the words "ASA Grade", then grade II | Record says II | "Emergency (E)" was ticked and the record said IIE | `before1-desktop-asa-heading.png` * | High | Fixed |
| E09 | Low | Plan; both | Press the words "RCEM Monitoring Confirmed" | The box ticks, as other tick boxes do | Nothing happened: only the small box worked | `before1-desktop-monitoring-tick.png` * | High | Fixed |
| E10 | Low | Odd input; both | Type only spaces in procedure, indication and complications | Treated as blank | The summary read "for ." and an empty COMPLICATIONS heading appeared | `before1-desktop-spaces.png` * | High | Fixed |
| E11 | Low | Odd input, letter; both | Type a 300 letter word as the procedure and open the letter | The word wraps | The page became about 2,400 px wide, and the printed letter shrank to fit | `before1-desktop-letter-long.png` * | High | Fixed |
| E12 | Low | Offline; both | Visit once, go offline, reload | Everything loads | The Inter font and `sw-register.js` failed to load. The form worked, in a plain font | `before1-desktop-offline.png` * | High | Fixed |
| E13 | Low | Printing; both | Print the record or the letter | White page | The empty part of each page printed grey, if background printing is on | `before1-desktop-record-print.png`, `before1-phone-letter-print.png` | High for the PDF; no real printer used | Fixed |
| E14 | Low | Airway and ASA; both | Look at the "?" and upper lip bite picture buttons | At least 24 px, the size the app sets for its tick boxes | 18 px and 22 px high | `before1-desktop-asa-heading.png` * | High | Fixed |
| E15 | Low | Screen reader name of the "Jump to" bar; both | Read the bar's label | A label that says what it is | "Table, scroll sideways to see more" | None: it cannot be seen | High for the label; no screen reader used | Fixed |
| E16 | Medium | Observations after the timer stops; both | Start the timer at 10:00, stop it at 10:20. Add observations at 11:00 and 11:10 | Labels that show the time since the start, or say the timer was stopped | Both say "T+20m". Correcting 11:00 to 10:50 changes it to "T+10m". The clock times are right | `before1-desktop-obs-after-stop.png` * | High that it happens; moderate that it is unintended | **Not fixed: your decision** |

## Fixes

Each test name starts with its finding ID and runs on both `index.html` and `index-standalone.html`, except E12, which concerns the installed website only.

| ID | Fix | Files |
|---|---|---|
| E01 | Scrolling over a number box takes the focus off it, so the page scrolls and the number stays | `script.js` |
| E02 | The panel sits below the header at whatever height the header is, including at the bottom of the page | `index.html`, `script.js` |
| E03 | A typed end time is saved with the record. Pressing Proc End replaces it | `script.js` |
| E04 | Back closes the letter. After closing it with the on-screen button, one Back press may do nothing before the next leaves the page | `script.js` |
| E05 | The letter closes, then the page goes to the section | `script.js` |
| E06 | The button always returns to its own label | `script.js` |
| E07 | Line breaks are copied as line breaks | `script.js` |
| E08 | Only the box and the words "Emergency (E)" tick it | `index.html`, `style.css` |
| E09 | The words now tick the box | `index.html` |
| E10 | Spaces alone count as blank in the log, the letter and on paper | `script.js` |
| E11 | Long typed words wrap in the letter | `style.css` |
| E12 | The missing files are kept for offline use | `sw.js` |
| E13 | Pages print on white | `style.css` |
| E14 | Both buttons are at least 24 px each way | `style.css` |
| E15 | The label is now "Jump to a section" | `index.html` |

## Your decision: E16

What should T+ mean once the timer has stopped? I would count from the first time the timer was started, so 11:00 reads "T+60m". That would match how observations entered before the timer are already labelled. The alternative is to show only the clock time after the timer stops. I left it because it changes what the clinical record says.

## Noticed, not changed

These are product or clinical choices. Each was seen in the running app or is plain in the code (high confidence).

- An age of 999 is accepted and shows the over 65 doses. There is no upper limit.
- Pressing OK with no name under "Other" drug closes the box without a message. Nothing is recorded.
- The letter mentions itching only for fentanyl and morphine. Alfentanil, typed under "Other", gets the general nausea line.
- Proc Start, Proc End and Awake can be changed to the current time, but not cleared or set to an earlier time.

## Journeys that passed

At both sizes unless stated, before and after the fixes:

- First visit: no sideways scrolling, no other site contacted, and a blank form claims nothing.
- "Jump to" bar from the form, with Back returning to the previous section.
- A full record from patient details to sign-off, with the right totals and log.
- Reload in the middle of a record, with the timer still running.
- Dose guide with missing, negative, very low and very high weights, a missing or negative age, and a child's age: no doses shown.
- Dose box: blank, text, negative, zero, `1e3`, `0.0001` and `5,5` all refused. Escape and Cancel record nothing. A double press on OK records one dose.
- Accents, other alphabets, emoji and typed HTML are kept as text, and the HTML does not run.
- Timer: warning when the time out is incomplete, 5 minute reminder, and adding and removing observations.
- Offline: the record survives a reload, doses can be added, and the letter and pictures open.
- Print buttons: each prints what is on screen. A record with 30 observations and 60 lines of notes printed in full.
- Clear Form: Cancel keeps the record. OK removes it, leaves nothing in storage, and Back does not bring it back.
- ASA guide, adverse event guide and airway pictures.
- The SharePoint file opened as an ordinary page: dose guide and reload.
- No console errors, and no failed requests apart from E12.

## Checks

| Check | Result |
|---|---|
| `npm test` before any change | 91 passed, 0 failed |
| New tests on the unfixed code | 29 of 29 failed, as they should |
| `npm run build` | Succeeded |
| `npm test` after the fixes | **120 passed, 0 failed, 0 skipped** (the original 91, unaltered, plus 29 new) |
| Full walk after the fixes | 224 of 226 checks passed. The 2 failures are E16, once at each size. One check, for E02 at the bottom of the page, was added after the "before" walks |

New tests: `tests/e2e.test.mjs`, and one (E12) added to `tests/offline.test.mjs`.

## Not tested

Real phones and printers, Safari, Firefox, screen readers, a real EPR, the live website, and SharePoint itself. If SharePoint blocks pop-up boxes, the timer warning, row removal and Clear Form may not work there. I could not check this, so please try it on a test copy.
