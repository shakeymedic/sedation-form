# EM Evidence | Procedural Sedation Record: clinical and functional review

| ID | Finding | Type | Severity | Confidence |
|---|---|---|---|---|
| C01 | Fentanyl uses total weight even when obesity is flagged | Clinical | High | High |
| C02 | Adult guidance bypasses the under-19 pathway | Clinical | High | High |
| C03 | The midazolam reduction starts too late for the UK product reviewed | Clinical | High | High |
| C04 | Laryngospasm advice skips mask CPAP before paralysis | Clinical | High | High |
| C05 | Unqualified benzodiazepine advice for agitation | Clinical | High | High |
| C06 | Drug-specific contraindications reduced to generic cautions | Clinical | High | High |
| B01 | A4 record cuts off allergy details | Bug | High | High |
| B02 | Reversal wait stays confirmed after a new reversal dose | Bug | High | High |
| B03 | Letter invents a sedation time and can certify an unassessed discharge | Bug | High | High |
| B04 | Record says Saved after a failed write | Bug | High | High |
| B05 | Landscape weight field collapses; narrow portrait BP is clipped | Bug | High | High |
| B06 | Offline install succeeds without the application script | Bug | High | High |
| C07 | Safety time out can appear complete without the RCEM brief | Clinical | Medium | High |
| C08 | Unnamed observation score conflicts with the referenced chart | Clinical | Medium | High |
| C09 | Reversal instructions obscure differences between RCEM and product dosing | Clinical | Medium | High for differences; moderate for local relevance |
| C10 | Discharge criterion excludes baseline oxygen | Clinical | Medium | High |
| C11 | Fainting advice misses an emergency escalation | Clinical | Medium | High |
| C12 | Upper lip bite classes overlap in the text | Clinical | Medium | High |
| B07 | Record date changes at midnight; corrected observations retain stale offsets | Bug | Medium | High |
| B08 | Reload dismisses outstanding observations | Bug | Medium | High |
| B09 | Hidden consent answers and an assumed negative airway assessment enter the EPR | Bug | Medium | High |
| B10 | Given By is inferred and cannot be corrected per dose | Bug | Medium | High |
| B11 | Printing from the letter can print the record or a blank page | Bug | Medium | High |
| B12 | Keyboard focus escapes the dose dialogue | Bug | Medium | High |
| B13 | Activation deletes unrelated offline caches | Bug | Medium | High for behaviour; conditional impact |
| B14 | Whole-unit rounding exceeds the stated fentanyl limit | Bug | Low | High |
| B15 | Invalid or over-precise doses corrupt totals | Bug | Low | High |
| C13 | A near miss is labelled a midazolam Never Event | Clinical | Low | High |
| C14 | The consent rate for hypoxia is also attached to respiratory depression | Clinical | Low | High |

Reviewed **26 December 2026**, repository revision `af9e876`. **29 findings: 12 high, 13 medium, 4 low; none rated critical.** Severity reflects potential harm if the educational output is relied on, not evidence of an actual incident. High confidence means a reproducible result or a direct source comparison; where the consequence depends on local policy or hosting, that is qualified separately.

## What I checked

