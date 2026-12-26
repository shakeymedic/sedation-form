// Checks the clinical wording changed after the December 2026 reviews. Sources and old wording are
// in docs/perplexity-clinical-fixes.md. Each test name starts with the finding it covers.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { openPage, closeBrowser, set, text } from './helpers.mjs';

after(closeBrowser);

async function doses(file, { kg = 70, age, frail } = {}) {
    const p = await openPage(file);
    await set(p, '#weight', kg);
    if (age !== undefined) await set(p, '#age', age);
    if (frail) await set(p, '#frail-elderly', true);
    await p.click('#calculate-doses-button');
    return text(p, '#dose-output');
}
const inOrder = (out, ...parts) => parts.reduce((from, part) => {
    const at = out.indexOf(part, from);
    assert.ok(at >= 0, `"${part}" is missing or out of order in: ${out}`);
    return at + part.length;
}, 0);

for (const file of ['index.html', 'index-standalone.html']) {
    test(`${file}: C01 fentanyl warns against total body weight in obesity, for every adult`, async () => {
        for (const who of [{ kg: 200, age: 54 }, { kg: 200, age: 80 }, { kg: 200, frail: true }])
            assert.match(await doses(file, who), /Fentanyl: up to 100 mcg IV .*If obese, this is too high: work it out from estimated lean body weight/);
    });

    test(`${file}: C02 ages 16 to 18 are pointed to NICE CG112, 19 and over are not`, async () => {
        for (const age of [16, 18]) {
            const out = await doses(file, { age });
            assert.match(out, /Age 16 to 18: NICE CG112 .*specialist advice first if ASA III or above/);
            assert.match(out, /Adult starting doses/);
        }
        assert.doesNotMatch(await doses(file, { age: 19 }), /CG112/);
        assert.match(await doses(file), /Age not entered: .*Under 19: NICE CG112 applies/);
        assert.match(await doses(file, { age: 15 }), /No doses shown/);
    });

    test(`${file}: C03 midazolam is reduced from age 60; other drugs still change above 65`, async () => {
        assert.match(await doses(file, { age: 59 }), /Midazolam: 1-2 mg IV .*If 60 or over, debilitated or chronically ill: 0\.5-1 mg IV/);
        for (const age of [60, 65]) {
            const out = await doses(file, { age });
            assert.match(out, /Midazolam: 0\.5-1 mg IV .*usual total up to 3\.5 mg/);
            assert.doesNotMatch(out, /1-2 mg IV/);
            assert.match(out, /Propofol: 35-70 mg IV/);
        }
        assert.match(await doses(file, { age: 66 }), /Midazolam: 0\.5 mg IV over 1-2 min; repeat 0\.5 mg/);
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
