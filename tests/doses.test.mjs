// Checks the dose guide (per kg only, no totals for the patient) and the drug totals on the sedation record, on the website
// (index.html) and the SharePoint copy (index-standalone.html). Doses are the ones the tool
// shows, which it takes from RCEM Procedural Sedation in the ED (Aug 2022): propofol 0.5 to 1 mg/kg,
// ketamine 1 mg/kg dissociative or 0.3 mg/kg analgesic, fentanyl up to 0.5 micrograms/kg, midazolam
// 1 to 2 mg; elderly or frail: propofol 10 to 20 mg, ketamine 10 to 30 mg, midazolam 0.5 mg.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { openPage, closeBrowser, set, text } from './helpers.mjs';

after(closeBrowser);

async function doses(file, kg, frail = false) {
    const p = await openPage(file);
    await set(p, '#weight', kg);
    await set(p, '#age', 30);
    if (frail) await set(p, '#frail-elderly', true);
    await p.click('#calculate-doses-button');
    return [p, await text(p, '#dose-output')];
}

async function give(p, drug, dose) {
    await p.click(`#drug-admin-container button[data-drug="${drug}"]`);
    await p.waitForSelector('#custom-modal-backdrop:not(.hidden)');
    await p.fill('#custom-modal-input', String(dose));
    await p.click('#custom-modal-ok');
    await p.waitForSelector('#custom-modal-backdrop.hidden', { state: 'attached' });
}

for (const file of ['index.html', 'index-standalone.html']) {
    test(`${file}: loads with no script errors`, async () => {
        const p = await openPage(file);
        assert.deepEqual(p.errors, []);
    });

    test(`${file}: the guide shows per-kg doses and no total for the weight entered`, async () => {
        const [, out] = await doses(file, 70);
        assert.match(out, /Adult starting doses, per kg/);
        assert.match(out, /Propofol: 0\.5-1 mg\/kg IV; repeat 0\.5 mg\/kg/);
        assert.match(out, /Ketamine \(dissociative\): 1 mg\/kg IV over 30-60 s; repeat 0\.25-0\.5 mg\/kg/);
        assert.match(out, /Ketamine \(analgesia, sub-dissociative\): 0\.3 mg\/kg IV/);
        assert.match(out, /Midazolam: 1-2 mg IV/);
        assert.match(out, /Fentanyl: up to 0\.5 mcg\/kg IV/);
        assert.doesNotMatch(out, /70 kg/);
        assert.doesNotMatch(out, /35-70 mg|\b21 mg|35 mcg/);
    });

    test(`${file}: the elderly and frail doses are always shown`, async () => {
        const [, out] = await doses(file, 100, true);
        assert.match(out, /Elderly \(over 65\) or frail/);
        assert.match(out, /Propofol: 10-20 mg IV, given slowly/);
        assert.match(out, /Ketamine \(dissociative\): 10-30 mg IV/);
        assert.match(out, /Midazolam: 0\.5 mg IV/);
    });

    test(`${file}: changing the weight or age does not change the guide`, async () => {
        const [p, before] = await doses(file, 70);
        await set(p, '#weight', 50);
        await set(p, '#age', 80);
        assert.equal(await text(p, '#dose-output'), before);
    });

    test(`${file}: the guide shows with no weight entered, and the button hides it again`, async () => {
        const p = await openPage(file);
        await p.click('#calculate-doses-button');
        assert.match(await text(p, '#dose-output'), /Adult starting doses/);
        await p.click('#calculate-doses-button');
        assert.ok(await p.$eval('#dose-output', (el) => el.classList.contains('hidden')));
    });

    test(`${file}: drug totals add up, fentanyl in micrograms and the rest in mg`, async () => {
        const p = await openPage(file);
        await give(p, 'Fentanyl', 25);
        await give(p, 'Fentanyl', 25);
        await give(p, 'Propofol', 40);
        await give(p, 'Propofol', 20);
        await set(p, '#weight', 70); // any edit refreshes the record
        const log = await text(p, '#epr-log-output');
        assert.match(log, /Total Drugs: Fentanyl 50 mcg, Propofol 60 mg/);
        assert.match(log, /Fentanyl 25 mcg/);
        assert.match(log, /Propofol 40 mg/);
    });
}
