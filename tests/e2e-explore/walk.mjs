// Walks the form as a user would, at phone and desktop size, and prints what did not go as expected.
// Run: node tests/e2e-explore/walk.mjs [label] [journey]
// Writes results-<label>.json beside this file, and screenshots and PDFs in screenshots/.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { closeBrowser } from '../helpers.mjs';
import { serve, visitor, says, log, dose, reachable, shots, SIZES } from './lib.mjs';

const label = process.argv[2] || 'latest';
const only = process.argv[3]; // part of a journey's name, to run just that one
const site = await serve();
const results = [];
let where;

function check(name, ok, actual = '') {
    results.push({ ...where, name, ok: !!ok, actual: String(actual).slice(0, 400) });
    if (!ok) console.log(`FAIL [${where.size}] ${where.journey}: ${name}\n     ${String(actual).slice(0, 300)}`);
}
const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(shots, `${label}-${where.size}-${name}.png`), ...opts });

const J = {
    async 'First visit'(v) {
        const { page, seen } = v;
        await page.waitForLoadState('networkidle');
        await shot(page, 'first-visit');
        check('no sideways scrolling of the page', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await page.evaluate(() => document.documentElement.scrollWidth));
        check('no other site contacted', !seen.external.length, seen.external);
        check('empty form says nothing it was not told', /Procedure not recorded for indication not recorded/.test(await log(page)));
        for (const id of ['clear-form-button', 'header-print-btn', 'create-discharge-letter-btn', 'copy-log-button']) {
            await page.locator('#' + id).scrollIntoViewIfNeeded();
            check(`${id} can be pressed`, await reachable(page, '#' + id));
        }
        // Links inside a sentence are exempt from the size rule (WCAG 2.2, 2.5.8).
        const small = await page.$$eval('button, a:not(p a)', (els) => els.filter((e) => e.offsetParent).map((e) => [e.innerText || e.getAttribute('aria-label') || e.id, Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 24));
        check('buttons are at least 24 px tall', !small.length, JSON.stringify(small));
        const bar = await page.$eval('a[href="#sec-patient"]', (e) => e.parentElement.getAttribute('aria-label'));
        check('the jump bar is not announced as a table', !/table/i.test(bar), bar);
    },
    async 'Jump bar and Back'(v) {
        const { page } = v;
        for (const id of ['sec-patient', 'sec-assessment', 'sec-plan', 'sec-intra', 'sec-outcome']) {
            await page.press(`a[href="#${id}"]`);
            await page.waitForTimeout(900);
            check(`#${id} title is visible after a jump`, await reachable(page, `#${id} .section-title`), await page.$eval(`#${id}`, (e) => e.getBoundingClientRect().top));
        }
        await page.goBack();
        check('Back returns to the previous section', page.url().endsWith('#sec-intra'), page.url());
    },
    async 'Full record with normal input'(v) {
        const { page } = v;
        for (const [id, t] of Object.entries({ 'patient-name': 'Test Patient', 'patient-dob': '01/02/1980', age: '46', weight: '80', allergies: 'NKDA', 'pre-analgesia': 'IV Morphine 5mg @ 09:00', procedure: 'Shoulder reduction', indication: 'Anterior dislocation', sedationist: 'Dr A', 'sedationist-grade': 'ST6', 'procedure-doctor': 'Dr B', nurse: 'Nurse C', 'last-food': '08:00', 'last-fluid': '09:30', 'plan-agent': 'Propofol', 'pre-vital-hr': '88', 'pre-vital-bp': '128/76', 'pre-vital-spo2': '98', 'pre-vital-rr': '14' })) await page.fill('#' + id, t);
        await page.press('label:has(#senior-aware)');
        await page.press('#calculate-doses-button');
        check('dose guide opens', /Adult starting doses, 80 kg/.test(await says(page, '#dose-output')));
        await page.press('label:has([name="capacity"][value="Yes"])');
        await page.press('label:has([value="Written"])');
        for (const id of ['consent-leaflet', 'risk-nausea', 'risk-aspiration', 'soap-s', 'soap-o', 'to-identity', 'to-role', 'to-site', 'to-monitoring']) await page.press(`label:has(#${id})`);
        await page.press('#plan-aagbi');
        for (const s of ['[name="airway-mallampati"][value="II"]', '[name="airway-ulbt"][value="1"]', '[name="asa-grade"][value="III"]']) await page.press(`label:has(${s})`);
        check('ASA III shows the caution', await page.isVisible('#asa-high-alert'));
        await page.selectOption('#plan-target', 'Moderate (Conscious)');
        await page.press('#sedation-timer-button');
        check('no warning when the time out is complete', !v.seen.dialogs.length, v.seen.dialogs);
        await page.press('#procedure-start-button');
        await dose(page, 'Propofol', 40);
        await dose(page, 'Propofol', 20);
        await page.press('button[data-drug="Other"]');
        await page.waitForSelector('#custom-modal.opacity-100');
        await page.fill('#custom-modal-input', 'Morphine');
        await page.press('#custom-modal-ok');
        await page.waitForFunction(() => /Dose of Morphine/.test(document.querySelector('#custom-modal-label').textContent) && document.querySelector('#custom-modal').classList.contains('opacity-100'));
        await page.fill('#custom-modal-input', '2.5');
        await page.press('#custom-modal-ok');
        await page.waitForSelector('#custom-modal-backdrop', { state: 'hidden' });
        for (const [n, t] of [['Heart rate', '90'], ['Blood pressure', '118/70'], ['Oxygen', '99'], ['Respiratory', '12'], ['End-tidal', '4.9']]) await page.fill(`#monitoring-log-body input[aria-label^="${n}"]`, t);
        await page.selectOption('#monitoring-log-body select', '3');
        await page.press('#procedure-end-button');
        await page.press('#patient-awake-button');
        await page.press('label:has([value="Successful"])');
        for (const id of ['dc-vitals', 'dc-aao', 'dc-oral', 'dc-pain', 'dc-home', 'di-drive', 'di-adult']) await page.press(`label:has(#${id})`);
        await page.press('label:has([name="disposal"][value="Home"])');
        await page.fill('#signoff-name', 'Dr A'); await page.fill('#signoff-gmc', '0000000'); await page.fill('#signoff-time', '10:30');
        const out = await log(page);
        for (const part of ['Shoulder reduction for Anterior dislocation', 'Total Drugs: Propofol 60 mg, Morphine 2.5 mg', 'Weight: 80 kg', 'Capacity: Yes', 'Consent: Written', 'ASA Grade: III', 'HR 90, BP 118/70, SpO2 99%', 'Outcome: Successful', 'Disposal: Home', 'Signed Off By: Dr A']) check(`log has "${part}"`, out.includes(part), out);
        await page.reload();
        check('everything survives a reload mid-task', (await log(page)) === out);
        check('timer still running after a reload', (await says(page, '#sedation-timer-button')) === 'STOP TIMER');
        await shot(page, 'full-record', { fullPage: true });
        await page.emulateMedia({ media: 'print' });
        const paper = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        check('the page prints on white', paper === 'rgb(255, 255, 255)', paper);
        await page.pdf({ path: path.join(shots, `${label}-${where.size}-record.pdf`), format: 'A4', preferCSSPageSize: true, printBackground: true });
        await page.emulateMedia({ media: null });
        await page.press('#create-discharge-letter-btn');
        check('a complete record gives a letter that is not a draft', !(await page.isVisible('#letter-draft')), await says(page, '#letter-draft'));
        await shot(page, 'letter', { fullPage: true });
        await page.pdf({ path: path.join(shots, `${label}-${where.size}-letter.pdf`), format: 'A4', preferCSSPageSize: true, printBackground: true });
    },
    async 'Letter: jump bar'(v) {
        const { page } = v;
        await page.press('#create-discharge-letter-btn');
        await page.waitForTimeout(300);
        await page.press('a[href="#sec-intra"]');
        await page.waitForTimeout(900);
        await shot(page, 'letter-jump');
        check('"Jump to" goes to the section when pressed from the letter', await page.isVisible('#sec-intra'));
    },
    async 'Letter: Back button'(v) {
        const { page } = v;
        await page.fill('#procedure', 'Test');
        await page.press('#create-discharge-letter-btn');
        await page.goBack().catch(() => {});
        await page.waitForTimeout(300);
        await shot(page, 'letter-back').catch(() => {});
        check('Back returns from the letter to the form', page.url().startsWith(site.url) && await page.isVisible('#sedation-form'), page.url());
    },
    async 'Letter: end time typed in the preview'(v) {
        const { page } = v;
        await dose(page, 'Propofol', 40);
        await page.press('#create-discharge-letter-btn');
        const typed = await page.evaluate(() => new Date(Date.now() - 60000 * (60 + new Date().getTimezoneOffset())).toISOString().slice(0, 16));
        await page.fill('#letter-sedation-end', typed);
        await page.press('#close-letter-btn-bottom');
        for (const id of ['vitals', 'aao', 'oral', 'pain', 'home']) await page.press(`label:has(#dc-${id})`);
        await page.press('#create-discharge-letter-btn');
        const kept = await page.inputValue('#letter-sedation-end');
        await shot(page, 'letter-end-time', { fullPage: true });
        check('typed end time is kept after going back to tick the criteria', kept === typed, `typed ${typed}, now "${kept}"`);
        await page.reload();
        await page.press('#create-discharge-letter-btn');
        check('typed end time is kept after a reload', (await page.inputValue('#letter-sedation-end')) === typed, await page.inputValue('#letter-sedation-end'));
    },
    async 'Copy to the EPR'(v) {
        const { page } = v;
        await page.fill('#complications-notes', 'Line one\nLine two');
        await page.fill('#general-notes', 'Note one\nNote two');
        const name = await says(page, '#copy-log-button');
        await page.press('#copy-log-button');
        await page.waitForFunction(() => /Copied/.test(document.querySelector('#copy-log-button').innerText));
        await page.waitForTimeout(200);
        await page.press('#copy-log-button'); // again within the 2 seconds that "Copied!" shows
        await page.waitForTimeout(3200);
        check('Copy button returns to its label after two presses', (await says(page, '#copy-log-button')) === name, await says(page, '#copy-log-button'));
        await page.locator('#copy-log-button').scrollIntoViewIfNeeded();
        await shot(page, 'copy-twice');
        const clip = await page.evaluate(async () => {
            const [item] = await navigator.clipboard.read();
            const html = await (await item.getType('text/html')).text();
            const plain = await (await item.getType('text/plain')).text();
            const box = document.createElement('div'); box.innerHTML = html; document.body.append(box); // as an EPR or Word would show it
            const pasted = box.innerText; box.remove();
            return { pasted, plain };
        });
        check('plain text copy keeps line breaks in notes', /Line one\nLine two/.test(clip.plain), clip.plain.slice(-300));
        check('rich text copy keeps line breaks in notes', /Line one\nLine two/.test(clip.pasted) && /Note one\nNote two/.test(clip.pasted), JSON.stringify(clip.pasted.match(/Line one[\s\S]*Note two/)?.[0]));
    },
    async 'Tapping words beside tick boxes'(v) {
        const { page } = v;
        const box = await page.evaluate(() => {
            const card = document.querySelector('#asa-emergency').closest('.sub-card');
            const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
            let words; do words = walker.nextNode(); while (!/ASA Grade/.test(words.textContent));
            const range = document.createRange(); range.selectNodeContents(words);
            card.scrollIntoView({ block: 'center', behavior: 'instant' });
            const r = range.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        });
        await (where.size === 'phone' ? page.touchscreen.tap(box.x, box.y) : page.mouse.click(box.x, box.y));
        await page.press('label:has([name="asa-grade"][value="II"])');
        await shot(page, 'asa-heading');
        check('pressing the "ASA Grade" heading does not mark an emergency', !(await page.isChecked('#asa-emergency')), (await log(page)).match(/ASA Grade: \S+/)?.[0]);
        await page.setChecked('#asa-emergency', false);
        await page.press('text="Emergency (E)"');
        check('pressing "Emergency (E)" ticks it', await page.isChecked('#asa-emergency'));
        await page.press('text="RCEM Monitoring Confirmed"');
        await shot(page, 'monitoring-tick');
        check('pressing "RCEM Monitoring Confirmed" ticks it', await page.isChecked('#plan-aagbi'));
    },
    async 'Empty and odd input'(v) {
        const { page, seen } = v;
        await page.press('#calculate-doses-button');
        check('no weight: asked for it', seen.dialogs.some((d) => /Enter weight first/.test(d)), seen.dialogs);
        for (const [w, a, want] of [['70', '', /Enter the age first/], ['70', '8', /under 16s/], ['5', '40', /30 to 300/], ['-70', '40', /30 to 300/], ['9999', '40', /30 to 300/], ['70', '-4', /Enter the age first/]]) {
            await page.fill('#weight', w); await page.fill('#age', a);
            await page.press('#calculate-doses-button');
            const out = await says(page, '#dose-output');
            check(`weight "${w}", age "${a}" gives no doses`, want.test(out) && !/Propofol:/.test(out), out);
        }
        for (const bad of ['', 'abc', '-5', '0', '1e3', '0.0001', '5,5']) {
            await page.press('button[data-drug="Ketamine"]');
            await page.waitForSelector('#custom-modal.opacity-100');
            await page.fill('#custom-modal-input', bad);
            await page.press('#custom-modal-ok');
            check(`dose "${bad}" is refused`, await page.isVisible('#custom-modal-error'));
            await page.press('#custom-modal-cancel');
            await page.waitForSelector('#custom-modal-backdrop', { state: 'hidden' });
        }
        check('refused doses are not recorded', (await page.locator('#drug-table-body tr').count()) === 0);
        const odd = '<img src=x onerror=alert(1)> "Ünï" 患者 😀 & \'quote\'';
        await page.fill('#patient-name', odd); await page.fill('#procedure', odd);
        check('odd characters are kept as typed', (await log(page)).includes(odd), await log(page));
        check('typed HTML is not run', !(await page.locator('#epr-log-output img').count()));
        await page.fill('#procedure', '   '); await page.fill('#indication', '   ');
        await page.fill('#complications-notes', '  \n ');
        const blank = await log(page);
        check('spaces alone count as not recorded in the summary', /SUMMARY: Procedure not recorded for indication not recorded/.test(blank), blank.slice(0, 120));
        check('spaces alone do not report a complication', !/COMPLICATIONS/.test(blank));
        await page.fill('#complications-notes', '');
        await page.fill('#allergies', 'x'.repeat(5000));
        check('very long text does not widen the page', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await page.evaluate(() => document.documentElement.scrollWidth));
        await page.press('#create-discharge-letter-btn');
        await page.press('#close-letter-btn-bottom');
        await page.fill('#procedure', 'y'.repeat(300));
        await page.press('#create-discharge-letter-btn');
        await shot(page, 'letter-long', { fullPage: true });
        check('a long unbroken word does not widen the letter', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await page.evaluate(() => document.documentElement.scrollWidth));
    },
    async 'Scroll wheel over a number'(v) {
        if (where.size === 'phone') return;
        const { page } = v;
        await page.fill('#weight', '70');
        await page.hover('#weight');
        await page.mouse.wheel(0, 200);
        await page.waitForTimeout(400);
        check('scrolling does not change the weight', (await page.inputValue('#weight')) === '70', await page.inputValue('#weight'));
    },
    async 'Side panel while scrolling'(v) {
        const { page } = v;
        if (where.size === 'phone') return;
        await page.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' }));
        await page.waitForTimeout(200);
        await shot(page, 'side-panel');
        const [head, side] = await page.evaluate(() => [document.querySelector('header').getBoundingClientRect().bottom, document.querySelector('#epr-log-container').getBoundingClientRect().top]);
        check('the log panel is not hidden behind the header', side >= head - 1, `header ends at ${head}, panel starts at ${side}`);
        check('Copy can be pressed while scrolled down', await reachable(page, '#copy-log-button'));
        await page.evaluate(() => scrollTo({ top: 99999, behavior: 'instant' }));
        await page.waitForTimeout(200);
        await shot(page, 'side-panel-bottom');
        check('Copy can be pressed at the bottom of the page', await reachable(page, '#copy-log-button'));
    },
    async 'Timer, observations and reminders'(v) {
        const { page, seen } = v;
        page.answer = false;
        await page.press('#sedation-timer-button');
        check('an incomplete time out warns before starting', seen.dialogs.some((d) => /SAFETY WARNING/.test(d)), seen.dialogs);
        check('Cancel leaves the timer stopped', (await says(page, '#sedation-timer-button')) === 'START TIMER');
        page.answer = true;
        await page.clock.install({ time: new Date('2026-12-26T10:00:00Z') });
        await page.reload();
        await page.press('#sedation-timer-button');
        await page.clock.runFor(5 * 60 * 1000 + 1000);
        check('the 5 minute reminder shows', await page.isVisible('#obs-toast'));
        await page.press('#add-obs-button');
        check('adding observations clears the reminder', !(await page.isVisible('#obs-toast')));
        check('the row is T+5m', /T\+5m/.test(await says(page, '#monitoring-log-body')));
        await page.clock.runFor(15 * 60 * 1000);
        await page.press('#sedation-timer-button'); // stopped at 20 min
        await page.clock.runFor(40 * 60 * 1000);
        await page.press('#add-obs-button');
        const label = await page.locator('#monitoring-log-body tr').last().locator('span').first().textContent();
        const time = await page.locator('#monitoring-log-body tr').last().locator('input[type=time]').inputValue();
        await page.locator('#monitoring-log-body tr').last().scrollIntoViewIfNeeded();
        await shot(page, 'obs-after-stop');
        check('observations an hour after the start are labelled about T+60m, also with the timer stopped', /T\+6\dm|T\+60m/.test(label), `${time} labelled ${label}`);
        const before = await page.locator('#monitoring-log-body tr').count();
        page.answer = false;
        await page.locator('#monitoring-log-body .row-remove').last().click();
        check('Cancel keeps a row', (await page.locator('#monitoring-log-body tr').count()) === before);
        page.answer = true;
        await page.locator('#monitoring-log-body .row-remove').last().click();
        check('OK removes it', (await page.locator('#monitoring-log-body tr').count()) === before - 1);
    },
    async 'Offline'(v) {
        const { page, ctx, seen } = v;
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.waitForFunction(() => navigator.serviceWorker.controller);
        await page.fill('#procedure', 'Offline test');
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Network.clearBrowserCache'); // only what the form itself keeps may be used
        await ctx.setOffline(true);
        seen.failed.length = 0; seen.console.length = 0;
        await page.reload();
        await page.waitForTimeout(500);
        check('the record is still there after an offline reload', (await page.inputValue('#procedure')) === 'Offline test');
        await dose(page, 'Fentanyl', 50);
        check('doses can be added offline', /Fentanyl 50 mcg/.test(await log(page)));
        await shot(page, 'offline');
        check('nothing fails to load offline after one visit', !seen.failed.length, [...new Set(seen.failed)].join('; '));
        const broken = await page.$$eval('img', (els) => els.filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')));
        check('pictures show offline', !broken.length, broken);
        await page.press('#create-discharge-letter-btn');
        check('the letter opens offline', await page.isVisible('#discharge-letter-view'));
        await ctx.setOffline(false);
        await page.reload();
        check('works again when back online', /Fentanyl 50 mcg/.test(await log(page)));
        seen.failed.length = 0; seen.console.length = 0;
    },
    async 'Print buttons'(v) {
        const { page } = v;
        await page.evaluate(() => { window.printed = []; window.print = () => printed.push(document.body.classList.contains('printing-letter') ? 'letter' : 'record'); });
        await page.press('#header-print-btn');
        await page.press('#print-button');
        await page.press('#create-discharge-letter-btn');
        await page.press('#print-letter-btn');
        await page.press('#print-letter-btn-bottom');
        await page.press('#header-print-btn');
        const got = await page.evaluate(() => printed.join());
        check('each button prints what is on screen', got === 'record,record,letter,letter,letter', got);
        await page.press('#close-letter-btn');
        check('Back to Form shows the form', await page.isVisible('#sedation-form'));
    },
    async 'Dose box'(v) {
        const { page } = v;
        await page.press('button[data-drug="Midazolam"]');
        await page.waitForSelector('#custom-modal.opacity-100');
        await page.waitForTimeout(250);
        await shot(page, 'dose-box');
        const r = await page.$eval('#custom-modal', (e) => { const b = e.getBoundingClientRect(); return [b.left, b.right, b.top, b.bottom]; });
        check('fits on the screen', r[0] >= 0 && r[1] <= SIZES[where.size].width && r[2] >= 0 && r[3] <= SIZES[where.size].height, r);
        await page.keyboard.press('Escape');
        await page.waitForSelector('#custom-modal-backdrop', { state: 'hidden' });
        check('Escape records nothing', (await page.locator('#drug-table-body tr').count()) === 0);
    },
    async 'Clear Form'(v) {
        const { page } = v;
        await page.fill('#patient-name', 'Someone'); await page.press('#sedation-timer-button'); await dose(page, 'Ketamine', 30);
        page.answer = false;
        await page.press('#clear-form-button');
        check('Cancel keeps the record', (await page.inputValue('#patient-name')) === 'Someone');
        page.answer = true;
        await Promise.all([page.waitForNavigation(), page.press('#clear-form-button')]);
        await page.waitForLoadState();
        check('OK empties it', (await page.inputValue('#patient-name')) === '' && (await page.locator('#drug-table-body tr').count()) === 0 && (await says(page, '#timer-display')) === '00:00:00');
        check('nothing is left in storage', (await page.evaluate(() => sessionStorage.length + localStorage.length)) === 0, await page.evaluate(() => JSON.stringify(sessionStorage)));
    },
    async 'Guides and pictures'(v) {
        const { page } = v;
        for (const [b, c] of [['asa-guide-button', 'asa-guide-content'], ['complications-guide-button', 'complications-guide-content']]) {
            await page.press('#' + b); check(`${c} opens`, await page.isVisible('#' + c));
            await page.press('#' + b); check(`${c} closes`, !(await page.isVisible('#' + c)));
        }
        for (const i of [0, 1]) {
            const z = page.locator('.zoom-button').nth(i);
            const w = (await z.boundingBox()).width; await z.click();
            check(`picture ${i + 1} enlarges`, (await z.boundingBox()).width > w * 2);
            await z.click();
        }
    },
    async 'SharePoint copy'(v) {
        const { page, seen } = v;
        await page.goto(site.url + 'index-standalone.html');
        await page.fill('#weight', '70'); await page.fill('#age', '40'); await page.press('#calculate-doses-button');
        check('dose guide works', /Adult starting doses/.test(await says(page, '#dose-output')));
        await page.reload();
        check('record survives a reload', (await page.inputValue('#weight')) === '70');
        check('no other site contacted', !seen.external.length, seen.external);
    },
};

for (const size of Object.keys(SIZES)) {
    for (const [journey, run] of Object.entries(J)) {
        if (only && !journey.includes(only)) continue;
        where = { size, journey };
        const v = await visitor(site, size);
        v.page.setDefaultTimeout(8000);
        try { await run(v); } catch (e) { check('journey completes', false, e.message.split('\n').slice(0, 6).join(' | ')); await shot(v.page, 'crash-' + journey.replace(/\W+/g, '-')).catch(() => {}); }
        const n = [...new Set([...v.seen.console, ...v.seen.failed])];
        check('no console errors or failed requests', !n.length, n.join('; '));
        await v.ctx.close();
    }
}
site.close(); await closeBrowser();
writeFileSync(new URL(`./results-${label}.json`, import.meta.url), JSON.stringify(results, null, 1) + '\n');
console.log(`${results.filter((r) => r.ok).length} passed, ${results.filter((r) => !r.ok).length} failed`);
