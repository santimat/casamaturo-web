// Renders the 3D bike in bike.html into the frames used by BikeScrollSequence.
//
//   node tools/bike-render/render.mjs                 → src/assets/scroll/frame-01..NN.webp
//   node tools/bike-render/render.mjs --preview <dir> → a few test angles into <dir>
//
// Options: --frames 60  --from 0  --to -90  (degrees; 0 = side view, -90 = front view)
//          --size 1200 (px, square)  --format webp|png  (webp is near-lossless q95: the site re-encodes)
// Needs Microsoft Edge (or Chrome via BROWSER=path) and network access for the Three.js CDN.
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const require = createRequire(join(root, 'package.json'));
const sharp = require(require.resolve('sharp', { paths: [dirname(require.resolve('astro/package.json'))] }));

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const preview = opt('preview', null);
const frames = Number(opt('frames', 60));
const from = Number(opt('from', 0));
const to = Number(opt('to', -90));
const size = Number(opt('size', 1200));
const format = opt('format', 'webp');
const query = opt('query', '');

const browser = process.env.BROWSER ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = mkdtempSync(join(tmpdir(), 'bike-render-'));
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(browser, [
  '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws;
for (let i = 0; i < 60 && !ws; i++) {
  try {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = targets.find((t) => t.type === 'page');
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
  } catch {}
  if (!ws) await sleep(250);
}
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.result?.exceptionDetails) throw new Error(JSON.stringify(res.result.exceptionDetails));
  return res.result?.result?.value;
};

try {
  await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 1024, deviceScaleFactor: 1, mobile: false });
  const url = pathToFileURL(join(here, 'bike.html')).href + (query ? `?${query}` : '');
  await send('Page.navigate', { url });
  for (let i = 0; i < 240; i++) {
    const state = await evaluate('JSON.stringify({ ready: !!window.__ready, error: window.__error || null })').catch(() => null);
    if (state) {
      const s = JSON.parse(state);
      if (s.error) throw new Error(s.error);
      if (s.ready) break;
    }
    await sleep(500);
    if (i === 239) throw new Error('Timed out waiting for the scene');
  }

  const angles = preview
    ? [0, -22.5, -45, -67.5, -90]
    : Array.from({ length: frames }, (_, i) => from + ((to - from) * i) / (frames - 1));

  const outDir = preview ? resolve(preview) : join(root, 'src/assets/scroll');
  mkdirSync(outDir, { recursive: true });
  if (!preview) {
    for (const f of readdirSync(outDir)) if (/^frame-\d+\.(png|jpe?g|webp|avif)$/i.test(f)) rmSync(join(outDir, f));
  }

  for (const [i, deg] of angles.entries()) {
    const dataUrl = await evaluate(`window.renderAt(${deg})`);
    const png = Buffer.from(dataUrl.split(',')[1], 'base64');
    const ext = preview ? 'png' : format;
    const name = preview ? `angle-${String(i).padStart(2, '0')}.png` : `frame-${String(i + 1).padStart(2, '0')}.${ext}`;
    let img = sharp(png).resize(size, size, { kernel: 'lanczos3' });
    // previews are flattened on the page's cream so colour can be judged in context
    if (preview) img = img.flatten({ background: '#FCF0DA' });
    const out = await (ext === 'webp' ? img.webp({ quality: 95, alphaQuality: 100, effort: 5 }) : img.png({ compressionLevel: 9 })).toBuffer();
    writeFileSync(join(outDir, name), out);
    console.log(`${name}  ${deg.toFixed(2)}°`);
  }
} finally {
  ws.close();
  proc.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
