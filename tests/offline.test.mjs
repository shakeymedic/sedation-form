// Checks the installed app: B06 (offline copy is complete or not installed) and B13 (other tools'
// caches are left alone). Runs the website from a temporary server on this computer only.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { launch, closeBrowser, root, set, text } from './helpers.mjs';

after(closeBrowser);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

// "broken(name, count)" returns true to answer that request with a 503.
async function site(t, broken = () => false) {
    const counts = {};
    const server = http.createServer(async (req, res) => {
        const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
        counts[name] = (counts[name] || 0) + 1;
        if (broken(name, counts[name])) return res.writeHead(503).end();
        try {
            const body = await readFile(path.join(root, name));
            res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)] || 'text/plain' }).end(body);
        } catch { res.writeHead(404).end(); }
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    const ctx = await (await launch()).newContext();
    const stop = () => { server.close(); server.closeAllConnections(); };
    t.after(async () => { stop(); await ctx.close(); });
    return { ctx, page: await ctx.newPage(), url: `http://127.0.0.1:${server.address().port}/`, stop };
}
// Asks for the worker (the page does the same), waits for its install to end either way, and says
// whether it is in use.
const installed = (page) => page.evaluate(async () => {
    const reg = await navigator.serviceWorker.register('sw.js');
    const worker = reg.installing || reg.waiting || reg.active;
    if (!worker) return false;
    while (!['activated', 'redundant'].includes(worker.state)) await new Promise((r) => setTimeout(r, 20));
    return worker.state === 'activated';
});

test('B06, B13: a full install works offline and leaves other caches alone', async (t) => {
    const s = await site(t);
    // A cache left by an older version of this form, and one belonging to another tool.
    await s.ctx.addInitScript(() => { if (!localStorage.seeded) { localStorage.seeded = '1'; caches.open('sedation-form-v0'); caches.open('unrelated-demo-v1'); } });
    await s.page.goto(s.url);
    assert.ok(await installed(s.page));
    const names = await s.page.evaluate(() => caches.keys());
    assert.ok(names.includes('unrelated-demo-v1'), 'another tool\'s cache was deleted');
    assert.equal(names.filter((n) => n.startsWith('sedation-form-')).length, 1);
    s.stop();
    await s.page.reload();
    await set(s.page, '#weight', 70);
    await set(s.page, '#age', 30);
    await s.page.click('#calculate-doses-button');
    assert.match(await text(s.page, '#dose-output'), /Adult starting doses/);
});

test('B06: an install that misses the script is not used, and a later visit repairs it', async (t) => {
    let interrupted = true;
    const s = await site(t, (name, count) => interrupted && name === 'script.js' && count > 1); // the page's own copy loads
    await s.page.goto(s.url);
    assert.equal(await installed(s.page), false);
    interrupted = false;
    await s.page.reload();
    assert.ok(await installed(s.page));
    assert.ok(await s.page.evaluate(async () => !!(await caches.match('script.js'))));
});

test('B06: a missing picture does not stop the form working offline', async (t) => {
    const s = await site(t, (name) => name.startsWith('images/'));
    await s.page.goto(s.url);
    assert.ok(await installed(s.page));
});

test('E12: after one visit every file the page asks for is there offline', async (t) => {
    const s = await site(t);
    await s.page.goto(s.url);
    assert.ok(await installed(s.page));
    const cdp = await s.ctx.newCDPSession(s.page);
    await cdp.send('Network.clearBrowserCache'); // so that only the form's own copy is used
    const failed = [];
    s.page.on('requestfailed', (r) => failed.push(new URL(r.url()).pathname));
    s.stop();
    await s.page.reload();
    await s.page.evaluate(() => document.fonts.ready);
    assert.deepEqual(failed, []);
});
