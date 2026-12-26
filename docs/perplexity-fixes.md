# Fixes for the December 2026 reviews

Covers `perplexity-review-astra.md` (C and B findings) and `perplexity-security-neon.md` (F findings). Work done on 26 December 2026 against commit `af9e876`. Nothing has been committed, pushed or deployed.

| Outcome | Count | Findings |
|---|---|---|
| Fixed | 19 | B01 to B13, B15, F-01, F-04, F-05, F-06, F-07 |
| Partly fixed, remainder for the owner | 2 | F-02, F-03 |
| Needs owner decision | 15 | C01 to C14, B14 |
| Not real | 0 | |

- No dose, threshold, triage rule or guideline wording was changed. The dose guide code is identical to the original.
- There are no database security rules in this repository, so there are none to publish.
- `index-standalone.html` (the SharePoint copy) was rebuilt and contains every fix below except B06 and B13, which concern the installed website only. **The copy already on SharePoint must be replaced by hand.**

## Final results

| Check | Result |
|---|---|
| Before any change, `npm test` | 29 passed, 0 failed |
| Final `npm run build` | Succeeded |
| Final `npm test`, after that build | **79 passed, 0 failed, 0 skipped** (the original 29, unaltered, plus 50 new) |

New tests are in `tests/review.test.mjs` and `tests/offline.test.mjs`. Each test name starts with its finding id, and form tests run on both `index.html` and `index-standalone.html`. Run against the original code, 49 of the 50 new tests failed. The other ("a missing picture does not stop the form working offline") passes on both by design: it guards against making B06 too strict. For B01, B04, B10 and F-02, and the second B03 test, the original fails because the new element is missing, so those tests show the fix works rather than reproducing the fault itself. The B03 and B04 faults were also reproduced separately in the original code.

## Fixed: high severity

| ID | What was wrong, confirmed in the code | Fix | Files | Test | Confidence |
|---|---|---|---|---|---|
| B01 | A text box prints only what fits its width | Every text box prints as a wrapping copy; blank ones print "Not recorded" | `script.js`, `style.css` | B01 | High. Full allergy text also found in a real A4 PDF |
| B02 | "2 hours elapsed" stayed ticked after a new reversal dose | Adding, re-timing or removing naloxone or flumazenil (also when typed under Other) unticks it and asks for a new check | `script.js`, `index.html` | B02 (each drug) | High |
| B03 | The letter used the current time, or sign-off time, as the sedation time, and never checked discharge criteria | The limits come only from procedure end, or a date and time entered in the preview. They stay blank if that is missing, in the future, or earlier than a later drug. The letter is marked DRAFT, on paper too, with the reasons | `script.js`, `index.html` | B03 (two tests) | High |
| B04 | "Saved" was fixed text | It now follows the real result of each save. A red warning stays on screen while saving fails, and closing the page then prompts | `script.js`, `index.html` | B04 (two tests) | High |
| B05 | Weight box 0 px wide from 861 to 1,023 px; blood pressure clipped on narrow phones | The log moves below the form up to 1,023 px, observations go two to a row on phones, and "Est" wraps when space is tight. The last part also fixes 127.5 kg being clipped from 1,024 to 1,279 px | `index.html`, `style.css` | B05 (11 widths) | High in Chromium; not tried on a real phone |
| B06 | Failed downloads were ignored during offline install | Install fails unless the page, styles and script all arrive; the last working version is kept. Pictures and icons may fail | `sw.js` | B06 (three tests) | High for a first install; upgrade between two live versions not tested |

## Fixed: medium severity

| ID | What was wrong, confirmed in the code | Fix | Files | Test | Confidence |
|---|---|---|---|---|---|
| B07 | The record date was always today; T+ labels were fixed when the row was added | The record keeps the date it was begun, entries on another day show their date, and a corrected time corrects its T+ label | `script.js` | B07 (two tests) | High |
| B08 | A refresh hid an outstanding reminder | The last dealt-with 5 minute mark is saved, so the reminder returns until charted or dismissed | `script.js` | B08 | High |
| B09 | Hidden consent ticks were exported; unasked airway questions read "Flags: None" | Hidden ticks are cleared, as hidden consent types already were. No ticks now reads "Flags: Not recorded" | `script.js` | B09 | High |
| B10 | Given By could not be corrected | It is an editable box that starts as the sedationist. Blank reads "Not recorded" | `script.js`, `style.css` | B10 | High |
| B11 | The header Print button printed the record from the letter; the browser's own print gave a blank page | Whatever is on screen prints, by any route | `script.js` | B11 | High |
| B12 | Tab moved behind the dose box | Focus stays in the box, the page behind is inactive, and focus returns to the drug button | `script.js` | B12 | High; no screen reader used |
| B13 | Every other cache at the same address was deleted | Only this form's own old caches are removed | `sw.js` | B06, B13 | High |
| F-01 | The logo was fetched from GitHub on every load | The same logo file is now in `images/` and built into the SharePoint copy. The code that cached other sites' files is gone. The logo shrinks, then hides, on very narrow phones so that Print stays on screen | `index.html`, `style.css`, `sw.js`, `images/emevidence-logo.png` | F-01, B05 | High |
| F-02 (part) | No content policy; scripts written into the HTML | Added a policy blocking requests to other sites and a no-referrer rule, and removed the inline handlers | `index.html`, `script.js`, `scripts/build-standalone.mjs` | F-02 | High for the website; medium inside SharePoint, which was not available to test |
| F-03 (part) | Autofill and spellcheck were on; the note said closing the tab clears the record | Both are off for the form and log. The note now says to press Clear Form on a shared computer | `index.html`, `script.js` | F-03 | High for the code; browsers can ignore the autofill request |

