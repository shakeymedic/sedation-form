# Independent Clinical Adjudication: EM Evidence Procedural Sedation Record

Adjudicated on 26 December 2026 against the current working tree (revision `b98c54d`, where bug fixes shifted line numbers relative to `af9e876` without altering clinical content) of the findings in `docs/perplexity-review-astra.md`.

Scope: every finding marked **Clinical** and rated **Critical** or **High** in `docs/perplexity-review-astra.md` (0 critical, 6 high: C01 to C06). This tool is reviewed strictly as an educational aid for trained UK emergency medicine clinicians, not a medical device.

## Summary

### Counts by verdict

- **CONFIRMED:** 3 (C01, C04, C05)
- **REAL BUT OVERSTATED:** 3 (C02, C03, C06)
- **WRONG:** 0
- **CANNOT VERIFY:** 0

### Urgent items (could plausibly harm a patient now)

- **C01:** Weight-based fentanyl dosing uses total body weight up to 300 kg with no lean/ideal body weight warning, even when `BMI >35` is ticked (outputting up to 100 mcg IV at 200 kg and 150 mcg IV at 300 kg alongside other sedatives).
- **C04:** Laryngospasm quick-reference prompt skips calling for help, stopping stimulation, clearing the airway, and applying mask CPAP with 100% oxygen before jumping to suxamethonium.
- **C05:** Agitation quick-reference prompt advises a benzodiazepine without checking ABC/hypoxia or pain, restricting it to ketamine emergence reactions, or warning about paradoxical midazolam agitation and additive opioid respiratory depression.

### Source access note

Live NICE-hosted BNF and BNFc pages (`bnf.nice.org.uk`) could not be opened because they are geo-restricted to UK IP addresses. Where BNF wording is cited below, it was checked in UK National Archives snapshots (May 2023) and cross-checked against current UK Summaries of Product Characteristics (SmPCs) on EMC (`medicines.org.uk`). Resuscitation Council UK (RCUK) 2025 guidelines were checked first; they cover resuscitation, ABCDE escalation, and stepwise airway management rather than routine ED procedural sedation drug tables or a dedicated laryngospasm algorithm. No dedicated NICE CKS ED procedural sedation topic or DVLA rule governs these six intra-procedural items.

---

## C01. Fentanyl uses total weight even when obesity is flagged

### 1. Code check

**Verified — the code matches the finding (certainty: high).**

Current lines: `index.html:124-133, 283`; `script.js:520, 529, 534-544, 550, 572-574` (corresponding to `index.html:122-128, 280` and `script.js:441, 455-465, 471, 493-495` at `af9e876`).

- The form collects a single weight field labelled `Weight (kg) *` (`index.html:125`) and a separate airway-predictor tick box labelled `BMI >35` (`index.html:283`).
- `showDoses()` accepts any entered weight from 30 to 300 kg (`script.js:529`) and computes fentanyl directly from that single number (`const fentanyl = \`up to ${mg(0.5)} mcg IV (0.5 mcg/kg) with other sedatives\`;`, `script.js:537`).
- `#airway-bmi` is never read in `showDoses()` and does not trigger recalculation (`script.js:572`). At 200 kg, age 54, with `BMI >35` ticked, the on-screen text is: `Fentanyl: up to 100 mcg IV (0.5 mcg/kg) with other sedatives; may repeat every 2 min`. In the elderly/frail branch (`script.js:544`), it still prints `up to 100 mcg IV (0.5 mcg/kg) with other sedatives`, followed by `RCEM gives no separate elderly dose and warns of a deeper or longer effect: consider less`.
- For completeness, propofol and ketamine in the same function (`script.js:546-549`) also scale linearly with the single entered weight up to 300 kg.

### 2. Source check

**Sources support the claim (certainty: high; moderate-high for live BNF due to UK geo-block).**

