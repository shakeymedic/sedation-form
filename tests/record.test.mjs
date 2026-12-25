// Checks that the sedation record keeps and reports exactly what was entered.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { openPage, closeBrowser, root, set, text } from './helpers.mjs';
import { buildStandalone } from '../scripts/build-standalone.mjs';

after(closeBrowser);

const log = (p) => text(p, '#epr-log-output');

async function modal(p, value, unit) {
    await p.waitForSelector('#custom-modal-backdrop:not(.hidden)');
    await p.fill('#custom-modal-input', String(value));
    if (unit) await p.selectOption('#custom-modal-unit', unit);
    await p.click('#custom-modal-ok');
}
async function give(p, drug, dose) {
    await p.click(`button[data-drug="${drug}"]`);
    await modal(p, dose);
    await p.waitForSelector('#custom-modal-backdrop.hidden', { state: 'attached' });
}
async function open(file) {
    const p = await openPage(file);
    p.on('dialog', (d) => d.accept());
    return p;
}

test('the SharePoint copy is built from the current files (npm run build)', () => {
    assert.ok(readFileSync(path.join(root, 'index-standalone.html'), 'utf8') === buildStandalone());
});

for (const file of ['index.html', 'index-standalone.html']) {
    test(`${file}: observations, drugs, times and a running timer survive a refresh`, async () => {
        const p = await open(file);
        await p.click('#sedation-timer-button');
        for (const [name, v] of [['Heart rate', '88'], ['Blood pressure', '120/70'], ['Oxygen saturation', '97'], ['Respiratory rate', '14'], ['End-tidal', '4.8']])
            await p.fill(`#monitoring-log-body input[aria-label^="${name}"]`, v);
        await p.selectOption('#monitoring-log-body select', '3');
        await give(p, 'Propofol', 40);
        await p.click('#procedure-start-button');
        await p.reload();
        const out = await log(p);
        assert.match(out, /HR 88, BP 120\/70, SpO2 97%, RR 14, EtCO2 4\.8, Score 3/);
        assert.match(out, /Propofol 40 mg/);
        assert.match(out, /Proc Start: \d\d:\d\d/);
        assert.equal(await p.inputValue('#monitoring-log-body input[aria-label^="Heart rate"]'), '88');
        assert.equal(await text(p, '#sedation-timer-button'), 'STOP TIMER');
        assert.equal(await p.locator('#monitoring-log-body tr').count(), 1);
        assert.deepEqual(p.errors, []);
    });

    test(`${file}: Enter in a text box removes nothing; removing a drug updates the total`, async () => {
        const p = await open(file);
        await give(p, 'Propofol', 40);
        await give(p, 'Propofol', 20);
        await p.focus('#procedure');
        await p.keyboard.press('Enter');
        assert.match(await log(p), /Total Drugs: Propofol 60 mg/);
        await p.click('#drug-table-body .row-remove');
        assert.match(await log(p), /Total Drugs: Propofol 20 mg/);
    });

    test(`${file}: units are right for reversal agents and other drugs, and a dose must be a number`, async () => {
        const p = await open(file);
        await give(p, 'Naloxone', 100);
        await p.click('button[data-drug="Other"]');
        await modal(p, 'Metaraminol <b>');
        await p.waitForSelector('#custom-modal-unit-row:not(.hidden)');
        await p.fill('#custom-modal-input', 'half');
        await p.click('#custom-modal-ok');
        assert.ok(await p.isVisible('#custom-modal-error'));
        await modal(p, 0.5, 'mg');
        await p.waitForSelector('#custom-modal-backdrop.hidden', { state: 'attached' });
        assert.match(await log(p), /Total Drugs: Naloxone 100 mcg, Metaraminol <b> 0\.5 mg/);
    });

    test(`${file}: nothing is stated that was not entered`, async () => {
        const out = await log(await open(file));
        assert.match(out, /Allergies: Not recorded/);
        assert.match(out, /Capacity: Not recorded/);
        assert.match(out, /Target: Not recorded/);
        assert.match(out, /waveform capnography\): Not recorded/);
    });

    test(`${file}: changing capacity drops the consent type that no longer applies`, async () => {
        const p = await open(file);
        await set(p, 'input[name="capacity"][value="Yes"]');
        await set(p, 'input[name="consent-type"][value="Written"]');
        assert.match(await log(p), /Consent: Written/);
        await set(p, 'input[name="capacity"][value="No"]');
        assert.match(await log(p), /Capacity: No\s?Risks.*Consent: Not recorded/);
    });

    test(`${file}: letter gives 48 h for driving and 24 h for the rest, also just after midnight`, async () => {
        const p = await openPage(file);
        await p.clock.setFixedTime(new Date('2026-12-25T23:50:00'));
        await p.click('#procedure-end-button');
        await p.clock.setFixedTime(new Date('2026-12-26T00:20:00'));
        await p.click('#create-discharge-letter-btn');
        assert.match(await text(p, '#letter-date-start'), /25 Dec/);
        assert.match(await text(p, '#letter-date-end'), /26 Dec/);
        assert.match(await text(p, '#letter-drive-date-end'), /27 Dec/);
        assert.equal(await text(p, '#letter-drive-time-end'), '23:50');
    });

    test(`${file}: long notes print in full`, async () => {
        const p = await open(file);
        const note = 'Brief apnoea, airway repositioned. '.repeat(30).trim();
        await p.fill('#complications-notes', note);
        await p.emulateMedia({ media: 'print' });
        const copy = p.locator('.print-note[data-for="complications-notes"]');
        assert.ok(await copy.isVisible());
        assert.equal(await copy.textContent(), note);
        assert.ok(await copy.evaluate((el) => el.scrollHeight <= el.clientHeight + 1));
    });

    test(`${file}: Clear Form empties everything`, async () => {
        const p = await open(file);
        await set(p, '#patient-name', 'Test Patient');
        await give(p, 'Ketamine', 70);
        await Promise.all([p.waitForNavigation(), p.click('#clear-form-button')]);
        assert.equal(await p.inputValue('#patient-name'), '');
        assert.match(await log(p), /No drugs recorded yet/);
    });
}
