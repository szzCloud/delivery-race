import { build } from 'esbuild';
import fs from 'node:fs';
const texFiles = { name: 'tex', setup(b) { b.onResolve({ filter: /^tex-files$/ }, () => ({ path: 'tex', namespace: 'tex' })); b.onLoad({ filter: /.*/, namespace: 'tex' }, () => { const d = 'src/tex', o = {}; for (const f of fs.readdirSync(d)) { const m = f.match(/^(\w+)\.webp$/); if (m) o[m[1]] = 'data:image/webp;base64,' + fs.readFileSync(d + '/' + f).toString('base64'); } return { contents: 'export default ' + JSON.stringify(o) }; }); } };
const cues = JSON.parse(fs.readFileSync('src/reactions/cues.json', 'utf8'));
const audio = Object.fromEntries(Object.values(cues).flat().map(([id]) => [
  id, fs.readFileSync('src/reactions/' + id + '.mp3').toString('base64')
]));
const r = await build({ define: { __MEME_AUDIO__: JSON.stringify(audio) }, plugins: [texFiles], entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' });
const font = fs.readFileSync('node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2').toString('base64');
const html = fs.readFileSync('src/index.html', 'utf8').replace('__FONT__', () => font).replace('__SCRIPT__', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
fs.mkdirSync('dist', { recursive: true }); const SITE = 'https://szzcloud.github.io/delivery-race/', say = 'Scooter races through Mumbai. Drift, throw chappals and knock your friends off. Up to 6 players on your phone, nothing to install.';
const page = html.replace('</title>', () => `</title>\n<meta name="description" content="${say}">\n<meta property="og:type" content="website">\n<meta property="og:title" content="Parcel Panga">\n<meta property="og:description" content="${say}">\n<meta property="og:url" content="${SITE}">\n<meta property="og:image" content="${SITE}preview.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="theme-color" content="#e8262e">`);
fs.writeFileSync('dist/index.html', page); fs.writeFileSync('index.html', page); // index.html is what GitHub Pages serves
fs.writeFileSync('dist/solo.html', html.replace('<html lang="en">', '<html lang="en" class="solo">')); // for places that block direct links between phones
console.log((html.length / 1e6).toFixed(2) + ' MB');
