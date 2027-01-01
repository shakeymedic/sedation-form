// Checks the clinical wording changed after the December 2026 reviews. Sources and old wording are
// in docs/perplexity-clinical-fixes.md. Each test name starts with the finding it covers.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { openPage, closeBrowser, set, text } from './helpers.mjs';

after(closeBrowser);

async function doses(file, { kg = 70, age = 30, frail, bmi } = {}) {
    const p = await openPage(file);
    await set(p, '#weight', kg);
    if (age !== null) await set(p, '#age', age);
    if (frail) await set(p, '#frail-elderly', true);
    if (bmi) await set(p, '#airway-bmi', true);
    await p.click('#calculate-doses-button');
    return text(p, '#dose-output');
}
const inOrder = (out, ...parts) => parts.reduce((from, part) => {
    const at = out.indexOf(part, from);
    assert.ok(at >= 0, `"${part}" is missing or out of order in: ${out}`);
    return at + part.length;
}, 0);

for (const file of ['index.html', 'index-standalone.html']) {
    test(`${file}: C01 fentanyl: BMI over 35 is dosed on lean body weight, which the guide tells you but does not work out`, async () => {
        const out = await doses(file, { kg: 200, bmi: true });
        assert.match(out, /If BMI is over 35, dose on estimated lean body weight, not total body weight/);
        assert.doesNotMatch(out, /\b(45|38|100) mcg/);
    });

    test(`${file}: C02 ages 16 to 18 are pointed to NICE CG112, and under 16s to the paediatric guideline`, async () => {
        const out = await doses(file, { age: 17 });
        assert.match(out, /Age 16 to 18: NICE CG112 .*specialist advice first if ASA III or above/);
        assert.match(out, /Under 16: use your paediatric sedation guideline/);
    });

    test(`${file}: C03 midazolam is reduced from age 60; the other drugs change above 65`, async () => {
        const out = await doses(file, { age: 30 });
        assert.match(out, /Midazolam: 1-2 mg IV .*If 60 or over, debilitated or chronically ill: 0\.5-1 mg IV .*usual total up to 3\.5 mg/);
        assert.match(out, /Elderly \(over 65\) or frail.*Midazolam: 0\.5 mg IV over 1-2 min; repeat 0\.5 mg/s);
    });

    test(`${file}: C04, C05 the adverse event guide puts airway steps before drugs`, async () => {
        const out = await text(await openPage(file), '#complications-guide-content');
        inOrder(out, 'Laryngospasm: Call for help', 'stop stimulation', 'jaw thrust', 'clear the airway', 'CPAP with 100% O₂', 'suxamethonium', 'Hypotension:');
        inOrder(out, 'Agitation: Check airway, breathing, oxygenation and pain first', 'Midazolam can itself cause agitation', 'ketamine recovery reaction', 'benzodiazepine');
    });

    test(`${file}: C06 contraindications name the drug, and allergy means the planned agent`, async () => {
        const out = await doses(file, { age: 40 });
        assert.match(out, /Contraindicated in severe respiratory failure or acute respiratory depression/);
        assert.match(out, /severe coronary or myocardial disease, stroke, cerebral trauma, eclampsia or pre-eclampsia/);
        assert.match(out, /do not use if hypersensitive to peanut or soya/);
        const p = await openPage(file);
        await set(p, '#ci-allergy', true);
        assert.match(await text(p, '#epr-log-output'), /CONTRAINDICATIONS NOTED: Allergy to planned agent/);
    });
}
