// Checks for the faults found in the December 2026 reviews (docs/perplexity-review-astra.md and
// docs/perplexity-security-neon.md). Each test name starts with the finding it covers.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { openPage, closeBrowser, root, set, text } from './helpers.mjs';

after(closeBrowser);

const KEY = 'sedation_record_v2';
const log = (p) => text(p, '#epr-log-output');
const shown = (p, selector) => p.locator(selector).isVisible();

async function open(file, size) {
    const p = await openPage(file, size);
    p.on('dialog', (d) => d.accept());
    return p;
}
async function at(p, when) { await p.clock.setFixedTime(new Date(when)); }
async function give(p, drug, dose) {
    await p.click(`button[data-drug="${drug}"]`);
    await p.waitForSelector('#custom-modal-backdrop:not(.hidden)');
    await p.fill('#custom-modal-input', String(dose));
    await p.click('#custom-modal-ok');
    await p.waitForSelector('#custom-modal-backdrop.hidden', { state: 'attached' });
}
const tickDischarge = async (p) => { for (const id of ['vitals', 'aao', 'oral', 'pain', 'home']) await set(p, `#dc-${id}`, true); };

test('F-07: the test workflow has read-only access and fixed versions', () => {
    const yml = readFileSync(path.join(root, '.github/workflows/tests.yml'), 'utf8');
    assert.match(yml, /^permissions:\n  contents: read$/m);
    for (const [, ref] of yml.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/);
    assert.match(yml, /playwright@\d+\.\d+\.\d+\b/);
});

