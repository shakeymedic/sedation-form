// Checks the dose guide and the drug totals on the sedation record, on the website
// (index.html) and the SharePoint copy (index-standalone.html). Doses are the ones the tool
// shows, which it takes from RCEM Procedural Sedation in the ED (Aug 2022): propofol 0.5 to 1 mg/kg (0.25 to
// 0.5 mg/kg frail), ketamine 1 mg/kg dissociative or 0.3 mg/kg analgesic, fentanyl up to
// 0.5 micrograms/kg, midazolam 1 to 2 mg.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { openPage, closeBrowser, set, text } from './helpers.mjs';

after(closeBrowser);

async function doses(file, kg, frail = false) {
    const p = await openPage(file);
    await set(p, '#weight', kg);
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
        assert.match(out, /Propofol \(Adult\): 35-70 mg \(0\.5-1\.0 mg\/kg IV\)/);
        assert.match(out, /Ketamine \(Dissociative\): 70 mg \(1 mg\/kg/);
        assert.match(out, /Ketamine \(Analgesia, sub-dissociative\): 21\.0 mg \(0\.3 mg\/kg/);
        assert.match(out, /Midazolam \(Adjunct\): 1-2 mg/);
        assert.match(out, /Fentanyl \(Adjunct\): Up to 35 mcg \(Up to 0\.5 mcg\/kg/);
    });

    test(`${file}: frail or elderly halves the propofol range`, async () => {
        const [, out] = await doses(file, 60, true);
        assert.match(out, /Propofol \(Frail\/Elderly\): 15-30 mg \(0\.25-0\.5 mg\/kg IV\)/);
        assert.doesNotMatch(out, /Propofol \(Adult\)/);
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
        assert.match(log, /Total Drugs: Fentanyl 50mcg, Propofol 60mg/);
        assert.match(log, /Fentanyl 25 mcg/);
        assert.match(log, /Propofol 40 mg/);
    });
}