## Fixed: low severity

| ID | Fix | Files | Test | Confidence |
|---|---|---|---|---|
| B15 | A dose must be an ordinary positive number with up to 3 decimal places, matching the totals | `script.js`, `index.html` | B15 | High |
| F-04 | Saved values are escaped and checked when loaded; a damaged score no longer stops the log | `script.js` | F-04 (two tests) | High |
| F-05 | Pasting into the log inserts plain text. Dragging text in is not covered, though the F-02 policy blocks remote images | `script.js` | F-05 | High |
| F-06 | The citation link no longer sends the hosting address | `index.html` | F-06 | High |
| F-07 | The test workflow is read-only, with fixed versions of its two actions and of Playwright. No lock file was added because the repository deliberately ignores it | `.github/workflows/tests.yml` | F-07 | High for the text; the workflow has not been run on GitHub |

`tests/helpers.mjs` was extended so that tests can see any address the page tries to reach.

## Needs owner decision

The behaviour described was confirmed in the code for every item (high confidence). The clinical sources cited by the reviewer were **not** re-checked here.

| ID | Confirmed in the code | Decision needed |
|---|---|---|
| C01 (high) | Fentanyl is 0.5 mcg/kg of entered weight; the BMI box has no effect | Whether to withhold or adjust the figure in obesity, and which weight to use |
| C02 (high) | A blank age, or 16 to 18, gives adult doses | Whether an age is required, and the pathway for under 19s |
| C03 (high) | Reduced doses start above 65 or when frail is ticked | Whether midazolam needs its own age limit of 60 |
| C04 (high) | Laryngospasm advice has no call for help or mask CPAP | Approved wording and order of steps |
| C05 (high) | "Agitation: Reassurance / Benzodiazepine", whatever the cause | Approved wording that separates the causes |
| C06 (high) | Any known allergy is exported as a contraindication; drug cautions are general | Drug-specific contraindications for the products stocked |
| C07 (medium) | Four ticks start the timer without a warning | Whether to add a team brief confirmation |
| C08 (medium) | The 1 to 6 score has no name | Which scale is approved locally |
| C09 (medium) | Reversal doses follow one set of figures | One regimen agreed with pharmacy |
| C10 (medium) | The discharge box says "No supplementary O2" | Wording for patients on home oxygen |
| C11 (medium) | Fainting is listed under ED or 111 only | When fainting should mean 999 |
| C12 (medium) | Upper lip bite class 1 and 2 labels overlap | Approved class descriptions |
| C13 (low) | "Picking a high strength by mistake is a Never Event" | Corrected wording |
| C14 (low) | "Resp. depression / hypoxia" shares one rate; the log says only "Hypoxia" | Whether to separate them |
| B14 (low) | Real: 71 kg shows "up to 36 mcg", where 0.5 mcg/kg is 35.5 | How to round. Any fix changes a displayed dose, so it was left alone |

Remaining parts of fixed findings, and choices made that you may wish to change:

- **B02:** whether the 2 hour box should be locked until 2 hours after the last recorded reversal dose.
- **B03:** the letter counts as a draft until all five discharge criteria are ticked, plus the 2 hour wait if a reversal agent was given. A draft can still be printed. Decide whether printing should be blocked.
- **B06:** whether to show staff that the form is ready to use offline.
- **B07:** whether staff should be able to change the record date itself.
- **B09:** whether to add a "none of these" answer for the airway questions.
- **F-02:** the hosting service should set `frame-ancestors`, `nosniff` and similar headers, which cannot be set from the page. In the SharePoint copy the policy still allows inline script, because a stricter setting could stop the form working if SharePoint alters the file. Test a copy there before tightening it.
- **F-03:** whether to clear the record after a period of inactivity, and whether copied text should leave out the name and date of birth.

## Not checked

SharePoint itself, real phones and printers, Safari, Firefox, screen readers, pasting into a real EPR, and the live website.
