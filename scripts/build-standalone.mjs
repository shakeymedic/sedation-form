// Builds index-standalone.html, the single-file copy for SharePoint, from the website files.
// Run "npm run build" after changing index.html, style.css, tailwind.bundle.css or script.js.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const dataUri = (file, type) => `data:${type};base64,${readFileSync(path.join(root, file)).toString('base64')}`;

export function buildStandalone() {
    const fonts = read('fonts/inter.css').replace(/url\('([^']+)'\)/g, (_, f) => `url('${dataUri('fonts/' + f, 'font/woff2')}')`);
    const css = [fonts, read('tailwind.bundle.css'), read('style.css')].join('\n');
    return read('index.html')
        .replace(/ *<link rel="stylesheet"[^>]*>\n/g, '')
        .replace(/ *<!-- Install as an app \(PWA\) -->\n/, '')
        .replace(/ *<link rel="(?:manifest|apple-touch-icon|icon)"[^>]*>\n/g, '')
        .replace(/ *<meta name="(?:theme-color|mobile-web-app-capable|apple-mobile-web-app-[a-z]+)"[^>]*>\n/g, '')
        .replace(/(<title>.*<\/title>\n)/, (m) => `${m}    <style>\n${css}\n    </style>\n`)
        .replace(/src="(images\/[^"]+)"/g, (_, f) => `src="${dataUri(f, f.endsWith('.png') ? 'image/png' : 'image/jpeg')}"`)
        // The script is inside the file here, so the policy has to allow inline script.
        .replace("script-src 'self'", "script-src 'unsafe-inline'")
        .replace(/ *<script src="sw-register\.js"><\/script>\n/, '')
        .replace('<script src="script.js"></script>', () => `<script>\n${read('script.js')}\n</script>`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    writeFileSync(path.join(root, 'index-standalone.html'), buildStandalone());
}