- **Tests:** `node --test tests/*.test.mjs` (the package test command), Node 22.24.0: **29 passed, 0 failed, 0 skipped**. This includes both HTML versions and a byte-for-byte comparison with the in-memory standalone build. No rebuild or dependency installation was needed. The suite blocks HTTP(S) and service workers (`tests/helpers.mjs:15-22`); it cannot establish PWA installation reliability.
- **Additional checks:** local Chromium, synthetic data, controlled clocks, keyboard traversal, A4 PDF text extraction in memory, Pixel 5 touch emulation with resized viewports, and an isolated loopback origin for actual service-worker installation, interrupted precaching and offline reload. Extra cases were run on `index.html`; the matching standalone file shares the form code, not the worker. Line numbers refer to the editable sources, not the generated copy.
- **Clinical scope:** checked the [RCUK 2025 guideline index](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines?v=home), [adult ALS](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines) and [first aid](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/first-aid-guidelines) first. These cover rescue and emergencies, not a routine ED sedation dose table. I used [NICE CG112](https://www.nice.org.uk/guidance/cg112/chapter/Recommendations), the [RCEM guidance register](https://rcem.ac.uk/clinical-standards-and-guidance/) and its [August 2022 ED guideline](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf), UK product information and the additional sources linked at each point. Where sources differ, the report distinguishes a guidance conflict from a calculation error.

## High severity

### C01. Fentanyl uses total weight even when obesity is flagged

**Clinical | High | Confidence: high** · `index.html:122-128,280`; `script.js:441,455-465,471,493-495`.

At 200 kg, age 54 and BMI >35 ticked, the guide displayed up to **100 micrograms IV** with other sedatives. The only weight is the patient's weight. The obesity flag does not change the calculation, including in the frailty branch. [RCEM, Appendix 10, p. 33](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=33) gives the 0.5 microgram/kg coefficient, but the [UK fentanyl injection SmPC, §4.2, Obese patients](https://www.medicines.org.uk/emc/product/2852/smpc) specifically warns of overdose with total weight and specifies estimated lean body mass.

**Suggested fix:** distinguish measured weight from dosing weight. In obesity, withhold the numerical fentanyl suggestion until a suitable lean body mass is confirmed. Do not use the airway tick box alone to exclude obesity or silently apply a single scalar to every drug.

### C02. Adult guidance bypasses the under-19 pathway

**Clinical | High | Confidence: high** · `index.html:113-124,158-167,300-302`; `script.js:440-451,466-477`.

With a 2015 date of birth, blank age and 71 kg, the adult doses appeared with a warning: blank age becomes `NaN`, so the age check fails open. Ages 16 and 17 produced ordinary adult doses without that warning. At 17 with ASA III the alert advised senior involvement only if sedation could not be deferred. [NICE CG112 scope](https://www.nice.org.uk/guidance/cg112) includes ages 16 to 18. [Recommendations 1.1.3, 1.4.4 and 1.8.1-4](https://www.nice.org.uk/guidance/cg112/chapter/Recommendations) specify specialist advice for ASA III or above or airway concerns, appropriate training, and a stepped approach to painful procedures, with propofol a specialist option. This is a pathway issue, not a claim that every adult numerical dose is wrong at 18.

**Suggested fix:** require a valid age or explicit age-band confirmation before showing doses, resolve obvious date-of-birth conflicts and direct under-19s to a locally approved CG112-compatible pathway. Do not simply substitute a paediatric dose table.

### C03. The midazolam reduction starts too late for the UK product reviewed

**Clinical | High | Confidence: high** · `index.html:159-161`; `script.js:455,463,469,474-481`.

At 64 without the frailty tick, the suggested initial dose was 1-2 mg IV, single-dose maximum 2.5 mg, repeat after 2-5 minutes. [RCEM, Appendix 10, p. 33](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=33) gives separate adult and elderly regimens but no universal over-65 boundary. The [UK 1 mg/mL midazolam SmPC, §4.2, conscious sedation](https://www.medicines.org.uk/emc/product/6419/smpc) places adults aged 60 or more in the reduced-dose table alongside debilitated or chronically ill patients: 0.5-1 mg initially, with slower titration. The prose says over 60; the tested 64-year-old is included either way.

**Suggested fix:** use drug-specific age and co-morbidity checks, show the locally agreed reduced regimen and allow for delayed peak effect. Do not change every drug's age boundary to 60.

### C04. Laryngospasm advice skips mask CPAP before paralysis

**Clinical | High | Confidence: high** · `index.html:392-396`.

The sequence goes from 100% oxygen and jaw thrust/notch pressure to suxamethonium if refractory. It omits calling for help, stopping stimulation, clearing the airway and applying continuous positive airway pressure with a well-sealed mask. Oxygen alone is not CPAP. See the [Association of Anaesthetists QRH 3-6, steps 1-6](https://www.wuth.nhs.uk/media/21630/qrh-laryngospasm.pdf#page=1) and the [RCEMLearning ketamine complications section](https://www.rcemlearning.org/reference/procedural-sedation-emergency-medicine-2024/).

**Suggested fix:** include the initial airway actions and CPAP with 100% oxygen, then explicitly link refractory management to trained airway support, ventilation and the local emergency algorithm. Do not present paralysis as an isolated next step.

### C05. Unqualified benzodiazepine advice for agitation

**Clinical | High | Confidence: high** · `index.html:393-399`.

“Agitation: Reassurance / Benzodiazepine” applies regardless of cause. [RCEM, Appendix 9, p. 31](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=31) discusses benzodiazepines for unpleasant **ketamine recovery reactions**. The [midazolam SmPC, §4.4, Paradoxical reactions](https://www.medicines.org.uk/emc/product/6419/smpc) identifies agitation as a possible reaction to midazolam itself and advises considering discontinuation. The [MHRA warning on opioids and benzodiazepines](https://www.gov.uk/drug-safety-update/benzodiazepines-and-opioids-reminder-of-risk-of-potentially-fatal-respiratory-depression) highlights additive respiratory depression.

**Suggested fix:** prompt reassessment of airway, breathing, oxygenation, pain and drugs first. Distinguish ketamine emergence from paradoxical agitation and restrict any drug suggestion to an identified indication with appropriate monitoring.

### C06. Drug-specific contraindications reduced to generic cautions

**Clinical | High | Confidence: high** · `index.html:313-319`; `script.js:213-217,481-483`.

The guide describes cardiovascular disease as a ketamine caution without distinguishing cases where a blood-pressure rise would be seriously hazardous. It mentions soya and egg in propofol but not the reviewed formulation's peanut/soya restriction. Midazolam has no corresponding warning for acute respiratory depression or severe respiratory failure in conscious sedation. Conversely, selecting “Known Allergy” for an unrelated pollen allergy exported “CONTRAINDICATIONS NOTED: Allergy”. Compare [ketamine §4.3](https://www.medicines.org.uk/emc/product/2420/smpc), [propofol 1% §§4.3 and 6.1](https://www.medicines.org.uk/emc/product/5492/smpc), [midazolam §4.3](https://www.medicines.org.uk/emc/product/6419/smpc) and [RCEM assessment, p. 29](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=29).

**Suggested fix:** separate general risk factors requiring assessment from contraindications to a named drug or formulation. Prompt for the relevant allergen and reaction, distinguish the high-risk ketamine subgroup and link to the stocked product's restrictions. Do not equate egg content with a universal egg-allergy prohibition.

### B01. A4 record cuts off allergy details

**Bug | High | Confidence: high** · `index.html:131-133,492-499,562`; `script.js:415-422`; `style.css:125-132,175-184`.

In Chromium A4 output, “Penicillin rash, co-amoxiclav rash, latex allergy, chlorhexidine anaphylaxis” ended at “chl” in the allergy field. The rest was not printed. Single-line controls retain their visible width, only textareas get wrapping print copies, and the EPR panel is excluded. The passing long-notes test does not cover this.

**Suggested fix:** render wrapping print-only text for all free-text inputs, especially allergies, prior analgesia and indications. Test the final words in an actual A4 PDF, not just the source input value.

### B02. Reversal wait stays confirmed after a new reversal dose

**Bug | High | Confidence: high** · `index.html:401,522`; `script.js:297-304,579-586,650-659`.

I ticked the two-hour check, then added flumazenil 200 micrograms. The check stayed ticked and the EPR immediately said “Reversal Wait OK”. This also happened with naloxone. The flag is unrelated to the latest administration or edits to its time. The minimum itself matches [RCEM, Box 3, p. 14](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=14).

**Suggested fix:** invalidate the check on reversal additions, edits and removals. Compare dated administrations with review time, show the earliest review time and require renewed assessment. Support an explicit documented external dose rather than treating elapsed time alone as clearance.

### B03. Letter invents a sedation time and can certify an unassessed discharge

**Bug | High | Confidence: high** · `script.js:324-334,362-385`; `index.html:615-626,638-642`.

With no dose, procedure end or sign-off, the letter reported “Sedation”, the current time and that the patient was awake, safe and discharged. With procedure end at 11:00 and midazolam recorded at 11:15, the letter still said sedation occurred at 11:00 and ended both restrictions 15 minutes early relative to that dose. The 24/48-hour arithmetic works; the input is not a verified sedation time. [RCEM, Appendix 4, p. 25](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=25) describes precautions after sedation/procedure.

**Suggested fix:** allow an explicitly marked draft, but require confirmation of a dated sedation endpoint and discharge assessment before final printing. Flag later sedative entries, distinguish unknown medication from a named drug, and never substitute the clock or sign-off silently.

### B04. Record says Saved after a failed write

**Bug | High | Confidence: high** · `index.html:50-53,98`; `script.js:6-19,58-66,738`.

After a successful initial save, I simulated a browser quota error on subsequent record writes. The header still said “Saved”; the EPR showed the new allergy, but reload restored the old allergy. Only the console received the error. The static badge is also independent of the initial memory-only fallback.

**Suggested fix:** drive the badge and an accessible persistent warning from actual write success. On failure, clearly mark unsaved changes and prompt immediate copy/print. Test failures after initialisation as well as blocked storage at startup.

### B05. Landscape weight field collapses; narrow portrait BP is clipped

**Bug | High | Confidence: high** · `index.html:31-32,82-84,100,121-128,365-369`; `style.css:125-132,165-173`.

In Pixel 5 touch emulation at 900 × 400 CSS pixels, the 127 kg input had **0 px client width** inside an 18 px box. The EPR column returns above 860 px while the form still uses four columns and the estimate control occupies the weight cell. Also reproduced at 861 and 1023 px; at 1024 px it recovered. At 320 px portrait, “120/80” needed 50 px in a 37 px BP input; at 360 px it had 47 px. The page itself did not overflow.

**Suggested fix:** base the column count on the form's available width. Stack the EPR until the weight input has a usable minimum width, and put baseline observations in two columns on narrow phones. Test populated controls, not just document width.

### B06. Offline install succeeds without the application script

**Bug | High | Confidence: high** · `sw.js:6-28,44-68`; `sw-register.js:3-6`.

On loopback, a normal install followed by server shutdown and offline reload retained the calculator. Returning HTTP 503 only on the worker's second fetch of `script.js` left the first page working and the worker active, but the script was absent from Cache Storage. Offline reload showed the form with an inert calculator and no generated record. Every precache failure is swallowed.

**Suggested fix:** require the complete versioned application shell before activating, tolerate only optional asset failures, keep the last working version on failure and expose offline readiness. Add both the successful and interrupted-install cases to browser tests.

## Medium severity

### C07. Safety time out can appear complete without the RCEM brief

**Clinical | Medium | Confidence: high** · `index.html:329-359,374-383`; `script.js:247-262,505-514`.

Ticking only ID, roles, site/procedure and monitoring started the timer without warning, with target, equipment and agent left blank. There is no confirmation of anticipated problems, rescue drug/device location, intended duration or when to start. [RCEM, Box 2, p. 12](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=12) includes these and confirmation of equipment checks. A separate SOAP-ME tick list does not establish that the brief occurred.

**Suggested fix:** add a team-brief confirmation covering the missing items, include it in the warning and EPR, and preserve a documented emergency override. Do not prevent starting a timer during urgent care.

### C08. Unnamed observation score conflicts with the referenced chart

**Clinical | Medium | Confidence: high for mismatch, not a claim that only one scale is valid** · `index.html:329-335,481,699-708`; `script.js:280-281,626-629`.

The recording scale runs from 1 awake to 6 unresponsive, with 4 meaning response to shaking and 5 pain only. The [RCEM example, pp. 21-22](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=22) uses 1-5, with 4 dissociation and 5 general anaesthesia. The app's six levels also do not match [Ramsay in BTS Appendix 9](https://www.brit-thoracic.org.uk/document-library/guidelines/bronchoscopy/appendix-9-sedation-scoring-scales) or the [five Wilson descriptors](https://pmc.ncbi.nlm.nih.gov/articles/PMC5501314/table/T1/). The EPR includes a short description but no scale name. Dissociation is selectable as a target but not directly recordable on this scale.

**Suggested fix:** name, define and cite the locally approved scale consistently in entry, print and EPR. Record dissociation separately if measuring responsiveness. Do not retrospectively reinterpret existing numbers.

### C09. Reversal instructions obscure differences between RCEM and product dosing

**Clinical | Medium | Confidence: high for the differences, moderate for local relevance** · `index.html:399-401`; `script.js:462,468`.

The reversal lines accurately reproduce [RCEM Appendix 9, p. 32](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=32), not necessarily the stocked product instructions. For procedural reversal, the [naloxone SmPC, §4.2](https://www.medicines.org.uk/emc/product/6344/smpc) gives 100-200 micrograms IV initially, then 100 micrograms at two-minute intervals, rather than repeating up to 200 every minute. It describes variable duration by dose and route; RCEM's approximately 20 minutes is not a reliable endpoint. The [flumazenil SmPC, §4.2, anaesthesia](https://www.medicines.org.uk/emc/product/6300/smpc) gives 200 micrograms over 15 seconds, then 100 micrograms at 60-second intervals to 1 mg, not interchangeable 100-200 microgram steps. Separately, [RCEM p. 33](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=33) allows 30-60 seconds for IV ketamine; the [reviewed ketamine SmPC, §4.4](https://www.medicines.org.uk/emc/product/2420/smpc) advises 60 seconds and warns about faster injection.

**Suggested fix:** have the sedation lead and pharmacy agree a single regimen per stocked formulation and indication, label initial versus repeat doses and identify any intentional departure from the label. Retain monitoring for recurrent sedation and the separate discharge assessment. These are source differences, not proof that the RCEM regimen is unsafe.

### C10. Discharge criterion excludes baseline oxygen

**Clinical | Medium | Confidence: high** · `index.html:515-522`; `script.js:298`.

“No supplementary O₂” is not equivalent to “no additional oxygen requirement” in [RCEM Box 3, p. 14](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=14). A patient back on their usual prescribed oxygen cannot satisfy the literal wording. The EPR reduces this to “Vitals Baseline”.

**Suggested fix:** record the usual and current oxygen requirements, and use “no additional oxygen requirement above baseline” on screen and in the record.

### C11. Fainting advice misses an emergency escalation

**Clinical | Medium | Confidence: high** · `index.html:651-659`.

The letter sends fainting or unusual drowsiness to ED/111 and correctly says 999 if difficult to wake. It leaves a gap for someone who wakes after fainting but has not fully recovered or has new difficulty speaking or moving. [NHS, Fainting, “Call 999”](https://www.nhs.uk/conditions/fainting/) specifies emergency assessment for these cases.

**Suggested fix:** distinguish a fully recovered faint from incomplete recovery, neurological symptoms or impaired breathing. Put the emergency exceptions first and address the accompanying adult directly.

### C12. Upper lip bite classes overlap in the text

**Clinical | Medium | Confidence: high** · `index.html:262-268`.

“Lower incisors bite upper lip” also describes class 2. The picture shows the boundary but the labels do not explain it. The [original test definition, Khan et al., Methods](https://pubmed.ncbi.nlm.nih.gov/12538218/) distinguishes biting above the vermilion line (1), below it (2) and inability to bite the upper lip (3). [UK airway assessment teaching](https://www.e-safe-anaesthesia.org/e_library/05/Predicting_the_difficult_airway.pdf) discusses the test; I used its original definition for the exact classes.

**Suggested fix:** use those three mutually exclusive descriptions as visible and accessible labels, and identify the line in the image.

### B07. Record date changes at midnight; corrected observations retain stale offsets

**Bug | Medium | Confidence: high** · `script.js:153,170,265,281,362-372,560-566,579-586,638-640,657`.

Procedure end at 23:50 on 25 December followed by an edit at 00:20 on 26 December produced a record dated 26 December with an undated 23:50 end. The letter correctly inferred the previous day in this short crossover; the EPR did not preserve it. In another run starting at 15:30, changing a five-minute row to 15:42 exported “15:42 (T+5m)”. Times and insertion-time labels are stored independently.

**Suggested fix:** store a stable encounter date and full event timestamps, allow date correction and derive elapsed labels from the corrected times. Include dates across midnight and on the printed record.

### B08. Reload dismisses outstanding observations

**Bug | Medium | Confidence: high** · `script.js:59-63,84-88,532-541,553,638-643`.

At 00:05:01 the reminder was visible. Reload restored the running timer at 00:05:01 but hid the unacknowledged reminder, even ten seconds later. The code looks only for the next five-minute boundary. No new observations were entered.

**Suggested fix:** persist the last acknowledged or completed interval and recompute overdue status on restore and resume. Test reload both before and after acknowledgement.

### B09. Hidden consent answers and an assumed negative airway assessment enter the EPR

**Bug | Medium | Confidence: high** · `index.html:187-201,275-281`; `script.js:111-127,194-204,237-240`.

Selecting capacity Yes, ticking leaflet and questions, then switching to No hid both checks but still exported “Consent Notes: Leaflet Given, Questions Answered”. Selecting only Mallampati II also produced “Flags: None” without answering the four airway prompts. An assessment not made is indistinguishable from an explicit negative.

**Suggested fix:** make retained consent details visible and attributable to the correct recipient or exclude them when inapplicable. Export “not recorded” until explicit negative confirmation of airway flags.

### B10. Given By is inferred and cannot be corrected per dose

**Bug | Medium | Confidence: high** · `index.html:448-451`; `script.js:269-271,605-613,650-659`.

Every drug silently receives the current sedationist as administrator. Changing the sedationist from Test A to Test B left Test A on the dose, with no editable administrator field. Preserving a genuine historical administrator is correct; assuming one without confirmation and making that attribution uncorrectable is not.

**Suggested fix:** offer the sedationist as an editable suggestion, allow per-row confirmation/correction and distinguish an unknown administrator. Do not bulk-rewrite earlier administrations on staff changes.

### B11. Printing from the letter can print the record or a blank page

**Bug | Medium | Confidence: high** · `index.html:59-64,587-593`; `script.js:387-413`; `style.css:186-206`.

The header Print button remains visible during letter preview. With printing intercepted, pressing it closed the letter and invoked record printing, risking a patient receiving the clinical record. In native print media while previewing the letter, the visible body text length was zero: the app hides the form and print CSS hides the letter unless a dedicated button sets a temporary class.

**Suggested fix:** derive the print target from the visible view, hide unrelated header controls and use the same target for native and in-app printing. Verify letter output excludes staff details and internal notes.

### B12. Keyboard focus escapes the dose dialogue

**Bug | Medium | Confidence: high** · `index.html:675-697`; `script.js:668-687,696-722`.

With the supposedly modal naloxone prompt open, Tab moved from input to OK, Cancel, body and then Clear Form behind the overlay. The background remains interactive and the initiating button is not explicitly refocused on close.

**Suggested fix:** use a native modal dialogue or make the background inert, contain Tab/Shift+Tab and return focus to the triggering drug button. Include the unit selector for Other.

### B13. Activation deletes unrelated offline caches

**Bug | Medium | Confidence: high for behaviour, impact only on shared origins** · `sw.js:6,31-35`.

On an isolated loopback origin I created a synthetic cache named `unrelated-demo-v1`. After worker activation only `sedation-form-v1` remained. The deletion filter selects every other cache on the origin, not just old versions of this form. A neighbouring tool under a different path could lose its offline resources.

**Suggested fix:** restrict cleanup to previous versions of this app's own scoped cache prefix. Test that a neighbouring cache survives activation.

## Low severity

### B14. Whole-unit rounding exceeds the stated fentanyl limit

**Bug | Low | Confidence: high** · `script.js:456-458,465,471`.

At 71 kg the displayed maximum is 36 micrograms, not 35.5. The default `toFixed(0)` rounds the ceiling upwards; [RCEM Appendix 9, p. 31](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=31) says no more than 0.5 microgram/kg with other sedatives. The absolute difference is small. The same helper rounds other weight-based values, including ketamine top-ups.

**Suggested fix:** preserve appropriate precision and never round a maximum upwards. Test odd and fractional weights and assert the ceiling rather than a rounded example.

### B15. Invalid or over-precise doses corrupt totals

**Bug | Low | Confidence: high** · `script.js:157-163,689-694,709-716`.

Synthetic boundary tests accepted `1e309` as Infinity, then showed a null administration and a zero total after reload. A dose of `0.0004` mg remained in the row but summarised as 0 mg. These are input-validation cases, not suggested clinical doses.

**Suggested fix:** accept only finite positive decimal amounts at supported precision. Reject unsupported fractions visibly and sum exactly in an appropriate base unit before formatting.

### C13. A near miss is labelled a midazolam Never Event

**Clinical | Low | Confidence: high** · `script.js:481`.

“Picking a high strength by mistake is a Never Event” omits administration of an overdose and the setting exclusions. See [NHS England Never Events list, item 8, p. 10](https://www.england.nhs.uk/wp-content/uploads/2020/11/2018-Never-Events-List-updated-February-2021.pdf#page=10) and [RCEM Box 1, p. 7](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=7).

**Suggested fix:** retain the prominent 1 mg/mL safety prompt. Describe the qualifying overdose in conscious sedation, distinguish a near miss and direct both to the appropriate local reporting process.

### C14. The consent rate for hypoxia is also attached to respiratory depression

**Clinical | Low | Confidence: high** · `index.html:211-214,230-232`; `script.js:221-226`.

The form pairs “Resp. depression / hypoxia” with about 1 in 25, then exports only hypoxia. The [cited adult meta-analysis, Table 1 and results](https://pmc.ncbi.nlm.nih.gov/articles/PMC4755157/) reports hypoxia at 40.2/1,000 and apnoea separately at 12.4/1,000. It does not establish a combined respiratory-depression/hypoxia rate. [RCEMLearning, propofol adverse effects](https://www.rcemlearning.co.uk/reference/propofol-for-procedural-sedation-in-adults/) likewise distinguishes hypoventilation or apnoea from consequent hypoxia.

**Suggested fix:** attach 1 in 25 to hypoxia alone. Explain respiratory depression separately and preserve the discussion in the EPR. Do not substitute the apnoea rate for all respiratory depression.

## Other checks and limits of the evidence

- **Dose table, high confidence in transcription:** for a 70 kg adult the guide gave propofol 35-70 mg then 35 mg every 3-5 minutes; dissociative ketamine 70 mg then 18-35 mg every 5-10 minutes (exact lower bound 17.5 mg); analgesic ketamine 21 mg; midazolam 1-2 mg over 1-2 minutes, maximum single dose 2.5 mg, repeat after 2-5 minutes; fentanyl up to 35 micrograms with other sedatives every two minutes. The elderly propofol 10-20 mg initial/repeat, ketamine 10-30 mg and midazolam 0.5 mg initial/repeat match [RCEM Appendix 10, p. 33](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=33), subject to the findings above. The elderly analgesic ketamine and fentanyl cells are blank in RCEM, not independently validated elderly doses. [RCEM p. 16](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=16) supports slower administration and less frequent repetition. The 30-300 kg gate is an application limit, not a verified therapeutic range. The 10 mg IV morphine placeholder is an example within the [reviewed adult product range, §4.2](https://www.medicines.org.uk/emc/product/13178/smpc), not a universal starting dose.
- **Consent and risks, high confidence:** compared written/verbal consent, procedure and sedation discussion, emergency best interests and fasting with [RCEM p. 8](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=8), [p. 11](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=11) and [NICE NG108, 1.1.78](https://www.nice.org.uk/guidance/ng108/chapter/recommendations). No mandatory fasting interval is calculated. [Bellolio et al., Tables 1-2](https://pmc.ncbi.nlm.nih.gov/articles/PMC4755157/) supports 9,652 adult sedations, approximate vomiting 1/60, hypotension 1/65, ketamine vomiting and agitation each about 1/6. Laryngospasm 1/883 and aspiration 1/2,370 are correctly described as observed counts, not pooled incidence estimates. This is the cited international study, not a contemporary UK incidence estimate.
- **Assessment and monitoring, mixed confidence:** the ASA I-V shorthand, adult ASA III escalation, airway images, intended levels and four monitoring modalities were compared with [RCEM pp. 20-22](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=20), [p. 29](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=29) and [pp. 13-14](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=13); the [ASA emergency suffix](https://www.ncbi.nlm.nih.gov/sites/books/NBK441940/) is consistent. [RCEMLearning Table 3](https://www.rcemlearning.org/reference/procedural-sedation-emergency-medicine-2024/) supports mouth opening under 3 cm, restricted neck movement and significant obesity. Confidence is lower for fixed cut-offs: [UK airway teaching](https://www.e-safe-anaesthesia.org/e_library/05/Predicting_the_difficult_airway.pdf) discusses thyromental distance under 6.5 cm and limitations of BMI alone; [a validation study](https://pmc.ncbi.nlm.nih.gov/articles/PMC4366978/) used under 6 cm. I did not establish a mandatory UK BMI >35 or thyromental <6 cm threshold. Five-minute charting appears in [Royal Cornwall's adult ED guideline](https://doclibrary-rcht.cornwall.nhs.uk/DocumentsLibrary/RoyalCornwallHospitalsTrust/Clinical/EmergencyDepartment/ProceduralSedationOfAdultPatientsInTheEmergencyDepartmentClinicalGuideline.pdf); it does not replace continuous monitoring.
- **Rescue and recovery, high confidence in the comparisons:** checked airway support, fluids and metaraminol against [RCUK adult ALS, airway and ventilation](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines) and [RCEMLearning, propofol complications](https://www.rcemlearning.co.uk/reference/propofol-for-procedural-sedation-in-adults/). Checked reversal monitoring, the example two-hour minimum and other discharge criteria against [RCEM p. 14](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=14); reversal is also a reportable intervention for local review. [RCEM pp. 7 and 22](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=22) support TROOPS reporting, particularly prompt sentinel review. The dose guide's schizophrenia warning follows [RCEM p. 31](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=31), stricter than the [ketamine label, §4.4](https://www.medicines.org.uk/emc/product/2420/smpc).
- **Patient advice, high confidence for specified durations, moderate for local wording:** [RCEM Appendix 4, p. 25](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf#page=25) supports 48 hours for driving/heavy machinery and slower reactions, escort home, 24-hour supervision, alcohol, childcare and decision restrictions, rest, avoiding strenuous exercise, light food and fluids. I would not shorten driving to 24 hours simply because other leaflets differ. [Hull NHS](https://www.hey.nhs.uk/patient-leaflet/procedural-or-conscious-sedation-adults/) and [Chelsea and Westminster NHS](https://www.chelwest.nhs.uk/your-visit/patient-leaflets/medicine-services/sedation-information-for-patients-following-discharge-form-the-emergency-department) support the judgement, memory, coordination, sleeping-tablet and household precautions. Checked dreams/quiet recovery and nausea/itch against [ketamine §§4.4, 4.8](https://www.medicines.org.uk/emc/product/2420/smpc) and [fentanyl §4.8](https://www.medicines.org.uk/emc/product/2852/smpc), and safety-netting against [RCUK first aid](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/first-aid-guidelines), [Royal Devon aftercare](https://www.royaldevon.nhs.uk/media/wtpamusg/sedation-aftercare-rd-n-25-002-001.pdf), [Aneurin Bevan post-sedation advice](https://abuhb.nhs.wales/files/patient-information-leaflets1/accidents-and-minor-injuries/post-sedation-advice-sheet-piu1410/) and [NHS cannula advice](https://www.ulh.nhs.uk/wp-content/uploads/2026/05/Looking-after-your-Cannula.pdf). I did not confirm a national rule for every extra activity, such as cycling, or a universal ED versus 111 route.

## Areas not checked

- **Restricted or unavailable guidance:** direct NICE-hosted BNF/BNFc monographs were blocked or UK-restricted. I could not verify their current wording, identify a dedicated public CKS ED sedation regimen, or check restricted TOXBASE material. The product comparisons are not BNF verification. No diabetes-specific algorithm or poisoning-treatment pathway was present for a JBDS or toxicology protocol comparison.
- **Local clinical approval:** no confirmation of local formulary, stocked brands, paediatric age boundaries, local observation scale, staffing competence, local discharge policy, or applicability of the England and Wales capacity wording across all UK jurisdictions. No patient records or clinical outcomes were examined.
- **Environments:** no physical Android handset, TalkBack or other screen reader, iOS, Firefox, Safari, real printer, live SharePoint embedding, production service, or real EPR paste test. Mobile findings are Chromium emulation; print findings are Chromium print media and A4 PDF output. No comprehensive accessibility conformance audit, prolonged device suspension or upgrade between deployed PWA versions was performed.