- **RCEM Procedural Sedation in the ED (Aug 2022), Appendix 9 and 10 (pp. 31, 33)** ([RCEM PDF](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf)): confirms the coefficient `"Up to 0.5μg/kg"` IV and `"Up to 0.5μg/kg every 2 mins"` with other sedatives, without specifying total versus lean body weight.
- **UK Fentanyl 50 microgram/mL Injection SmPC (hameln pharma, §4.2, Obese patients)** ([EMC 2852](https://www.medicines.org.uk/emc/product/2852/smpc)): opened directly. Explicitly warns of `"risk of overdosing"` when dosing on body weight and directs dosing on `"estimated lean body mass"`.
- **BNF (Fentanyl monograph)**: live `bnf.nice.org.uk` could not be opened (UK-only restriction). The May 2023 UK National Archives snapshot ([Archived BNF](https://webarchive.nationalarchives.gov.uk/ukgwa/20230519145534mp_/https://bnf.nice.org.uk/drugs/fentanyl/)) states under extremes of body weight that weight-based doses may need to be `"calculated on the basis of ideal bodyweight"`.
- **AAGBI and SOBA UK (2015), Peri-operative management of the obese surgical patient** ([PMC5029585](https://pmc.ncbi.nlm.nih.gov/articles/PMC5029585/)): opened via search extract. Recommends drug dosing `"based upon lean body weight and titrated to effect"` and places fentanyl (and propofol induction) in the lean body weight column (noting lean body weight rarely exceeds 100 kg in men and 70 kg in women).
- **RCUK 2025**: does not provide an ED procedural sedation fentanyl dosing table.

### 3. Verdict

**CONFIRMED** (certainty: high). The calculator accepts weights up to 300 kg, ignores the `BMI >35` flag, and displays unadjusted total-weight fentanyl ceilings (up to 100 mcg at 200 kg; 150 mcg at 300 kg) with other sedatives, directly contradicting the UK SmPC and AAGBI/SOBA UK guidance.

### 4. UK ED severity

**urgent** (certainty: high). Obese patients have reduced functional residual capacity, higher risk of obstructive sleep apnoea, rapid desaturation, and harder bag-mask ventilation. Even for a trained clinician, a dose calculator outputting `up to 100 mcg IV` (a whole 2 mL ampoule) alongside propofol or midazolam could plausibly lead to opioid overdose and apnoea now.

### 5. Smallest correct wording change

Add a prominent obesity dosing warning in `#dose-output` (and suppress or qualify weight-based ceilings above typical lean body mass, or when `BMI >35` is ticked):

> `In obesity (or BMI >35), do not use total body weight for weight-based doses: calculate fentanyl (and propofol induction) using estimated lean body weight (rarely >100 kg in men or >70 kg in women) and titrate cautiously.`

Sources: [UK Fentanyl 50 microgram/mL Injection SmPC §4.2](https://www.medicines.org.uk/emc/product/2852/smpc); [AAGBI/SOBA UK 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC5029585/); [Archived BNF Fentanyl](https://webarchive.nationalarchives.gov.uk/ukgwa/20230519145534mp_/https://bnf.nice.org.uk/drugs/fentanyl/).

---

## C02. Adult guidance bypasses the under-19 pathway

### 1. Code check

**Verified — the code matches the finding (certainty: high).**

Current lines: `index.html:115-128, 159-171, 303-305`; `script.js:519-532, 545-556` (corresponding to `index.html:113-124, 158-167, 300-302` and `script.js:440-451, 466-477` at `af9e876`).

- `Date of Birth` (`index.html:116-117`) is free text and is never parsed or cross-checked against `Age` (`index.html:121-122`).
- `script.js:525-527` only blocks doses when `age < 16`, displaying: `No doses shown. This guide is for adults. For under 16s use your paediatric sedation guideline (RCEM 2022, Appendix 11).`
- When `Age` is blank, `parseFloat('')` evaluates to `NaN`, `NaN < 16` is `false`, and adult doses are shown with the heading: `Adult starting doses, [w] kg. Age not entered: check they are 16 or over and not elderly or frail` (`script.js:555`), even if a child's date of birth (such as 2015) was entered.
- Ages 16, 17, and 18 receive the standard adult doses without any under-19 or adolescent pathway prompt, and ASA III triggers: `CAUTION: ASA III or above: involve a senior clinician if procedural sedation cannot be deferred (RCEM 2022).` (`index.html:304`).

### 2. Source check

**Partially supports the claim, but UK ED guidance is more nuanced than the finding implies (certainty: high).**

- **NICE CG112 (Sedation in under 19s, Dec 2010; reviewed Dec 2018)** ([Overview](https://www.nice.org.uk/guidance/cg112); [Recommendations](https://www.nice.org.uk/guidance/cg112/chapter/Recommendations)): opened directly. Explicitly covers `"infants, children and young people under 19"` (including ages 16 to 18). Recommendation 1.1.3 advises `"Seek advice from a specialist before delivering sedation"` for ASA grade 3 or above or airway concerns; 1.4.4 requires someone `"trained in delivering anaesthetic agents"` for propofol or opioids combined with ketamine; 1.8.1–1.8.4 set a stepped approach for painful procedures with propofol as a specialist option.
- **RCEM and RCPCH UK ED practice**:
  - **RCEM Procedural Sedation in the ED (Aug 2022)** ([RCEM PDF](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf)) does not fix a single adult/paediatric age boundary in its text; Appendix 11 paediatric midazolam/ketamine dosing rows only cover up to 12 years.
  - **RCEM Procedural Sedation in Adults Clinical Audits (2015/16 and 2017/18)** ([RCEM Audit Info](https://rcem.ac.uk/wp-content/uploads/2021/11/Procedural_Sedation_Audit_Information_2017_18.pdf)) explicitly define adult ED procedural sedation as patients aged 16 and over.
  - **RCEM Children in the Emergency Department (2025)** ([RCEM PDF](https://rcem.ac.uk/wp-content/uploads/2025/04/Children-in-the-Emergency-Department.pdf)) notes that while the legal definition of a child is under 18, `"many departments have an operational definition of 16 years"`, and **RCPCH/RCEM Facing the Future (5th ed., 2025)** ([RCPCH PDF](https://www.rcpch.ac.uk/sites/default/files/2025-10/FtF-emergency-care-standards-5th-ed-full-v1.pdf)) notes local organisation for 16–17 year olds varies across the UK.
  - **UK SmPCs**: [Fentanyl SmPC §4.2](https://www.medicines.org.uk/emc/product/2852/smpc) directs adult dosing for ages 12–17, and [Midazolam SmPC §4.2](https://www.medicines.org.uk/emc/product/6419/smpc) directs adult dosing for ages 12–16.

### 3. Verdict

**REAL BUT OVERSTATED** — real, lower severity: **Medium** (certainty: high). Two genuine issues exist: (a) leaving `Age` blank fails open to adult doses even when a child's `Date of Birth` is present, and (b) ages 16–18 fall within NICE CG112's scope without any prompt to check local adolescent/under-19 governance. However, rating this High overstates real-world clinical risk in a UK ED: managing 16–18 year olds (including legal adults aged 18) on adult ED sedation pathways by IAC-trained sedationists is routine, RCEM-consistent UK practice, and a blank age already displays an explicit on-screen reminder to verify the patient is 16 or over.

### 4. UK ED severity

**important** (certainty: high). Fixing the blank-age/DOB fail-open behaviour and adding a brief prompt for 16–18 year olds is good governance, but a trained ED clinician knowing their patient's age is unlikely to cause immediate harm from this wording alone.

### 5. Smallest correct wording change

Require a valid numeric age before displaying doses (blocking blank age rather than failing open), and when age is 16–18 add a one-line pathway prompt inside `#dose-output`:

> `Age 16–18: check your local adolescent/under-19 sedation pathway (NICE CG112 recommends specialist advice for ASA III+ or airway concerns and anaesthetic-trained administration for propofol).`

Sources: [NICE CG112 Recommendations 1.1.3, 1.4.4, 1.8.1–1.8.4](https://www.nice.org.uk/guidance/cg112/chapter/Recommendations); [RCEM Children in the Emergency Department 2025](https://rcem.ac.uk/wp-content/uploads/2025/04/Children-in-the-Emergency-Department.pdf).

---

## C03. The midazolam reduction starts too late for the UK product reviewed

### 1. Code check

**Verified — the code matches the finding (certainty: high).**

Current lines: `index.html:162-165`; `script.js:534, 542, 548, 553-560` (corresponding to `index.html:159-161` and `script.js:455, 463, 469, 474-481` at `af9e876`).

- The frailty checkbox is labelled `Frail / over 65?` (`index.html:164`).
- `script.js:534` sets `const elderly = isChecked('frail-elderly') || age > 65;` (note that strict `>` excludes age 65 itself as well as ages 60–64 unless the box is ticked).
- For age 64 without the checkbox ticked, the guide prints: `Midazolam: 1-2 mg IV over 1-2 min (max single dose 2.5 mg); repeat after 2-5 min` (`script.js:548`), rather than the reduced line `Midazolam: 0.5 mg IV over 1-2 min; repeat 0.5 mg` (`script.js:542`).

### 2. Source check

**Sources support the SmPC discrepancy, though RCEM does not fix an age-60 threshold (certainty: high).**

- **RCEM Procedural Sedation in the ED (Aug 2022), Appendix 10 (p. 33) and §6 (p. 16)** ([RCEM PDF](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf)): opened directly / verified via search. Gives `Adult` (`1 - 2 mg (max single dose 2.5mg)`, repeat after 2–5 min) and `Elderly` (`0.5mg`, repeat `0.5mg`), without defining a fixed age cut-off for "Elderly".
- **UK Midazolam 1 mg/mL SmPC (hameln pharma, §4.2, Conscious sedation)** ([EMC 6419](https://www.medicines.org.uk/emc/product/6419/smpc)): opened directly. Table column header is `"Adults ≥ 60 years / debilitated or chronically ill"` with initial IV dose 0.5–1 mg, titration doses 0.5–1 mg, and total dose `<3.5 mg`. Prose states that in adults over 60, debilitated, or chronically ill patients, the `"initial dose must be reduced to 0.5-1.0mg"` and warns that `"peak effect may be reached less rapidly"` (standard peak effect is 5–10 minutes).
- **BNF (Midazolam monograph)**: live `bnf.nice.org.uk` could not be opened (UK-only restriction). The May 2023 UK National Archives snapshot ([Archived BNF](https://webarchive.nationalarchives.gov.uk/ukgwa/20230504231020mp_/https://bnf.nice.org.uk/drugs/midazolam/)) gives `Adult: Initially 2–2.5 mg` and `Elderly: Initially 0.5–1 mg` (max 3.5 mg) without defining a numeric age cut-off in the dose entry.
- **RCUK 2025**: does not specify an ED procedural sedation midazolam age cut-off.

### 3. Verdict

**REAL BUT OVERSTATED** — real, lower severity: **Medium** (certainty: high). The mismatch against the UK midazolam SmPC is real: ages 60–65 (and chronically ill or debilitated adults under 66) do not receive the reduced midazolam prompt automatically, and the 2–5 minute repeat interval does not reflect slower peak onset in older adults. However, rating this High overstates harm: the tool follows RCEM Appendix 10 closely, its standard starting lower bound (1 mg IV over 1–2 min) sits within the SmPC's ≥60 starting range (0.5–1 mg), and slow titration under full RCEM monitoring makes immediate harm in a fit 60–65-year-old unlikely.

### 4. UK ED severity

**important** (certainty: high). Worth correcting to match the UK SmPC's age-60 and chronic-illness/debility threshold for midazolam (and fixing `age >= 65` where intended for other agents), but not an immediate patient-harm emergency for a trained clinician titrating slowly.

### 5. Smallest correct wording change

In the standard adult midazolam line (`script.js:548`) — or by triggering the reduced midazolam line at `age >= 60` — add the SmPC threshold and delayed-peak note:

> `Midazolam: 1-2 mg IV over 1-2 min (max single dose 2.5 mg); repeat after 2-5 min. For age 60 or over, debilitated or chronically ill patients: start with 0.5-1 mg IV and titrate more slowly (peak effect may take 5-10 min; usual max 3.5 mg).`

Sources: [UK Midazolam 1 mg/mL SmPC §4.2](https://www.medicines.org.uk/emc/product/6419/smpc); [RCEM Procedural Sedation in the ED 2022, Appendix 10](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf).

---

## C04. Laryngospasm advice skips mask CPAP before paralysis

### 1. Code check

**Verified — the code matches the finding (certainty: high).**

Current lines: `index.html:395-406`, specifically line `399` (corresponding to `index.html:392-396` at `af9e876`).

Inside `#complications-guide-content` (`Quick Reference - Adverse Events & Intervention (TROOPS/SIVA):`), the exact on-screen text is:

`Laryngospasm: 100% O₂ / jaw thrust with firm pressure in the notch behind the ear lobe (Larson's manoeuvre) / suxamethonium if refractory.`

It omits calling for help, stopping stimulation, clearing/suctioning the airway, applying CPAP with 100% oxygen via a well-sealed face mask, deepening sedation/anaesthesia, and providing ventilation/airway support if a neuromuscular blocker is given.

### 2. Source check

**Sources strongly support the claim (certainty: high).**

- **Association of Anaesthetists Quick Reference Handbook (QRH) 3-6, Laryngospasm and stridor v.1** ([NHS copy of AoA QRH 3-6 PDF](https://www.wuth.nhs.uk/media/21630/qrh-laryngospasm.pdf); confirmed unchanged as v.1 in the June 2023 AoA QRH edition): opened directly. Stepwise sequence is: (1) `"Call for help"`; (2) `"Perform jaw thrust and stop any other stimulation"`; (3) remove airway devices / suction blood or vomit; (4) `"Give CPAP with 100% oxygen and face mask"` (avoiding over-vigorous inflation; insert OPA/NPA if upper airway clearance is uncertain); (5) if persistent, continue CPAP, `"Deepen anaesthesia"`, `"Give a neuromuscular blocker"` (Box A: propofol, rocuronium, atracurium, or suxamethonium 0.25–0.5 mg/kg IV); (6) consider tracheal intubation.
- **RCEMLearning, Procedural sedation in Emergency Medicine (reviewed Sept 2024)** ([RCEMLearning](https://www.rcemlearning.org/reference/procedural-sedation-emergency-medicine-2024/)): opened directly. Under ketamine laryngospasm, notes that airway repositioning including Larson's manoeuvre and `"positive airway pressure administered via a facemask"` are usually sufficient to break the spasm.
- **RCUK 2025 Adult Advanced Life Support Guidelines** ([RCUK 2025 ALS](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-advanced-life-support-guidelines)): supports stepwise airway management and notes (in the CPR-induced consciousness section) that `"Neuromuscular blocking drugs alone should not be given to conscious patients"`; does not contain a specific sedation laryngospasm algorithm.

### 3. Verdict

**CONFIRMED** (certainty: high). This is a real, high-severity omission in a crisis quick-reference guide.

### 4. UK ED severity

**urgent** (certainty: high). Laryngospasm is an acute, life-threatening airway crisis where clinicians rely on cognitive aids under stress. Omitting mask CPAP with 100% oxygen (plus calling for help, stopping stimulation, and clearing secretions) and jumping directly to suxamethonium without mentioning deepening sedation or airway/ventilation support could plausibly cause patient harm now — either by failing to apply the primary non-pharmacological manoeuvre that breaks most laryngospasm or by prompting unprepared paralysis.

### 5. Smallest correct wording change

Replace `index.html:399` with:

> `Laryngospasm: call for help / stop stimulation and clear/suction airway / jaw thrust (Larson's manoeuvre) + CPAP with 100% O₂ via tight-fitting face mask / if refractory, continue CPAP, deepen sedation or give neuromuscular blocker (e.g. suxamethonium) with trained airway and ventilation support (follow AoA QRH 3-6).`

Sources: [Association of Anaesthetists QRH 3-6 Laryngospasm and stridor v.1](https://www.wuth.nhs.uk/media/21630/qrh-laryngospasm.pdf); [RCEMLearning Procedural Sedation 2024](https://www.rcemlearning.org/reference/procedural-sedation-emergency-medicine-2024/).

---

## C05. Unqualified benzodiazepine advice for agitation

### 1. Code check

**Verified — the code matches the finding (certainty: high).**

Current lines: `index.html:395-406`, specifically line `401` (corresponding to `index.html:393-399` at `af9e876`).

Inside `#complications-guide-content` (`Quick Reference - Adverse Events & Intervention (TROOPS/SIVA):`), the exact on-screen text is:

`Agitation: Reassurance / Benzodiazepine.`

There is no prompt to check airway, breathing, oxygenation, or pain first, no restriction to ketamine emergence reactions, and no warning regarding paradoxical benzodiazepine agitation or combined opioid/benzodiazepine respiratory depression.

### 2. Source check

**Sources strongly support the claim (certainty: high).**

- **RCEM Procedural Sedation in the ED (Aug 2022), Appendix 9 (pp. 30–31)** ([RCEM PDF](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf)): verified via search extract. Under ketamine, states benzodiazepines can be used to `"treat unpleasant reactions if they occur"`; under midazolam, specifically lists `"paradoxical disinhibition and agitation"` as a side effect.
- **UK Midazolam 1 mg/mL SmPC (hameln pharma, §4.4, Paradoxical reactions and Concomitant opioids)** ([EMC 6419](https://www.medicines.org.uk/emc/product/6419/smpc)): opened directly. Identifies agitation as a paradoxical reaction to midazolam (highest incidence in children and older adults), advising that `"discontinuation of the drug should be considered"`, and warns that concomitant opioids and midazolam may cause `"sedation, respiratory depression, coma and death"`.
- **MHRA Drug Safety Update (18 March 2020)** ([GOV.UK](https://www.gov.uk/drug-safety-update/benzodiazepines-and-opioids-reminder-of-risk-of-potentially-fatal-respiratory-depression)): opened directly. Confirms additive CNS depression from benzodiazepines and opioids increases risks of `"sedation, respiratory depression, coma, and death"`.
- **RCUK 2025 Adult In-Hospital Resuscitation Guidelines** ([RCUK 2025 Algorithm](https://www.resus.org.uk/sites/default/files/2025-10/Adult%20in%20hospital%20algorithm%202025.pdf)): reinforces structured ABCDE assessment to recognise and treat hypoxia and reversible causes first.

### 3. Verdict

**CONFIRMED** (certainty: high). Unqualified advice to give a benzodiazepine for any intra- or post-sedation agitation is clinically unsafe in a crisis quick-reference panel.

### 4. UK ED severity

**urgent** (certainty: high). During ED procedural sedation, acute agitation can be the presenting sign of hypoxia, airway obstruction, pain, or paradoxical midazolam disinhibition. Administering a benzodiazepine without first excluding hypoxia or recognising paradoxical midazolam agitation — particularly when fentanyl or morphine has already been given — could plausibly cause severe respiratory depression or missed hypoxia now.

### 5. Smallest correct wording change

Replace `index.html:401` with:

> `Agitation: check ABC, oxygenation (exclude hypoxia) and pain first; reassure in a calm space. Consider small titrated benzodiazepine only for severe ketamine emergence reaction (avoid if paradoxical benzodiazepine agitation; caution with opioids — additive respiratory depression).`

Sources: [RCEM Procedural Sedation in the ED 2022, Appendix 9](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf); [UK Midazolam 1 mg/mL SmPC §4.4](https://www.medicines.org.uk/emc/product/6419/smpc); [MHRA Drug Safety Update March 2020](https://www.gov.uk/drug-safety-update/benzodiazepines-and-opioids-reminder-of-risk-of-potentially-fatal-respiratory-depression).

---

## C06. Drug-specific contraindications reduced to generic cautions

### 1. Code check

**Verified — the code matches all four sub-claims (certainty: high).**

Current lines: `index.html:316-323`; `script.js:269-273, 560-563` (corresponding to `index.html:313-319` and `script.js:213-217, 481-483` at `af9e876`).

- `script.js:561` displays: `Ketamine: contraindicated in known or suspected schizophrenia. Caution in cardiovascular disease, active lung disease, raised intracranial pressure risk, globe injury and glaucoma.`
- `script.js:562` displays: `Propofol: contains soya and egg lecithin. Can cause hypotension and apnoea.`
- `script.js:560` displays: `Midazolam: use the 1 mg/mL strength only. Picking a high strength by mistake is a Never Event.` (No respiratory failure/depression contraindication is listed in this bullet.)
- `index.html:317-322` lists three checkboxes under `Contraindications`: `Known Allergy`, `Haemodynamic Instability`, and `Compromised Airway / GCS`. Ticking `Known Allergy` exports `CONTRAINDICATIONS NOTED: Allergy` to the EPR log (`script.js:270, 273`), without specifying allergy to a planned sedation agent.

### 2. Source check

**Sources support the SmPC differences, but also show the app follows RCEM 2022 Appendix 9 and that UK clinical allergy guidance differs from the propofol SmPC (certainty: high).**

- **RCEM Procedural Sedation in the ED (Aug 2022), Appendix 8 and 9 (pp. 29–31)** ([RCEM PDF](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf)): verified via search extract. Appendix 9 lists for ketamine `"Absolute contraindications: age less than 3 months, known or suspected schizophrenia"` and puts `"known or suspected cardiovascular disease"` under `"Relative contraindications"`; for propofol it lists `"Allergens: soya and egg lecithin in formulation"`. The app's ketamine and propofol bullets therefore reflect RCEM Appendix 9 closely.
- **UK Ketamine 50 mg/mL SmPC (Panpharma, §4.3)** ([EMC 2420](https://www.medicines.org.uk/emc/product/2420/smpc)): opened directly. Contraindicated where `"an elevation of blood pressure would constitute a serious hazard"`, and specifically in eclampsia/pre-eclampsia, `"severe coronary or myocardial disease, cerebrovascular accident or cerebral trauma"`. Archived BNF (May 2023) ([Archived BNF Ketamine](https://webarchive.nationalarchives.gov.uk/ukgwa/20230519145534mp_/https://bnf.nice.org.uk/drugs/ketamine/)) likewise lists severe cardiac disease, hypertension, eclampsia/pre-eclampsia, stroke, head trauma, raised ICP, and acute porphyrias as contraindications.
- **UK Propofol 1% SmPC (Aspen, §§4.3, 6.1)** ([EMC 5492](https://www.medicines.org.uk/emc/product/5492/smpc)): opened directly. Section 4.3 states propofol `"should not be used in patients who are hypersensitive to peanut or soya"`, while §6.1 lists purified egg phosphatide and refined soya-bean oil (egg allergy is not in §4.3). Crucially, however, **RCoA NAP6 (2018)** ([NAP6 PDF](https://www.rcoa.ac.uk/sites/default/files/documents/2019-09/NAP6-REPORT-2018-STD.pdf)) notes evidence that `"dispelled the notion that propofol is contraindicated in adults"` allergic to egg, soya, or peanut, and the **BSACI 2021 Egg Allergy Guideline** ([BSACI 2021](https://agupubs.onlinelibrary.wiley.com/doi/abs/10.1111/cea.14009)) confirms `"Propofol administration is safe in adult patients with egg allergy"`. The peanut/soya clause is therefore a known UK licence-versus-evidence discrepancy rather than an established cause of adult clinical harm.
- **UK Midazolam 1 mg/mL SmPC (hameln pharma, §4.3)** ([EMC 6419](https://www.medicines.org.uk/emc/product/6419/smpc)): opened directly. Contraindicated for conscious sedation in `"severe respiratory failure or acute respiratory depression"`. Archived BNF (May 2023) ([Archived BNF Midazolam](https://webarchive.nationalarchives.gov.uk/ukgwa/20230504231020mp_/https://bnf.nice.org.uk/drugs/midazolam/)) lists severe respiratory depression, compromised airway, CNS depression, and benzodiazepine-class contraindications including acute pulmonary insufficiency.

### 3. Verdict

**REAL BUT OVERSTATED** — real, lower severity: **Medium** (certainty: high). The SmPC contraindications for ketamine (severe coronary/myocardial disease and hazardous blood-pressure rises) and midazolam (severe respiratory failure / acute respiratory depression) are genuinely stricter than the guide's bullets, and the `Known Allergy` checkbox label is imprecise. However, rating this High inflates severity: the ketamine and propofol bullets faithfully reflect RCEM 2022 Appendix 9, the form already prompts for compromised airway/GCS, haemodynamic instability, and ASA III+ senior involvement, and omitting the propofol SmPC peanut clause does not represent a high-severity harm risk given RCoA NAP6 and BSACI evidence in adults.

### 4. UK ED severity

**important** (certainty: high). Clarifying drug-specific SmPC contraindications and narrowing the allergy checkbox to planned sedation agents improves clinical accuracy and EPR clarity, but trained UK ED clinicians are unlikely to cause immediate harm from the current RCEM-aligned wording.

### 5. Smallest correct wording change

1. In `index.html:319`, change `Known Allergy` to `Known allergy to planned sedation agent(s)` (and export `Allergy to planned agent` in `script.js:270`).
2. In `script.js:560-562`, refine the three drug bullets:
   - `Midazolam: use 1 mg/mL strength only (overdose from mis-selected high strength in conscious sedation is a Never Event). Contraindicated in severe respiratory failure or acute respiratory depression.`
   - `Ketamine: contraindicated in known/suspected schizophrenia, severe coronary/myocardial disease, eclampsia/pre-eclampsia, stroke/cerebral trauma, or where a blood-pressure rise is a serious hazard. Caution in other cardiovascular or active lung disease, raised ICP risk, globe injury and glaucoma.`
   - `Propofol: check stocked product SmPC (UK SmPCs contraindicate in peanut/soya hypersensitivity; contains refined soya oil and egg phosphatide, though RCoA NAP6/BSACI note food-allergy reactions are rare in adults). Can cause hypotension and apnoea.`

Sources: [UK Ketamine SmPC §4.3](https://www.medicines.org.uk/emc/product/2420/smpc); [UK Midazolam SmPC §4.3](https://www.medicines.org.uk/emc/product/6419/smpc); [UK Propofol 1% SmPC §§4.3, 6.1](https://www.medicines.org.uk/emc/product/5492/smpc); [RCEM 2022 Appendix 9](https://rcem.ac.uk/wp-content/uploads/2022/08/RCEM_BPC_Procedural_Sedation_Final_Aug_22.pdf); [RCoA NAP6 2018](https://www.rcoa.ac.uk/sites/default/files/documents/2019-09/NAP6-REPORT-2018-STD.pdf); [BSACI 2021](https://agupubs.onlinelibrary.wiley.com/doi/abs/10.1111/cea.14009).
