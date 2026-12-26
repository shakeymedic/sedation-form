// Checks the dose guide and the drug totals on the sedation record, on the website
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

    test(`${file}: 70 kg adult`, async () => {
        const [, out] = await doses(file, 70);
        assert.match(out, /Adult starting doses, 70 kg/);
        assert.match(out, /Propofol: 35-70 mg IV \(0\.5-1 mg\/kg\); repeat 35 mg/);
        assert.match(out, /Ketamine \(dissociative\): 70 mg IV over 30-60 s \(1 mg\/kg\); repeat 18-35 mg/);
        assert.match(out, /Ketamine \(analgesia, sub-dissociative\): 21 mg IV \(0\.3 mg\/kg\)/);
        assert.match(out, /Midazolam: 1-2 mg IV/);
        assert.match(out, /Fentanyl: up to 35 mcg IV \(0\.5 mcg\/kg\)/);
    });

    const elderlyDoses = (out) => {
        assert.match(out, /Elderly \/ frail starting doses/);
        assert.match(out, /Propofol: 10-20 mg IV, given slowly/);
        assert.match(out, /Ketamine \(dissociative\): 10-30 mg IV/);
        assert.match(out, /Midazolam: 0\.5 mg IV/);
    };

    test(`${file}: frail tick box gives the RCEM elderly doses`, async () => {
        const [, out] = await doses(file, 100, true);
        elderlyDoses(out);
    });

    test(`${file}: doses follow the age and weight after they are first shown`, async () => {
        const [p] = await doses(file, 70);
        await set(p, '#weight', 50);
        assert.match(await text(p, '#dose-output'), /Propofol: 25-50 mg/);
        await set(p, '#age', 80);
        elderlyDoses(await text(p, '#dose-output'));
        for (const age of [6, 15]) {
            await set(p, '#age', age);
            const out = await text(p, '#dose-output');
            assert.match(out, /No doses shown/);
            assert.doesNotMatch(out, /\d mg/);
        }
        await set(p, '#age', 30);
        await set(p, '#weight', 700);
        assert.match(await text(p, '#dose-output'), /Check the weight/);
    });

    test(`${file}: no weight, no doses`, async () => {
        const p = await openPage(file);
        p.on('dialog', (d) => d.dismiss());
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
