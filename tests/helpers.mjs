// Shared helpers for the browser tests. Loads the page from disk with all network access
// blocked, so a test also proves the tool works offline.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let browser;
export const launch = async () => (browser ??= await playwright.chromium.launch());
export async function openPage(file = 'index.html', { width = 1280, height = 900 } = {}) {
    const ctx = await (await launch()).newContext({ viewport: { width, height }, serviceWorkers: 'block' });
    const external = [];
    await ctx.route(/^https?:/, (r) => { external.push(r.request().url()); return r.abort(); });
    const page = await ctx.newPage();
    page.errors = [];
    page.external = external; // addresses the page tried to reach
    page.on('pageerror', (e) => page.errors.push(e.message));
    await page.goto('file://' + path.join(root, file));
    await page.waitForLoadState('domcontentloaded');
    return page;
}

export async function closeBrowser() { await browser?.close(); browser = undefined; }

// Set a form control's value (or tick a box/radio, including visually hidden ones) and fire the
// events the page listens for.
export async function set(page, selector, value) {
    await page.evaluate(([sel, val]) => {
        const el = document.querySelector(sel);
        if (!el) throw new Error('No element ' + sel);
        if (el.type === 'checkbox' || el.type === 'radio') el.checked = val === undefined ? true : !!val;
        else el.value = String(val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }, [selector, value]);
}

export const text = (page, selector) => page.$eval(selector, (el) => el.textContent.replace(/\s+/g, " ").trim());
