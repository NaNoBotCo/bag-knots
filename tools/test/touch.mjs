// touch.mjs: works both scenes with real touches at phone size, then steps every tie in both languages.
//   node tools/test/touch.mjs <site url> <folder for pictures>     (needs Chrome)
import {spawn} from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os';
const url = process.argv[2], D = process.argv[3], port = 9377, wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(D, {recursive: true});
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${fs.mkdtempSync(os.tmpdir() + '/knots-')}`, '--no-first-run', 'about:blank'], {stdio: 'ignore'});
let ws, id = 0, bad = 0; const pend = {}, logs = [];
const send = (method, params = {}) => new Promise((r, j) => { pend[++id] = m => m.error ? j(new Error(method + ' ' + m.error.message)) : r(m.result); ws.send(JSON.stringify({id, method, params})); });
for (let i = 0; i < 40 && !ws; i++) { await wait(250); try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), w = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => w.onopen = r); ws = w; } catch {} }
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend[m.id](m); delete pend[m.id]; } else if (m.method === 'Runtime.exceptionThrown') logs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const ev = async x => (await send('Runtime.evaluate', {expression: x, awaitPromise: true, returnByValue: true})).result.value;
const shot = async n => fs.writeFileSync(`${D}/${n}.png`, Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
const touch = (type, p) => send('Input.dispatchTouchEvent', {type, touchPoints: p ? [{x: p[0], y: p[1]}] : []});
const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what, more); };
async function path(v, n = 10, ms = 20) { await touch('touchStart', v[0]); for (let j = 1; j < v.length; j++) for (let i = 1; i <= n; i++) { await touch('touchMove', [0, 1].map(k => v[j - 1][k] + (v[j][k] - v[j - 1][k]) * i / n)); await wait(ms); } await touch('touchEnd'); }
const phone = () => send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true});
async function open(u) { await send('Page.navigate', {url: url + u}); await wait(1500); for (let t = 0; t < 100 && !(await ev("!!document.querySelector('.hero-pic.live')")); t++) await wait(100); await ev("document.documentElement.style.scrollBehavior='auto'"); await wait(700); }
await send('Page.enable'); await send('Runtime.enable'); await phone(); await send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});

await open(''); await shot('opening');
const top = await ev("document.querySelector('.hero-pic').getBoundingClientRect().top"), h = 390 / 1600;
await path([[452 * h, top + 640 * h], [440 * h, top + 560 * h]]); await wait(700); await shot('cut'); ok('scissors move, page stays', await ev('scrollY') === 0);
await path([[300, top + 190], [300, top + 60]]); await wait(500); ok('a swipe beside them scrolls', await ev('scrollY') > 60);

await ev("document.querySelector('canvas.hands').scrollIntoView({block:'center'})"); await wait(900);
const b = await ev("(()=>{const r=document.querySelector('canvas.hands').getBoundingClientRect();return [r.left,r.top,r.width]})()"), s = b[2] / 480, P = v => v.map(p => [b[0] + p[0] * s, b[1] + p[1] * s]);
const N = v => P(v.map(p => [240 + (p[0] - 240) * 1.22, 166 + (p[1] - 80) * 1.22]));   // the same, when the view is close on the neck
const step = () => ev("parseInt(document.querySelector('.by-hand .cnt').textContent)"), y0 = await ev('scrollY');
const ring = []; for (let i = 0; i <= 12; i++) { const t = Math.PI * 1.6 * i / 12; ring.push([240 + 120 * Math.sin(t), 180 + 120 * Math.cos(t)]); }
ok('starts tied', await step() === 1); await shot('tied');
for (const [what, v, to, ms, n, slow] of [['pull the strand out', N([[252, 101], [347, 77]]), 2, 500], ['over the mouth', N([[350, 77], [300, -13], [207, -7]]), 3, 900], ['lift the rest off', N([[259, 103], [263, 40], [273, -20]]), 4, 1800],
  ['pull it open', P([[255, 44], [340, 44]]), 5, 1400], ['pull it shut', P([[310, 44], [232, 44]]), 7, 1200], ['band to the neck', P([[404, 366], [340, 200], [248, 110]]), 8, 1600],
  ['swing', P(ring), 9, 4100, 3, 16], ['last loop', N([[300, 80], [293, 27], [280, -7]]), 10, 1800], ['a tap does nothing', N([[252, 101], [255, 101]]), 10, 500]]) {
  await path(v, n, slow); if (what === 'swing') { await wait(500); await shot('swinging'); } await wait(ms); const at = await step(); ok(what, at === to, `step ${at}`); await shot(what.replace(/ /g, '-'));
}
ok('page did not move', await ev('scrollY') === y0);
await ev("document.querySelector('#tie-balloon .play').click()"); await wait(1200); ok('Play shows the film', !(await ev("document.querySelector('#tie-balloon').classList.contains('by-hand')")));
await ev("document.querySelector('#tie-balloon .mine').click()"); await wait(1800); ok('Your turn goes back to the start', await step() === 1);
for (const k of [4, 9, 2, 8, 0, 7]) { await ev(`document.querySelectorAll('#tie-balloon li[data-i]')[${k}].click()`); await wait(250); } await wait(4000); ok('six quick jumps', await step() === 8);
for (const r of [1, 4, 6]) {
  await send('Emulation.setCPUThrottlingRate', {rate: r}); const f = [];
  for (const q of ['.hero-pic', 'canvas.hands']) f.push(await ev(`(async()=>{document.querySelector('${q}').scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,800));let n=0,t=performance.now();await new Promise(r=>{(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r()})()});return Math.round(n/2)})()`));
  ok(`speed, processor slowed ${r}x`, f[0] > 28 && f[1] > 28, `opening ${f[0]}, bag ${f[1]} frames a second`);
}
await send('Emulation.setCPUThrottlingRate', {rate: 1});
for (const [n, u, w] of [['en', '', 1280], ['th', 'th/', 1280], ['th-phone', 'th/', 390]]) {
  if (w > 500) await send('Emulation.setDeviceMetricsOverride', {width: w, height: 900, deviceScaleFactor: 1, mobile: false}); else await phone();
  await open(u); await shot(n + '-opening');
  const c = await ev("(async()=>{let n=0;for(const x of document.querySelectorAll('.tie li[data-i]')){x.click();n++;await new Promise(r=>setTimeout(r,25))}return n})()");
  ok(`${n}: every step drawn`, c > 90, c); ok(`${n}: no sideways scroll`, await ev('document.documentElement.scrollWidth-innerWidth') <= 0);
  await ev("document.querySelector('#tie-balloon').scrollIntoView()"); await wait(2500); await shot(n + '-bag');
}
// find your bag: every picture loads and leads to its tie
for (const [n, u] of [['en', ''], ['th', 'th/']]) {
  await phone(); await open(u); await shot(n + '-find-top');
  const r = await ev("document.querySelector('a.go').getBoundingClientRect().bottom"); ok(`${n}: the button is on the first screen`, r < 844, Math.round(r));
  await ev("document.querySelector('a.go').click()"); await wait(500); await shot(n + '-find');
  ok(`${n}: 12 pictures, 12 ties`, await ev("(async()=>{const a=[...document.querySelectorAll('.pick a')];await Promise.all(a.map(x=>x.querySelector('img').decode()));return a.length===12&&a.every(x=>document.querySelector(x.getAttribute('href')+'.tie'))})()"));
  for (const t of ['tug', 'staple']) { await ev(`document.querySelector('.pick a[href="#tie-${t}"]').click()`); await wait(500); const y = await ev(`document.querySelector('#tie-${t}').getBoundingClientRect().top`); ok(`${n}: ${t} opens at its tie`, y > -5 && y < 130, Math.round(y)); }
  await shot(n + '-landed');
}
// by keyboard alone
const key = async (k, code, text) => { await send('Input.dispatchKeyEvent', {type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code, text}); await send('Input.dispatchKeyEvent', {type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code}); await wait(120); };
await open('');
await ev("document.querySelector('#tie-tug .next').focus()"); await key('Enter', 13, '\r'); ok('Enter on Next step', await ev("document.querySelector('#tie-tug .cnt').textContent.startsWith('2')"));
let hops = 0; while (hops < 12 && !(await ev("document.activeElement.closest('#tie-tug li[data-i]')&&1"))) { await key('Tab', 9); hops++; }
ok('Tab reaches the steps', hops < 12, hops + ' tabs'); for (let i = 0; i < 2; i++) await key('Tab', 9); await key('Enter', 13, '\r'); await wait(1500);
ok('Enter on a step goes to it', await ev("document.querySelector('#tie-tug .cnt').textContent.startsWith('3')&&document.activeElement.getAttribute('aria-current')==='step'")); await shot('keyboard');
ok('every button has a name', await ev("[...document.querySelectorAll('button,a')].every(b=>/[\\p{L}]/u.test(b.getAttribute('aria-label')||b.textContent))"));
await send('Emulation.setEmulatedMedia', {features: [{name: 'prefers-reduced-motion', value: 'reduce'}]}); await send('Page.navigate', {url}); await wait(2000);
ok('less motion: still picture and film', await ev("!document.querySelector('.hero-pic.live')&&!document.querySelector('.by-hand')"));
ok('no errors', !logs.length, logs.join('\n')); console.log(bad ? bad + ' failed' : 'all passed'); ch.kill(); process.exit(bad ? 1 : 0);
