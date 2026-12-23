// node build.mjs  ->  dist/index.html, the whole game in one file
import fs from 'node:fs';
const dir = new URL('.', import.meta.url);
let html = fs.readFileSync(new URL('index.html', dir), 'utf8');
html = html.replace(/<script src="(src\/[\w.]+)"><\/script>/g, (_, f) => '<script>\n' + fs.readFileSync(new URL(f, dir), 'utf8') + '</script>');
fs.mkdirSync(new URL('dist/', dir), { recursive: true });
fs.writeFileSync(new URL('dist/index.html', dir), html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
