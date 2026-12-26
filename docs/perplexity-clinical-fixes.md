# Clinical wording fixes: EM Evidence Procedural Sedation Record

Drafted 26 December 2026 on top of commit `b98c54d`, for the owner's review. **Nothing has been committed, pushed or deployed.**

- **Worked on:** the six findings the second check marked CONFIRMED (C01, C04, C05) or REAL BUT OVERSTATED (C02, C03, C06). All six were changed.
- **Not worked on:** every other finding, because the second check did not cover it. Each is listed below.
- **Owner's settled decisions:** none of these findings concerns maternal arrest, chest drain site or atropine after heart transplant, and this tool does not mention them. No email address, logo or branding was touched.
- **Existing dose figures:** no existing figure or per kg calculation was altered. The one changed dose rule is midazolam at age 60 to 65 (C03).

## Changed

"Certainty" is how sure I am that the new words match the source I opened. Source wording is paraphrased.

| ID | Old on-screen words | New on-screen words | Source and section | Certainty |
|---|---|---|---|---|
| C01 (confirmed) | Fentanyl: up to [x] mcg IV (0.5 mcg/kg) with other sedatives; may repeat every 2 min | Same, then: "If obese, this is too high: work it out from estimated lean body weight (rarely over 100 kg in men or 70 kg in women)". Also added to the elderly / frail line | [Fentanyl 50 micrograms/mL SmPC, 4.2, Obese patients](https://www.medicines.org.uk/emc/product/2852/smpc): use estimated lean body mass. [AAGBI/SOBA 2015, Tables 2 and 3](https://pmc.ncbi.nlm.nih.gov/articles/PMC5029585/): lean weight limits; fentanyl listed under lean body weight | High |
| C02 (overstated) | Ages 16 to 18: no prompt | "Age 16 to 18: NICE CG112 (sedation in under 19s) applies; follow your local pathway. Get specialist advice first if ASA III or above, or any airway or breathing concern. Propofol, or an opioid with ketamine, needs someone trained in delivering anaesthetic agents." | [NICE CG112](https://www.nice.org.uk/guidance/cg112/chapter/Recommendations), title (under 19s), 1.1.3 and 1.4.4 | High for the wording. Moderate for how your department applies CG112 at 16 to 18 |
| C02, blank age | Age not entered: check they are 16 or over and not elderly or frail | Same, then: "Under 19: NICE CG112 applies" | As above | High |
| C03 (overstated), age 60 to 65 | Midazolam: 1-2 mg IV over 1-2 min (max single dose 2.5 mg); repeat after 2-5 min | Midazolam: 0.5-1 mg IV over 1-2 min; repeat 0.5-1 mg very slowly, as the peak may be delayed (usual total up to 3.5 mg). Reduced from age 60 | [Midazolam 1 mg/mL SmPC, 4.2, conscious sedation table and "Adults"](https://www.medicines.org.uk/emc/product/6419/smpc). The 1-2 min rate is from [RCEM 2022, Appendix 10](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf) | High. The SmPC table says 60 or over and its text says over 60; I used 60, the safer reading |
| C03, under 60 or blank age | As above | Same as the old words, then: "If 60 or over, debilitated or chronically ill: 0.5-1 mg IV over 1-2 min; repeat 0.5-1 mg very slowly, as the peak may be delayed (usual total up to 3.5 mg)" | As above | High |
| C04 (confirmed) | Laryngospasm: 100% O₂ / jaw thrust with firm pressure in the notch behind the ear lobe (Larson's manoeuvre) / suxamethonium if refractory. | Laryngospasm: Call for help / stop stimulation / jaw thrust with firm pressure in the notch behind the ear lobe (Larson's manoeuvre) / clear the airway, suction if needed / CPAP with 100% O₂ by face mask. If it persists: continue CPAP, deepen sedation, then suxamethonium with airway and ventilation support; consider intubation. | [Association of Anaesthetists QRH 3-6, steps 1 to 6 and 11 (NHS copy)](https://www.wuth.nhs.uk/media/21630/qrh-laryngospasm.pdf). [The Association's QRH page](https://anaesthetists.org/language/en-US/Guidelines-and-publications/Quick-reference-handbook) does not list 3-6 among the pages changed in the latest (June 2023) edition. [RCEMLearning 2024, Ketamine](https://www.rcemlearning.org/reference/procedural-sedation-emergency-medicine-2024/) supports Larson's manoeuvre and mask pressure | High. The QRH is written for theatre and says "anaesthesia"; "sedation" is my adaptation |
| C05 (confirmed) | Agitation: Reassurance / Benzodiazepine. | Agitation: Check airway, breathing, oxygenation and pain first / Reassurance. Midazolam can itself cause agitation: consider stopping it. If a ketamine recovery reaction needs treatment: benzodiazepine, lowest effective dose, titrated; risk of respiratory depression is higher after opioids. | [RCUK ABCDE approach, Underlying principles](https://www.resus.org.uk/library/abcde-approach). [RCEM 2022, section 4c (pain) and Appendix 9 (ketamine, midazolam)](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf). [Midazolam SmPC, 4.2 and 4.4](https://www.medicines.org.uk/emc/product/6419/smpc). [MHRA, March 2020](https://www.gov.uk/drug-safety-update/benzodiazepines-and-opioids-reminder-of-risk-of-potentially-fatal-respiratory-depression) | High for each statement. Moderate for the order: no single UK source sets out this exact sequence for sedation |
| C06 (overstated), allergy box | Known Allergy. Record: "Allergy" | Known Allergy to Planned Agent. Record: "Allergy to planned agent" | Section 4.3 of the four SmPCs linked in this table: each contraindication is allergy to that drug or its ingredients | High |
| C06, midazolam | Midazolam: use the 1 mg/mL strength only. Picking a high strength by mistake is a Never Event. | Same, then: "Contraindicated in severe respiratory failure or acute respiratory depression." | [Midazolam SmPC, 4.3](https://www.medicines.org.uk/emc/product/6419/smpc) | High |
| C06, ketamine | Ketamine: contraindicated in known or suspected schizophrenia. Caution in cardiovascular disease, active lung disease, raised intracranial pressure risk, globe injury and glaucoma. | Ketamine: contraindicated in known or suspected schizophrenia. UK licence also contraindicates it in severe coronary or myocardial disease, stroke, cerebral trauma, eclampsia or pre-eclampsia, or if a rise in blood pressure would be a serious hazard. Caution in other cardiovascular disease, active lung disease, raised intracranial pressure risk, globe injury and glaucoma. | [Ketamine 50 mg/mL SmPC, 4.3](https://www.medicines.org.uk/emc/product/2420/smpc). Schizophrenia and the cautions: [RCEM 2022, Appendix 9](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf) | High that this is the licence wording. See decision 3 |
| C06, propofol | Propofol: contains soya and egg lecithin. Can cause hypotension and apnoea. | Propofol: contains soya and egg lecithin. UK licence: do not use if hypersensitive to peanut or soya. Can cause hypotension and apnoea. | [Aspen 1% SmPC, 4.3 and 6.1](https://www.medicines.org.uk/emc/product/5492/smpc). [Baxter](https://www.medicines.org.uk/emc/product/11295/smpc) and [B. Braun](https://www.medicines.org.uk/emc/product/15152/smpc), 4.3, say the same (seen as search extracts) | High for these three products |

## Decisions for the owner

1. **C01: the total-weight figure still shows.** At 200 kg the tool still displays "up to 100 mcg", now with the warning beside it. Lean weight limits would give at most about 50 mcg for a man or 35 mcg for a woman. Hiding the figure, or asking for a lean weight, changes how the calculator works, so I left it. I think it is worth doing. The AAGBI/SOBA guidance also puts propofol induction under lean body weight; I did not extend the warning to propofol because C01 is about fentanyl.
2. **C02: a blank age still shows adult doses**, even if a child's date of birth is entered. No source says a tool must block this, so it is your decision. I would require an age.
3. **C06: ketamine after head injury.** The licence contraindicates "cerebral trauma" in 4.3 but lists head injury as a caution in 4.4. If your department uses ketamine in head injury, you may prefer to shorten this line. The card says "UK licence" so readers can see where it comes from.
4. **C06: egg allergy.** The [BSACI 2021 guideline, 11.4](https://onlinelibrary.wiley.com/doi/full/10.1111/cea.14009) (seen as a search extract) considers propofol safe in egg-allergic adults. The card names egg lecithin as an ingredient but does not call egg allergy a contraindication.
5. **C06: saved records.** A record saved in a browser with the old "Known Allergy" box ticked will now read "Allergy to planned agent". This matters only for a record left open across the update.
6. **C03: over 65 or frail is unchanged** at RCEM's 0.5 mg, repeat 0.5 mg. That line has no total; the SmPC's usual total of 3.5 mg could be added.

## Not changed

| ID | Reason |
|---|---|
| C07 Safety time out and the RCEM brief | Not in the second check |
| C08 Unnamed observation score | Not in the second check |
| C09 Reversal dosing differences | Not in the second check |
| C10 Discharge wording and baseline oxygen | Not in the second check |
| C11 Fainting advice and 999 | Not in the second check |
| C12 Upper lip bite classes | Not in the second check |
| C13 Midazolam Never Event wording | Not in the second check. The sentence is unchanged; C06 only adds words after it |
| C14 Hypoxia consent rate | Not in the second check |
| B01, B02, B03, B04, B05, B06, B07, B08, B09, B10, B11, B12, B13, B15 | Software faults, not clinical wording, and not in the second check. Recorded as fixed earlier in `perplexity-fixes.md` |
| B14 Rounding above the fentanyl limit | Not in the second check. Still open: 71 kg shows 36 mcg, where 0.5 mcg/kg is 35.5 |

No finding was marked WRONG or CANNOT VERIFY, and none was dropped for lack of a source.

## Source limits

- **BNF:** not checked. The site opens only from the UK, so confirm fentanyl, midazolam, ketamine and propofol there before release.
- **SmPCs** describe the named products. Check them against the brands you stock.
- **RCEM 2022** gives no age for "elderly" and no obesity adjustment, so C01 and C03 rest on the SmPCs and AAGBI/SOBA.

## Files and tests

| Item | Result |
|---|---|
| Files changed | `index.html`, `script.js`, and `index-standalone.html` (rebuilt). The copy on SharePoint must be replaced by hand |
| `npm test` before | 79 passed, 0 failed |
| `npm run build` | Succeeded |
| `npm test` after | **89 passed, 0 failed, 0 skipped.** Existing tests were not altered |
| New tests | `tests/clinical.test.mjs`: 5 tests on each of the 2 HTML files. All 10 fail on the old wording |
| Layout | Dose box and adverse event guide viewed at 1280 px and 360 px wide in Chromium: no clipped text or sideways scrolling. Not tried on a real phone |

## Source check by Claude (26 Dec 2026)

I opened each source myself. All six changes match: fentanyl licence 4.2 (obese patients: estimated lean body mass) and AAGBI/SOBA 2015 (lean weight rarely over 100 kg men, 70 kg women); midazolam 1 mg/mL licence 4.2 table (60 and over: initial 0.5-1 mg, total under 3.5 mg) and 4.3 (severe respiratory failure, acute respiratory depression) and paradoxical agitation; ketamine licence 4.3 (wording matches); propofol licences 4.3 (peanut and soya); Association of Anaesthetists QRH 3-6 laryngospasm (steps match in order); NICE CG112 1.1.3 and 1.4.4; MHRA 2020 benzodiazepine with opioid warning. Tests: 89 of 89 pass; build OK.

## Owner decision, 26 Dec 2026: "Both changes"

- Fentanyl uses estimated lean body weight when BMI >35 is ticked (Janmahasatian formula as given in AAGBI/SOBA 2015; UK fentanyl licence 4.2). New optional Height and Sex boxes in the dose guide. If either is missing, no fentanyl figure is shown and it says not to dose on total weight.
- No doses are shown until an age is entered.