for (const file of ['index.html', 'index-standalone.html']) {
    test(`${file}: B01 long text boxes print in full`, async () => {
        const p = await open(file, { width: 756, height: 1080 }); // A4 less the margins
        const allergies = 'Penicillin rash, co-amoxiclav rash, latex allergy, chlorhexidine anaphylaxis, '.repeat(3) + 'END';
        await p.fill('#allergies', allergies);
        await p.emulateMedia({ media: 'print' });
        const copy = p.locator('.print-note[data-for="allergies"]');
        assert.equal(await copy.textContent(), allergies);
        assert.ok(await copy.isVisible());
        assert.ok(await copy.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1));
        assert.ok(!(await shown(p, '#allergies')));
        assert.equal(await text(p, '.print-note[data-for="indication"]'), 'Not recorded');
    });

    for (const drug of ['Naloxone', 'Flumazenil']) {
        test(`${file}: B02 adding, re-timing or removing ${drug} unticks the 2 hour wait`, async () => {
            const p = await open(file);
            const recheck = async (change) => {
                await set(p, '#dc-reversal-time', true);
                assert.match(await log(p), /Reversal Wait OK/);
                await change();
                assert.doesNotMatch(await log(p), /Reversal Wait OK/);
                assert.ok(await shown(p, '#reversal-note'));
            };
            await recheck(() => give(p, drug, 100));
            await recheck(() => p.fill('#drug-table-body .time-input', '00:01'));
            await recheck(() => p.click('#drug-table-body .row-remove'));
            await set(p, '#dc-reversal-time', true);
            await give(p, 'Propofol', 40);
            assert.match(await log(p), /Reversal Wait OK/);
        });
    }

    test(`${file}: B03 a letter with nothing recorded is a draft and invents no time or drug`, async () => {
        const p = await open(file);
        await p.fill('#signoff-time', '10:00');
        await p.click('#create-discharge-letter-btn');
        assert.equal(await text(p, '#letter-drugs-given'), '[Medication not recorded]');
        for (const id of ['time-start', 'time-end', 'drive-time-end']) assert.doesNotMatch(await text(p, `#letter-${id}`), /\d/);
        await p.emulateMedia({ media: 'print' });
        assert.ok(await shown(p, '#letter-draft'));
        assert.match(await text(p, '#letter-draft'), /DRAFT.*Discharge criteria not ticked/);
    });

    test(`${file}: B03 a sedative after the procedure end needs the end time corrected`, async () => {
        const p = await open(file);
        await at(p, '2026-12-25T11:00:00');
        await p.click('#procedure-end-button');
        await at(p, '2026-12-25T11:15:00');
        await give(p, 'Midazolam', 1);
        await tickDischarge(p);
        await at(p, '2026-12-25T12:00:00');
        await p.click('#create-discharge-letter-btn');
        assert.match(await text(p, '#letter-draft'), /Midazolam is recorded at 11:15/);
        assert.doesNotMatch(await text(p, '#letter-time-start'), /\d/);
        await p.fill('#letter-sedation-end', '2026-12-25T11:20');
        assert.ok(!(await shown(p, '#letter-draft')));
        assert.equal(await text(p, '#letter-time-end'), '11:20');
        assert.match(await text(p, '#letter-drive-date-end'), /27 Dec/);
    });

    test(`${file}: B04 a failed save is shown, and cleared when saving works again`, async () => {
        const p = await open(file);
        await p.fill('#patient-name', 'Test');
        assert.equal(await text(p, '#save-status-text'), 'Saved');
        assert.ok(!(await shown(p, '#save-warning')));
        await p.evaluate(() => {
            window.realSet = Storage.prototype.setItem;
            Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
        });
        await p.fill('#allergies', 'Latex');
        assert.equal(await text(p, '#save-status-text'), 'Not saved');
        assert.ok(await shown(p, '#save-warning'));
        await p.evaluate(() => { Storage.prototype.setItem = window.realSet; });
        await p.fill('#allergies', 'Latex rash');
        assert.equal(await text(p, '#save-status-text'), 'Saved');
        assert.ok(!(await shown(p, '#save-warning')));
    });

    test(`${file}: B04 storage blocked from the start is never called saved`, async () => {
        const p = await open(file);
        await p.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('no', 'SecurityError'); }; });
        await p.reload();
        await p.fill('#allergies', 'Latex');
        assert.equal(await text(p, '#save-status-text'), 'Not saved');
        assert.ok(await shown(p, '#save-warning'));
        assert.match(await log(p), /Allergies: Latex/);
    });

    test(`${file}: B05 weight and blood pressure stay readable at every width`, async () => {
        const p = await open(file);
        await p.fill('#weight', '127.5');
        await p.fill('#pre-vital-bp', '120/80');
        for (const width of [320, 360, 393, 600, 768, 860, 861, 900, 1023, 1024, 1280]) {
            await p.setViewportSize({ width, height: 700 });
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `page is wider than ${width}px`);
            for (const id of ['weight', 'pre-vital-bp']) {
                const [client, scroll] = await p.$eval('#' + id, (el) => [el.clientWidth, el.scrollWidth]);
                assert.ok(client >= 40 && scroll <= client, `${id} at ${width}px: ${scroll} in ${client}`);
            }
        }
    });

    test(`${file}: B07 the record keeps its date across midnight`, async () => {
        const p = await open(file);
        await at(p, '2026-12-25T23:50:00');
        await p.click('#procedure-end-button');
        await give(p, 'Propofol', 40);
        await at(p, '2026-12-26T00:20:00');
        await give(p, 'Fentanyl', 25);
        await p.fill('#indication', 'Test');
        const out = await log(p);
        assert.match(out, /RECORD \(25 Dec 2026\)/);
        assert.match(out, /End: 23:50 \|/);
        assert.match(out, /- 23:50: Propofol/);
        assert.match(out, /- 00:20 \(26 Dec\): Fentanyl/);
        await p.locator('#drug-table-body .time-input').nth(1).fill('23:58');
        assert.match(await log(p), /- 23:58: Fentanyl/);
        await p.reload();
        assert.match(await log(p), /RECORD \(25 Dec 2026\)/);
        await p.emulateMedia({ media: 'print' });
        assert.match(await text(p, '#print-times'), /Record date: 25 Dec 2026/);
    });

    test(`${file}: B07 a corrected observation time corrects its T+ label`, async () => {
        const p = await open(file);
        await at(p, '2026-12-25T15:30:00');
        await p.click('#sedation-timer-button');
        await at(p, '2026-12-25T15:35:00');
        await p.waitForFunction(() => document.querySelector('#timer-display').textContent === '00:05:00');
        await p.click('#add-obs-button');
        const row = p.locator('#monitoring-log-body tr').nth(1);
        await row.locator('input[aria-label^="Heart rate"]').fill('80');
        assert.match(await log(p), /15:35 \(T\+5m\)/);
        await row.locator('.time-input').fill('15:42');
        assert.match(await log(p), /15:42 \(T\+12m\)/);
        assert.equal(await row.locator('input[aria-label="Heart rate, T+12m"]').count(), 1);
        await row.locator('.time-input').fill('15:20');
        assert.match(await log(p), /15:20 \(Pre\)/);
        await row.locator('.time-input').fill('15:35');
        assert.match(await log(p), /15:35 \(T\+5m\)/);
    });

    test(`${file}: T+ counts from the first timer start after the timer is stopped and restarted`, async () => {
        const p = await open(file);
        await at(p, '2026-12-25T15:30:00');
        await p.click('#sedation-timer-button');
        await at(p, '2026-12-25T15:35:00');
        await p.waitForFunction(() => document.querySelector('#timer-display').textContent === '00:05:00');
        await p.click('#sedation-timer-button');
        await at(p, '2026-12-25T15:50:00');
        await p.click('#add-obs-button');
        const row = p.locator('#monitoring-log-body tr').nth(1);
        await row.locator('input[aria-label^="Heart rate"]').fill('72');
        assert.match(await log(p), /15:50 \(T\+20m\)/);
        await p.click('#sedation-timer-button');
        await at(p, '2026-12-25T15:55:00');
        await p.click('#add-obs-button');
        const row2 = p.locator('#monitoring-log-body tr').nth(2);
        await row2.locator('input[aria-label^="Heart rate"]').fill('70');
        assert.match(await log(p), /15:55 \(T\+25m\)/);
    });

    test(`${file}: B08 an observation reminder survives a refresh until it is dealt with`, async () => {
        const p = await open(file);
        await at(p, '2026-12-25T15:30:00');
        await p.click('#sedation-timer-button');
        assert.ok(!(await shown(p, '#obs-toast')));
        await at(p, '2026-12-25T15:35:01');
        await p.waitForSelector('#obs-toast:not(.hidden)');
        await p.reload();
        assert.ok(await shown(p, '#obs-toast'));
        await p.click('#dismiss-toast-button');
        await p.reload();
        assert.ok(!(await shown(p, '#obs-toast')));
        await at(p, '2026-12-25T15:40:01');
        await p.waitForSelector('#obs-toast:not(.hidden)');
        await p.click('#add-obs-button');
        assert.ok(!(await shown(p, '#obs-toast')));
    });

    test(`${file}: B09 hidden consent answers and unasked airway questions are not reported`, async () => {
        const p = await open(file);
        await set(p, 'input[name="capacity"][value="Yes"]');
        await set(p, '#consent-leaflet', true);
        await set(p, '#consent-questions', true);
        await set(p, 'input[name="airway-mallampati"][value="II"]');
        assert.match(await log(p), /Leaflet Given, Questions Answered/);
        await set(p, 'input[name="capacity"][value="No"]');
        const out = await log(p);
        assert.doesNotMatch(out, /Consent Notes/);
        assert.match(out, /Mallampati II \| ULBT - \| Flags: Not recorded/);
    });

    test(`${file}: B10 who gave each dose can be corrected`, async () => {
        const p = await open(file);
        await p.fill('#sedationist', 'Test A');
        await give(p, 'Propofol', 40);
        await p.fill('#sedationist', 'Test B');
        await give(p, 'Propofol', 20);
        assert.match(await log(p), /40 mg \(Test A\).*20 mg \(Test B\)/);
        const by = p.locator('#drug-table-body input[aria-label="Propofol given by"]');
        await by.nth(0).fill('Test C');
        await by.nth(1).fill('');
        assert.match(await log(p), /40 mg \(Test C\).*20 mg \(given by: Not recorded\)/);
        await p.emulateMedia({ media: 'print' });
        assert.match(await p.innerText('#drug-table-body'), /Test C[^]*Not recorded/);
    });

    test(`${file}: B11 what is on screen is what prints`, async () => {
        const p = await open(file);
        await p.evaluate(() => { window.printed = []; window.print = () => window.printed.push(document.body.classList.contains('printing-letter') ? 'letter' : 'record'); });
        await p.click('#header-print-btn');
        await p.click('#create-discharge-letter-btn');
        await p.click('#header-print-btn');
        assert.ok(await shown(p, '#discharge-letter-view'));
        await p.emulateMedia({ media: 'print' }); // as when the browser's own print menu is used
        assert.ok(await shown(p, '#discharge-letter-view'));
        assert.ok(!(await shown(p, '#main-app-container')));
        await p.emulateMedia({ media: 'screen' });
        await p.click('#close-letter-btn');
        await p.click('#header-print-btn');
        assert.deepEqual(await p.evaluate(() => window.printed), ['record', 'letter', 'record']);
        await p.emulateMedia({ media: 'print' });
        assert.ok(!(await shown(p, '#discharge-letter-view')));
        assert.ok(await shown(p, '#main-app-container'));
    });

    test(`${file}: B12 the keyboard stays in the dose box and returns to the drug button`, async () => {
        const p = await open(file);
        const focused = () => p.evaluate(() => document.activeElement.id || document.activeElement.dataset.drug);
        const walk = async (key, n) => { const seen = []; for (let i = 0; i < n; i++) { await p.keyboard.press(key); seen.push(await focused()); } return seen; };
        await p.focus('button[data-drug="Naloxone"]');
        await p.keyboard.press('Enter');
        await p.waitForFunction(() => document.activeElement.id === 'custom-modal-input');
        assert.deepEqual(await walk('Tab', 4), ['custom-modal-ok', 'custom-modal-cancel', 'custom-modal-input', 'custom-modal-ok']);
        assert.deepEqual(await walk('Shift+Tab', 2), ['custom-modal-input', 'custom-modal-cancel']);
        assert.ok(await p.$eval('header', (el) => el.inert));
        await p.keyboard.press('Escape');
        await p.waitForSelector('#custom-modal-backdrop.hidden', { state: 'attached' });
        assert.equal(await focused(), 'Naloxone');
        assert.ok(!(await p.$eval('header', (el) => el.inert)));
        await p.click('button[data-drug="Other"]');
        await p.waitForFunction(() => document.activeElement.id === 'custom-modal-input');
        await p.fill('#custom-modal-input', 'Metaraminol');
        await p.keyboard.press('Enter');
        await p.waitForSelector('#custom-modal-unit-row:not(.hidden)');
        await p.waitForFunction(() => document.activeElement.id === 'custom-modal-input');
        assert.deepEqual(await walk('Tab', 4), ['custom-modal-unit', 'custom-modal-ok', 'custom-modal-cancel', 'custom-modal-input']);
    });

    test(`${file}: B15 a dose that cannot be recorded exactly is refused`, async () => {
        const p = await open(file);
        await p.click('button[data-drug="Midazolam"]');
        await p.waitForSelector('#custom-modal-backdrop:not(.hidden)');
        for (const bad of ['1e309', '9'.repeat(400), '0.0004', '1.2345', '0', '-1', '']) {
            await p.fill('#custom-modal-input', bad);
            await p.click('#custom-modal-ok');
            assert.ok(await shown(p, '#custom-modal-error'), bad.slice(0, 10));
        }
        await p.fill('#custom-modal-input', '0.125');
        await p.click('#custom-modal-ok');
        await p.waitForSelector('#custom-modal-backdrop.hidden', { state: 'attached' });
        await give(p, 'Midazolam', '.5');
        assert.match(await log(p), /Total Drugs: Midazolam 0\.625 mg/);
    });

    test(`${file}: F-01 opening the form contacts no other site, and the logo shows`, async () => {
        const p = await open(file);
        await p.waitForLoadState('load');
        assert.deepEqual(p.external, []);
        assert.ok(await p.$eval('img[alt="EM Evidence logo"]', (img) => img.naturalWidth > 0));
    });

    test(`${file}: F-02 the page's policy blocks other sites, and no script is written into the HTML`, async () => {
        const p = await open(file);
        assert.equal(await p.$eval('meta[name="referrer"]', (el) => el.content), 'no-referrer');
        assert.equal(await p.locator('[onerror], [onsubmit], [onclick]').count(), 0);
        await p.evaluate(async () => {
            const img = new Image(); img.src = 'https://example.org/pixel.png'; document.body.append(img);
            await fetch('https://example.org/').catch(() => {});
        });
        await p.waitForTimeout(200);
        assert.deepEqual(p.external, []);
        assert.deepEqual(p.errors, []);
    });

    test(`${file}: F-03 the browser is asked not to remember or send off what is typed`, async () => {
        const p = await open(file);
        assert.equal(await p.getAttribute('#sedation-form', 'autocomplete'), 'off');
        for (const id of ['patient-name', 'general-notes', 'epr-log-output']) assert.equal(await p.$eval('#' + id, (el) => el.spellcheck), false);
        assert.match(await text(p, '#storage-note'), /press Clear Form before you leave a shared computer/);
    });

    test(`${file}: F-04 tampered saved data adds nothing to the page and does not stop the log`, async () => {
        const p = await open(file);
        await p.evaluate((key) => sessionStorage.setItem(key, JSON.stringify({
            fields: {}, secondsElapsed: 0,
            drugs: [{ time: '10:00', name: 'Propofol', dose: 40, unit: 'mg<i class="bad"></i>', by: '' }, { time: '10:01', name: 'Bad', dose: null, unit: 'mg' }, null],
            observations: [{ label: 'Pre', time: '10:00', hr: '80', score: '"]' }],
            eventTimes: { 'procedure-start': '<i class="bad"></i>', 'procedure-end': '10:30', other: 'x' }
        })), KEY);
        await p.reload();
        const out = await log(p);
        assert.equal(await p.locator('#epr-log-output .bad').count(), 0);
        assert.match(out, /Total Drugs: Propofol 40 mg/);
        assert.doesNotMatch(out, /Bad/);
        assert.match(out, /Proc Start: --:-- \| End: 10:30/);
        assert.match(out, /HR 80.*Score -/);
    });

    test(`${file}: F-04 a drug name that is also a built-in word still asks for a unit`, async () => {
        const p = await open(file);
        await p.click('button[data-drug="Other"]');
        await p.waitForSelector('#custom-modal-backdrop:not(.hidden)');
        await p.fill('#custom-modal-input', 'constructor');
        await p.click('#custom-modal-ok');
        await p.waitForFunction(() => /Dose of/.test(document.querySelector('#custom-modal-label').textContent));
        assert.ok(await shown(p, '#custom-modal-unit-row'));
    });

    test(`${file}: F-05 text pasted into the log arrives as plain text`, async () => {
        const p = await open(file);
        await p.evaluate(() => {
            const el = document.querySelector('#epr-log-output');
            el.focus();
            const data = new DataTransfer();
            data.setData('text/html', '<img class="bad" src="x"><b class="bad">Pasted</b>');
            data.setData('text/plain', 'Pasted words');
            const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
            window.handled = !el.dispatchEvent(event);
        });
        assert.ok(await p.evaluate(() => window.handled));
        assert.match(await log(p), /Pasted words/);
        assert.equal(await p.locator('#epr-log-output .bad').count(), 0);
    });

    test(`${file}: F-06 links to other sites do not say where they were followed from`, async () => {
        const p = await open(file);
        for (const rel of await p.$$eval('a[target="_blank"]', (links) => links.map((a) => a.rel))) assert.match(rel, /noreferrer/);
    });
}
