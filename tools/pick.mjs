// pick.mjs: one small picture of each bag as you get it, for the find-your-bag grid, taken from the drawings in docs/app.js.
//   node tools/pick.mjs http://localhost:8952/     (needs Chrome, magick) -> docs/img/pick/<id>.webp
import {spawn, execFileSync} from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const url = process.argv[2], port = 9379, wait = ms => new Promise(r => setTimeout(r, ms));
const out = path.join(import.meta.dirname, '../docs/img/pick'), tmp = fs.mkdtempSync(os.tmpdir() + '/pick-'); fs.mkdirSync(out, {recursive: true});
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${tmp}/c`, '--no-first-run', '--window-size=1280,900', 'about:blank'], {stdio: 'ignore'});
let ws, id = 0; const pend = {};
const send = (method, params = {}) => new Promise(r => { pend[++id] = r; ws.send(JSON.stringify({id, method, params})); });
for (let i = 0; i < 40 && !ws; i++) { await wait(250); try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), w = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => w.onopen = r); ws = w; } catch {} }
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend[m.id](m.result); delete pend[m.id]; } };
const ev = async x => (await send('Runtime.evaluate', {expression: x, awaitPromise: true, returnByValue: true})).result.value;
await send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 900, deviceScaleFactor: 2, mobile: false});
await send('Page.navigate', {url: url + '?s=0'}); await wait(2500);
// the part of the 480 x 400 drawing each picture shows: middle x, middle y, width (height is 5/6 of it)
const got = await ev(`(()=>[...document.querySelectorAll('.tie[data-tie]')].map(el=>{el.knot.draw(0,0);return [el.dataset.tie,el.querySelector('canvas.film').toDataURL('image/png').split(',')[1]]}))()`);
const VIEW = {balloon: [240, 190, 290], flatfold: [240, 190, 290], tug: [240, 205, 260], piggyback: [268, 236, 330], drink: [240, 200, 480], roll: [240, 262, 320],
  baggie: [240, 170, 340], overhand: [240, 200, 430], double: [240, 208, 400], bow: [240, 208, 400], seal: [240, 238, 380], staple: [240, 234, 400]};
for (const [k, b] of got) {
  const f = `${tmp}/${k}.png`; fs.writeFileSync(f, Buffer.from(b, 'base64'));
  const w = +execFileSync('magick', ['identify', '-format', '%w', f]), s = w / 480, [x, y, W] = VIEW[k], H = W * 5 / 6;
  execFileSync('magick', [f, '-crop', `${Math.round(W * s)}x${Math.round(H * s)}+${Math.round((x - W / 2) * s)}+${Math.round((y - H / 2) * s)}`, '+repage', '-resize', '480x400!', '-quality', '82', `${out}/${k}.webp`]);
}
console.log(got.map(g => g[0]).join(' ')); ch.kill(); process.exit(0);
