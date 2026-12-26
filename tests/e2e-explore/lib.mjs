// Shared parts of the exploratory walk-through. Serves the website from this computer only, on a
// random port, and blocks every other address. Not part of "npm test".
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { root, launch } from '../helpers.mjs';

export const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } };
export const shots = path.join(root, 'tests/e2e-explore/screenshots');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

export async function serve() {
    const server = http.createServer(async (req, res) => {
        const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname.slice(1)) || 'index.html';
        const file = path.join(root, name);
        if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
        try {
            const body = await readFile(file);
            res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)] || 'text/plain' }).end(body);
        } catch { res.writeHead(404).end(); }
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    return { url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.close(); server.closeAllConnections(); } };
}

// A fresh visitor. Phone visitors tap; desktop visitors click. Records errors and failed requests.
export async function visitor(site, size, { file = '', sw = 'allow' } = {}) {
    const phone = size === 'phone';
    const ctx = await (await launch()).newContext({
        viewport: SIZES[size], isMobile: phone, hasTouch: phone, serviceWorkers: sw,
        locale: 'en-GB', timezoneId: 'Europe/London', permissions: ['clipboard-read', 'clipboard-write'],
    });
    const seen = { console: [], failed: [], external: [], dialogs: [] };
    await ctx.route((url) => url.hostname !== '127.0.0.1' && /^http/.test(url.protocol), (r) => { seen.external.push(r.request().url()); return r.abort(); });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) seen.console.push(m.text()); });
    page.on('pageerror', (e) => seen.console.push('Uncaught: ' + e.message));
    page.on('requestfailed', (r) => seen.failed.push(`${new URL(r.url()).pathname} ${r.failure()?.errorText}`));
    page.on('response', (r) => { if (r.status() >= 400) seen.failed.push(`${new URL(r.url()).pathname} ${r.status()}`); });
    page.answer = true; // what the visitor answers to a confirm box
    page.on('dialog', async (d) => { seen.dialogs.push(`${d.type()}: ${d.message().split('\n')[0]}`); await (page.answer ? d.accept() : d.dismiss()).catch(() => {}); });
    page.press = (sel) => (phone ? page.tap(sel) : page.click(sel));
    await page.goto(site.url + file);
    return { ctx, page, seen };
}

export const says = (page, sel) => page.$eval(sel, (el) => el.innerText.replace(/\s+/g, ' ').trim());
export const log = (page) => says(page, '#epr-log-output');
export async function dose(page, drug, amount) {
    await page.press(`button[data-drug="${drug}"]`);
    await page.waitForSelector('#custom-modal.opacity-100');
    await page.fill('#custom-modal-input', String(amount));
    await page.press('#custom-modal-ok');
    await page.waitForSelector('#custom-modal-backdrop', { state: 'hidden' });
}
// True if a press in the middle of the element reaches it, and is not taken by something on top.
export const reachable = (page, sel) => page.$eval(sel, (el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !!top && (el === top || el.contains(top));
});
