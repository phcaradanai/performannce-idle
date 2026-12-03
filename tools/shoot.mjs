// Capture real game frames at exact dock sizes with headless Chrome over the DevTools protocol (no dependencies).
// Used for the Art Bible's matched before/after captures and event clips.
//
//   node tools/shoot.mjs <plan.json>
//
// A plan is { base, shots: [{ out, w, h, url, setup?, wait?, steps?, clip? }] }:
//   url    page path + query, appended to base (e.g. "/index.html?lab=1&embed=1&edge=bottom&day=0.45&hold=1")
//   setup  JS run in the page after it loads (e.g. "LAB.run('guests','bard')")
//   wait   ms to wait after load before setup (default 2500)
//   steps  seconds of LAB.advance in 0.1 s ticks after setup (held frames stay matched)
//   crops  [{ out, x, y, w, h, scale }] several screenshots (or zoomed crops) of the same moment
//   clip   { secs, fps } records the canvas with MediaRecorder (WebM) instead of a still
// Lab pages are sealed (lab-guard.js), so captures never touch a save.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const plan = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const PORT = 9300 + Math.floor(Math.random() * 400);
const prof = resolve(tmpdir(), 'cd-shoot-' + PORT);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--no-first-run',
  '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 60; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = l.find((t) => t.type === 'page'); if (p) return p; } catch {}
    await sleep(250);
  }
  throw new Error('chrome did not start');
}
const t = await target();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const wait = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
const send = (method, params = {}) => new Promise((r, j) => { const id = ++seq; wait.set(id, (m) => (m.error ? j(new Error(method + ': ' + m.error.message)) : r(m.result))); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
await send('Page.enable'); await send('Runtime.enable');

for (const s of plan.shots) {
  await send('Emulation.setDeviceMetricsOverride', { width: s.w, height: s.h, deviceScaleFactor: s.dpr || 1, mobile: false });
  await send('Page.navigate', { url: plan.base + s.url });
  await sleep(s.wait ?? 2500);
  if (s.setup) await ev(`(async()=>{${s.setup}})()`);
  if (s.steps) await ev(`(async()=>{for(let i=0;i<${Math.round(s.steps * 10)};i++){LAB.advance(0.1);} })()`);
  if (s.after) await sleep(s.after);
  const out = resolve(s.out); mkdirSync(dirname(out), { recursive: true });
  if (s.clip) {
    const secs = s.clip.secs || 6, fps = s.clip.fps || 30;
    const b64 = await ev(`(async()=>{
      ${s.clip.release ? 'LAB.hold(false);' : ''}
      const c=document.getElementById('cv'); const st=c.captureStream(${fps});
      const rec=new MediaRecorder(st,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:${s.clip.bps || 6e6}}); const parts=[];
      rec.ondataavailable=(e)=>parts.push(e.data); rec.start(250);
      ${s.clip.during || ''}
      await new Promise(r=>setTimeout(r,${secs * 1000})); rec.stop(); await new Promise(r=>rec.onstop=r);
      const b=new Blob(parts,{type:'video/webm'}); const u8=new Uint8Array(await b.arrayBuffer()); let s='';
      for(let i=0;i<u8.length;i+=32768) s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768)); return btoa(s); })()`);
    writeFileSync(out, Buffer.from(b64, 'base64'));
  } else {
    const crops = s.crops || [{ out: s.out }];
    for (const c of crops) {
      const o = resolve(c.out); mkdirSync(dirname(o), { recursive: true });
      const r = await send('Page.captureScreenshot', { format: o.endsWith('.jpg') ? 'jpeg' : 'png', quality: o.endsWith('.jpg') ? 90 : undefined,
        clip: c.x != null ? { x: c.x, y: c.y, width: c.w, height: c.h, scale: c.scale || 1 } : undefined, captureBeyondViewport: false });
      writeFileSync(o, Buffer.from(r.data, 'base64'));
    }
  }
  console.log('wrote', s.out);
}
ws.close(); chrome.kill();
