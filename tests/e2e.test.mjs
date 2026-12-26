// Checks for the faults found by using the form as a real user (docs/perplexity-e2e-findings.md).
// Each test name starts with the finding it covers. E12, the offline copy, is in offline.test.mjs.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { openPage, closeBrowser, set, text } from './helpers.mjs';

after(closeBrowser);

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };
const log = (p) => text(p, '#epr-log-output');
const shown = (p, selector) => p.locator(selector).isVisible();
const pageWidth = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

// Keeps what the Copy button would put on the clipboard, without needing permission to use it.
const stubClipboard = (p) => p.evaluate(() => {
    window.ClipboardItem = class { constructor(parts) { this.parts = parts; } };
    Object.defineProperty(navigator, 'clipboard', { value: { write: async ([item]) => { window.copied = await item.parts['text/html'].text(); } } });
});

async function open(file, size) {
    const p = await openPage(file, size);
    p.on('dialog', (d) => d.accept());
    return p;
}

for (const file of ['index.html', 'index-standalone.html']) {
    test(`${file}: E01 scrolling with the wheel never changes a typed number`, async () => {
        const p = await open(file, DESKTOP);
        for (const id of ['age', 'weight', 'dose-height']) {
            await p.fill('#' + id, '70');
            await p.hover('#' + id);
            await p.mouse.wheel(0, 200);
            await p.waitForTimeout(200);
            assert.equal(await p.inputValue('#' + id), '70', id);
        }
        assert.ok(await p.evaluate(() => scrollY > 0), 'the page still scrolls');
    });

    test(`${file}: E02 the header never covers the Copy button, also when the not saved warning shows`, async () => {
        const p = await open(file, DESKTOP);
        const clear = () => p.evaluate(() => {
            const b = document.querySelector('#copy-log-button').getBoundingClientRect();
            return document.elementFromPoint(b.x + b.width / 2, b.y + 2)?.id === 'copy-log-button';
        });
        const check = async (when) => {
            for (const top of [0, 1500, 99999]) { // the end of the page pushes the panel up
                await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top);
                await p.waitForTimeout(100);
                assert.ok(await clear(), `${when}, scrolled to ${top}`);
            }
        };
        await check('saving works');
        await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
        await set(p, '#allergies', 'Latex');
        assert.ok(await shown(p, '#save-warning'));
        await check('not saved warning showing');
    });

    test(`${file}: E03 an end time typed in the letter is kept, until Proc End is pressed`, async () => {
        const p = await open(file, PHONE);
        await p.clock.setFixedTime(new Date('2026-12-25T12:00:00'));
        await p.click('#create-discharge-letter-btn');
        await p.fill('#letter-sedation-end', '2026-12-25T11:20');
        await p.click('#close-letter-btn-bottom');
        await p.click('#create-discharge-letter-btn');
        assert.equal(await p.inputValue('#letter-sedation-end'), '2026-12-25T11:20');
        await p.reload();
        await p.click('#create-discharge-letter-btn');
        assert.equal(await p.inputValue('#letter-sedation-end'), '2026-12-25T11:20');
        assert.equal(await text(p, '#letter-time-end'), '11:20');
        await p.click('#close-letter-btn-bottom');
        await p.click('#procedure-end-button');
        await p.click('#create-discharge-letter-btn');
        assert.equal(await p.inputValue('#letter-sedation-end'), '2026-12-25T12:00');
    });

    test(`${file}: E04 Back closes the letter instead of leaving the form`, async () => {
        const p = await open(file, PHONE);
        const address = p.url();
        await p.fill('#procedure', 'Test');
        for (let i = 0; i < 2; i++) { // also the second time, after closing it with the button
            await p.click('#create-discharge-letter-btn');
            await p.click('#close-letter-btn-bottom');
            await p.click('#create-discharge-letter-btn');
            await p.goBack();
            assert.equal(p.url(), address);
            assert.ok(await shown(p, '#sedation-form'));
            assert.ok(!(await shown(p, '#discharge-letter-view')));
        }
        assert.equal(await p.inputValue('#procedure'), 'Test');
    });

    test(`${file}: E05 "Jump to" works from the letter`, async () => {
        const p = await open(file, PHONE);
        await p.click('#create-discharge-letter-btn');
        await p.click('a[href="#sec-assessment"]');
        assert.ok(await shown(p, '#sec-assessment'));
        assert.ok(!(await shown(p, '#discharge-letter-view')));
        await p.waitForFunction(() => { const top = document.querySelector('#sec-assessment').getBoundingClientRect().top; return top >= 0 && top < 200; });
    });

    test(`${file}: E06 pressing Copy twice does not leave the button saying "Copied!"`, async () => {
        const p = await open(file, DESKTOP);
        await stubClipboard(p);
        const name = await text(p, '#copy-log-button');
        await p.click('#copy-log-button');
        await p.waitForFunction(() => /Copied/.test(document.querySelector('#copy-log-button').textContent));
        await p.evaluate(() => document.querySelector('#copy-log-button').click());
        await p.waitForTimeout(2500);
        assert.equal(await text(p, '#copy-log-button'), name);
    });

    test(`${file}: E07 notes copied as rich text keep their lines`, async () => {
        const p = await open(file, DESKTOP);
        await stubClipboard(p);
        await p.fill('#complications-notes', 'Apnoea\nBag-mask <1 min');
        await p.fill('#general-notes', 'First\nSecond');
        await p.click('#copy-log-button');
        await p.waitForFunction(() => window.copied);
        const pasted = await p.evaluate(() => { // shown as another program would show it
            const box = document.createElement('div');
            box.innerHTML = window.copied;
            document.body.append(box);
            return box.innerText;
        });
        assert.match(pasted, /Apnoea\nBag-mask <1 min/);
        assert.match(pasted, /First\nSecond/);
    });

    test(`${file}: E08 pressing the ASA Grade heading does not add the emergency E`, async () => {
        const p = await open(file, PHONE);
        await p.click('text="ASA Grade"', { position: { x: 5, y: 8 } });
        assert.ok(!(await p.isChecked('#asa-emergency')));
        await p.click('text="Emergency (E)"');
        assert.ok(await p.isChecked('#asa-emergency'));
    });

    test(`${file}: E09 pressing the words RCEM Monitoring Confirmed ticks the box`, async () => {
        const p = await open(file, PHONE);
        await p.click('text="RCEM Monitoring Confirmed"');
        assert.ok(await p.isChecked('#plan-aagbi'));
    });

    test(`${file}: E10 spaces alone count as nothing entered`, async () => {
        const p = await open(file, DESKTOP);
        for (const id of ['patient-name', 'patient-dob', 'procedure', 'indication', 'complications-notes', 'general-notes']) await p.fill('#' + id, '  ');
        const out = await log(p);
        assert.match(out, /SUMMARY: Procedure not recorded for indication not recorded\./);
        assert.doesNotMatch(out, /COMPLICATIONS|Notes:|Patient:/);
        assert.equal(await text(p, '.print-note[data-for="indication"]'), 'Not recorded');
        await p.click('#create-discharge-letter-btn');
        assert.equal(await text(p, '#letter-procedure'), '[Procedure not recorded]');
        assert.match(await text(p, '#letter-patient-name'), /^_+$/);
        assert.match(await text(p, '#letter-dob'), /^_+$/);
    });

    test(`${file}: E11 long unbroken text wraps inside the letter`, async () => {
        const p = await open(file, PHONE);
        await p.fill('#patient-name', 'n'.repeat(150));
        await p.fill('#patient-dob', '1'.repeat(100));
        await p.fill('#procedure', 'p'.repeat(300));
        await p.click('#create-discharge-letter-btn');
        assert.equal(await pageWidth(p), 0);
        const lines = await p.$eval('#print-letter-btn', (b) => { // the lines "Print Letter" takes up
            const range = document.createRange();
            range.selectNodeContents(b);
            return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
        });
        assert.ok(lines <= 3, 'the words on the Print Letter button are split');
        await p.emulateMedia({ media: 'print' });
        assert.equal(await pageWidth(p), 0);
    });

    test(`${file}: E13 pages print on white`, async () => {
        const p = await open(file, DESKTOP);
        await p.emulateMedia({ media: 'print' });
        assert.equal(await p.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(255, 255, 255)');
    });

    test(`${file}: E14 small buttons are at least 24 px each way`, async () => {
        const p = await open(file, PHONE);
        for (const b of await p.locator('#asa-guide-button, .zoom-button').all()) {
            const { width, height } = await b.boundingBox();
            assert.ok(width >= 24 && height >= 24, `${width} x ${height}`);
        }
    });

    test(`${file}: E15 the jump bar is not announced as a table`, async () => {
        const p = await open(file, PHONE);
        assert.doesNotMatch(await p.$eval('a[href="#sec-patient"]', (a) => a.parentElement.getAttribute('aria-label')), /table/i);
    });
}
