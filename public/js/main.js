import { hitTestReveal, reduceFocusMotion } from './focus-occlusion.js';
// Boot, layout (desktop-edge docking), main loop and input.
import { tele, connectLive, updateTelemetry } from './telemetry.js';
import { cam, configure, updateCam } from './cam.js';
import * as W from './world.js';
import { offerLegacySave, transferInProgress } from './save-transfer.js';
import { renderFrame, hitTest, hover, invalidateStatic } from './render.js';
import { clearSprites } from './art.js';
import * as UI from './ui.js';
import { sfx } from './audio.js';
import { updateLife, lifeDebug, currentCaravan } from './moments.js';
import './realms-text.js';
import './living-text.js';
import { updateWorks, setWorksHook, worksDebug, themeOpen } from './works.js';
import { setArtModeHook, setPaintLite, setArtMode } from './watercolor.js';
import { startRoster, setRosterPower } from './roster.js';
import './cosmetics-text.js';
import { setCosmeticsHook } from './cosmetics.js';
import { splitFor, setPane, drawPane } from './adventure.js';
import { applyQaAdventure } from './adventure-rpg.js';
import { updateSkyEvents, skyEventDebug } from './sky-events.js';
import { updateRifts, applyLook, setTravelHook, summonPack, travel, unlockPack, unlockLocation, PACK_KEYS, LOC_KEYS } from './rifts.js';
import './guests-text.js';
import { initGuests, updateGuests, updateGlass, pointerAt, pointerGone, touch, setAway, guestDebug, glassBusy, currentGuest, pingKeepsake, keepsakeSpot } from './guests.js';
import { updateWonders, wonderDebug, currentWonder, hitTestWonder } from './wonders.js';
import { updateCelebrations, celebrationDebug, concertStageNow, concertFocus } from './celebrations.js';
import { updatePasture, pastureDebug, animalName } from './pasture.js';
import { cycleMode, setMode, setScenic, onScenicChange } from './scenic.js';
import { isArranging, arrangeTool, setArrangeTool, isDraggingLayout, beginDrag, moveDrag, endDrag, cancelDrag, undoLayout, evaluatePlacement, layoutDebug } from './layout.js';
import { bindFocusWorld, updateFocus, screenToScene, hitTestFocus, isFocused, onFocusChange, cycleFocusSpot, focusDebug, suggestFocus, acceptSuggestion, currentSuggestion, getFocusSpot } from './focus.js';
import './focus-places.js';
import { bindFollowWorld, updateTour, holdTour, followDebug } from './focus-follow.js';
import { updateSocial } from './social.js';
import { updateSpectacles, hitTestSpectacle, spectacleDebug } from './spectacles.js';
import { startInsight, loadLedger, saveLedger, setHeraldHook, setNoteHook, peekLens, lens, setLens } from './insight.js';
import { clamp, applyTheme, themeId } from './util.js';
import { tickAtmos, holdAtmos } from './atmos.js';
import { t as tr, applyStatic, setLang } from './i18n.js';
applyStatic();
try { applyTheme(localStorage.getItem('coreDefender.theme') || 'meadow'); } catch (_) {}

const $ = (id) => document.getElementById(id);
const cv = $('cv');
const ctx = cv.getContext('2d', { alpha: false });   // fully painted every frame: let the compositor skip blending
const stage = $('stage');

// ------------------------------------------------------------------ layout
const params = new URLSearchParams(location.search);
const ratio = innerWidth / innerHeight;
const embedded = params.get('embed') === '1';
// The Visual Lab (lab.html) boots the real game in a sealed sandbox: lab-guard.js has already cut every write path.
const LAB = params.get('lab') === '1' && window.CD_LAB === true;
const labMod = LAB ? await import('./lab.js') : null;
UI.updateRenderSettings({
  fps: Number(localStorage.getItem('coreDefender.fps')) || UI.settings.fps,
  performanceMode: localStorage.getItem('coreDefender.performanceMode') || UI.settings.performanceMode,
});
let edge = params.get('edge') || (embedded ? (ratio < 1 ? 'left' : 'bottom') : localStorage.getItem('coreDefender.edge') || 'bottom');
document.body.classList.toggle('embedded', embedded);

// Docked desktop app (launched by the companion): window prefs live on the server
const app = UI.app;
if (embedded && location.protocol !== 'file:') {
  try {
    const p = await (await fetch('/api/prefs', { cache: 'no-store' })).json();
    // ?app=1 previews the docked-app layout in a browser (development)
    if (p && (p.app || params.get('app') === '1')) {
      app.prefs = p;
      edge = p.edge;
      UI.updateRenderSettings(p);
      document.body.classList.add('app');
      document.body.classList.toggle('quiet', !!p.quietHud);
    }
  } catch (_) {}
}
let pending = null;
app.set = (patch) => {
  if (!app.prefs) return;
  Object.assign(app.prefs, patch);
  UI.updateRenderSettings(patch);
  if ('quietHud' in patch) document.body.classList.toggle('quiet', !!patch.quietHud);
  if (patch.edge && patch.edge !== edge) setEdge(patch.edge);
  if (patch.size) applyLayout(false);
  // coalesce rapid changes (slider drags) into one request per frame-ish
  pending = { ...(pending || {}), ...patch };
  if (!app._t) app._t = setTimeout(() => {
    const body = JSON.stringify(pending); pending = null; app._t = null;
    fetch('/api/prefs', { method: 'POST', body }).catch(() => {});
  }, 70);
};
// another page (or the server) changed window prefs: follow along without re-posting
addEventListener('cd-prefs', (ev) => {
  if (!app.prefs || pending) return;
  const p = ev.detail;
  const sizeChanged = p.size !== app.prefs.size;
  Object.assign(app.prefs, p);
  UI.updateRenderSettings(p);
  document.body.classList.toggle('quiet', !!p.quietHud);
  if (p.edge !== edge) setEdge(p.edge); else if (sizeChanged) applyLayout(false);
});
addEventListener('cd-ui', (ev) => {
  const d = ev.detail || {};
  if (d.saveImported && !transferInProgress) { W.pauseSaving(); location.reload(); return; }
  if (d.saveForQuit) { W.pushToServer(W.save()); saveLedger(); }
  if (d.lang) setLang(d.lang);
  if (d.almanac != null) UI.toggleAlmanac(!!d.almanac);
  if (d.tab) UI.showTab(d.tab);
  if (d.wake) { wake(); sleepSoon(); }
  if (d.lens != null) setLens(!!d.lens);
  if (d.guest) guestDebug.start(d.guest);
  if (d.pack) { W.S.rifts && (W.S.rifts.open[d.pack] = 1); summonPack(d.pack, true); }
  if (d.loc) { (W.S.locs ||= {})[d.loc] = 1; travel(d.loc); }
  if (d.glass) guestDebug.glass(d.glass);
});
app.expand = (px) => { if (app.prefs) fetch('/api/window', { method: 'POST', body: JSON.stringify({ op: 'expand', px }) }).catch(() => {}); };
app.op = (op) => fetch('/api/window', { method: 'POST', body: JSON.stringify({ op }) }).catch(() => {});

function stageRect(e) {
  const Wd = innerWidth, Hd = innerHeight;
  if (app.prefs) {
    // the strip keeps its own thickness even while the window is expanded for a panel
    const vert = e === 'left' || e === 'right';
    const th = Math.min(app.prefs.size, vert ? Wd : Hd);
    return {
      bottom: { x: 0, y: Hd - th, w: Wd, h: th }, top: { x: 0, y: 0, w: Wd, h: th },
      left: { x: 0, y: 0, w: th, h: Hd }, right: { x: Wd - th, y: 0, w: th, h: Hd },
    }[e];
  }
  if (embedded || e === 'showcase') return { x: 0, y: 0, w: Wd, h: Hd };
  const th = Math.round(Math.min(Hd * .65, clamp(Hd * .29, 140, 300)));
  const tw = Math.round(Math.min(Wd * .72, clamp(Wd * .24, 180, 400)));
  return {
    bottom: { x: 0, y: Hd - th, w: Wd, h: th },
    top: { x: 0, y: 0, w: Wd, h: th },
    left: { x: 0, y: 0, w: tw, h: Hd },
    right: { x: Wd - tw, y: 0, w: tw, h: Hd },
  }[e];
}

function placeDesk(r) {
  // free desktop area beside the strip
  const Wd = innerWidth, Hd = innerHeight;
  let fx = 0, fy = 0, fw = Wd, fh = Hd;
  if (edge === 'bottom') fh = Hd - r.h;
  if (edge === 'top') { fy = r.h; fh = Hd - r.h; }
  if (edge === 'left') { fx = r.w; fw = Wd - r.w; }
  if (edge === 'right') fw = Wd - r.w;
  const show = edge !== 'showcase';
  const w1 = $('w1'), w2 = $('w2'), hint = $('deskHint'), dock = $('dock');
  const a = { left: fx + fw * 0.07, top: fy + fh * 0.12, width: fw * 0.5, height: fh * 0.62 };
  const b = { left: fx + fw * 0.48, top: fy + fh * 0.22, width: fw * 0.44, height: fh * 0.52 };
  for (const [el, o] of [[w1, a], [w2, b]]) {
    Object.assign(el.style, { left: o.left + 'px', top: o.top + 'px', width: o.width + 'px', height: o.height + 'px', opacity: show ? 1 : 0 });
  }
  hint.style.opacity = show ? 1 : 0;
  hint.style.left = fx + 24 + 'px';
  hint.style.top = fy + fh - 34 + 'px';
  dock.classList.toggle('stack', (edge === 'left' || edge === 'right') && fw < 250);
  const dr = dock.getBoundingClientRect();
  let dx = fx + fw / 2 - dr.width / 2, dy = fy + 14;
  if (edge === 'top') dy = fy + fh - dr.height - 14;
  if (edge === 'showcase') { dx = Wd / 2 - dr.width / 2; dy = Hd - dr.height - 14; }
  dock.style.left = clamp(dx, 8, Wd - dr.width - 8) + 'px';
  dock.style.top = clamp(dy, 8, Hd - dr.height - 8) + 'px';
  dock.querySelectorAll('button').forEach((bt) => bt.classList.toggle('on', bt.dataset.edge === edge));
}

let ghost = null, layoutKey = '';
// The kingdom's share of the strip: all of it, or (while an expedition is followed) the part
// beside the expedition pane. The camera is fitted to that share, so the two never overlap.
const STAGE = { w: 0, h: 0, dpr: 1, vertical: false, gt: 0, ct: 0 };
// The dedicated interface area. In the Quiet and Scenic displays (and while arranging) the resource strip and the icons live in a
// band ABOVE the world canvas, and the Arrange toolbar in a band below that: the canvas itself shrinks to what is left, so nothing
// of the interface is ever drawn over the scenery or over anything the player can drag. Full keeps its overlay for management.
let chromeFocus = false, chromeRelease = 0;
function measureChrome() {
  const body = document.body, arranging = isArranging();
  body.classList.toggle('hud-gutter', arranging || (!chromeFocus && !chromeRelease && !body.classList.contains('ui-full')));
  const gt = body.classList.contains('hud-gutter') ? Math.ceil($('hud').offsetHeight) : 0;
  const bar = $('arrangeBar');
  const bt = arranging && bar && !bar.hidden ? Math.ceil(bar.offsetHeight) : 0;
  const ct = gt + bt;
  // where the controls end (also when they float over the world in Full), so the offers rail can sit below them
  const hb = Math.ceil($('hud').offsetTop + $('hud').offsetHeight);
  if (hb !== STAGE.hb) { STAGE.hb = hb; stage.style.setProperty('--hb', hb + 'px'); }
  if (gt === STAGE.gt && ct === STAGE.ct) return false;
  STAGE.gt = gt; STAGE.ct = ct;
  stage.style.setProperty('--gt', gt + 'px');
  stage.style.setProperty('--ct', ct + 'px');
  return true;
}
let chromeQueued = false;
function scheduleChrome() {
  if (chromeQueued) return;
  chromeQueued = true;
  requestAnimationFrame(() => { chromeQueued = false; if (measureChrome()) applyLayout(false); });
}
if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(scheduleChrome); ro.observe($('hud')); ro.observe($('arrangeBar')); }
onScenicChange(scheduleChrome);
onFocusChange(() => {
  const on = isFocused();
  if (on === chromeFocus) return;
  chromeFocus = on;
  clearTimeout(chromeRelease);
  // Leave the viewport stable until the silhouettes regain their opacity.
  chromeRelease = !on && !reduceFocusMotion() ? setTimeout(() => {
    chromeRelease = 0;
    scheduleChrome();
  }, 750) : 0;
  scheduleChrome();
});
let splitKey = '', split = null;
function fitKingdom(force) {
  if (!STAGE.w) return;
  split = splitFor(STAGE.w, STAGE.h, STAGE.vertical, edge === 'showcase');
  const kw = split ? split.kw : STAGE.w, kh = split ? split.kh : STAGE.h;
  const key = [edge, kw, kh, STAGE.dpr].join('|');
  setPane(split && split.pane);
  const pr = split && !split.pane.v ? split.pane.w + 'px' : '0px';
  const pb = split && split.pane.v ? split.pane.h + 'px' : '0px';
  if (pr !== STAGE.pr) { STAGE.pr = pr; stage.style.setProperty('--pane-r', pr); }
  if (pb !== STAGE.pb) { STAGE.pb = pb; stage.style.setProperty('--pane-b', pb); }
  if (!force && key === splitKey) return;
  splitKey = key;
  configure(STAGE.vertical ? 'top' : 'side', kw, kh, STAGE.dpr, edge === 'showcase', edge === 'right', edge);
  applyLook();   // each dock shape dresses the province its own way
  clearSprites();
  invalidateStatic();
}
function applyLayout(animate) {
  animate = animate && !isFocused() && !reduceFocusMotion();
  const oldRect = stage.getBoundingClientRect();
  if (animate && oldRect.width > 0) {
    // morph a snapshot of the old view into the new strip while the new one fades in
    ghost?.remove();
    ghost = document.createElement('canvas');
    ghost.className = 'ghost';
    ghost.width = cv.width; ghost.height = cv.height;
    ghost.getContext('2d').drawImage(cv, 0, 0);
    Object.assign(ghost.style, { left: oldRect.left + 'px', top: oldRect.top + 'px', width: oldRect.width + 'px', height: oldRect.height + 'px', opacity: 1 });
    document.body.appendChild(ghost);
    stage.style.opacity = 0;
  }
  const r0 = stageRect(edge);
  Object.assign(stage.style, { left: r0.x + 'px', top: r0.y + 'px', width: r0.w + 'px', height: r0.h + 'px' });
  document.body.classList.toggle('v', edge === 'left' || edge === 'right');   // the HUD wraps by orientation: measure it in the new one
  measureChrome();
  UI.placeAlmanac(r0, edge);
  const r = { ...r0, h: Math.max(40, r0.h - STAGE.ct) };   // the world's share of the strip
  const key = [edge, r.w, r.h, STAGE.ct, devicePixelRatio].join('|');
  if (key === layoutKey && !animate) return;   // window grew for a panel: the strip itself is unchanged
  layoutKey = key;
  stage.className = 'edge-' + edge;
  const vertical = edge === 'left' || edge === 'right';
  scheduleChrome();   // the HUD may wrap differently once the new width settles
  const dpr = Math.min(window.devicePixelRatio || 1, app.prefs ? 1.25 : edge === 'showcase' ? 1.5 : 2);
  cv.width = Math.max(1, Math.round(r.w * dpr)); cv.height = Math.max(1, Math.round(r.h * dpr));
  Object.assign(STAGE, { w: r.w, h: r.h, dpr, vertical });
  fitKingdom(true);
  if (isFocused()) {
    updateFocus(0);
    paintStage(0);
  }
  placeDesk(r0);
  if (animate && ghost) {
    const g = ghost;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      Object.assign(g.style, { left: r0.x + 'px', top: r0.y + 'px', width: r0.w + 'px', height: r0.h + 'px', opacity: 0 });
      stage.style.opacity = 1;
    }));
    setTimeout(() => g.remove(), 800);
  } else stage.style.opacity = 1;
}

function setEdge(e) {
  if (e === edge) return;
  edge = e;
  if (!embedded) localStorage.setItem('coreDefender.edge', e);
  UI.closeCard();
  UI.showTip(0, 0, null);
  hover.item = null;
  if (app.prefs) {
    // Update the drawer orientation immediately; the WebView size follows a little later.
    applyLayout(false);
    UI.resizeAlmanac(e);
    // the window itself is moving: fade out, let it settle, fade back in
    if (!isFocused() && !reduceFocusMotion()) {
      stage.style.opacity = 0;
      setTimeout(() => { applyLayout(false); stage.style.opacity = 1; }, 450);
    }
  } else applyLayout(true);
}
$('dock').querySelectorAll('button[data-edge]').forEach((b) => (b.onclick = () => setEdge(b.dataset.edge)));
addEventListener('resize', () => applyLayout(false));

// drag the inner edge of the docked strip to resize it
const grip = $('grip');
let gripDrag = null;
grip.addEventListener('pointerdown', (ev) => {
  if (!app.prefs) return;
  grip.setPointerCapture(ev.pointerId);
  gripDrag = { x: ev.screenX, y: ev.screenY, size: app.prefs.size };
  ev.stopPropagation();
});
grip.addEventListener('pointermove', (ev) => {
  if (!gripDrag) return;
  const d = { bottom: gripDrag.y - ev.screenY, top: ev.screenY - gripDrag.y, left: ev.screenX - gripDrag.x, right: gripDrag.x - ev.screenX }[edge];
  const size = Math.round(clamp(gripDrag.size + d, 140, 480));
  if (size !== app.prefs.size) app.set({ size });
});
grip.addEventListener('lostpointercapture', () => { gripDrag = null; });

// quiet HUD: chips fade away while you work, return when the pointer visits
let idleT = null;
const wake = () => { document.body.classList.remove('idle'); clearTimeout(idleT); };
const sleepSoon = () => { clearTimeout(idleT); idleT = setTimeout(() => { if (!UI.isAlmanacOpen()) document.body.classList.add('idle'); }, 2500); };
document.addEventListener('pointerover', wake);
document.documentElement.addEventListener('pointerleave', sleepSoon);
sleepSoon();

// ------------------------------------------------------------------ input
let drag = null, arrangeDrag = false;
function localXY(ev) { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
function sceneHit(x, y) {
  const [sx, sy] = screenToScene(x, y);
  if (!isArranging()) {
    const subject = hitTestReveal(sx, sy);
    if (subject) return subject;
    const fh = hitTestFocus(x, y);
    if (fh) return fh;
    const event = hitTestWonder(sx, sy) || hitTestSpectacle(sx, sy);
    if (event) return event;
  }
  return hitTest(sx, sy);
}
cv.addEventListener('pointermove', (ev) => {
  const [x, y] = localXY(ev);
  hover.x = x; hover.y = y;
  if (arrangeDrag) {
    const [sx, sy] = screenToScene(x, y);
    moveDrag(sx, sy);
    cv.className = 'pointer';
    return;
  }
  if (drag && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 4) drag.moved = true;
  pointerAt(x, y);
  const h = sceneHit(x, y);
  hover.item = h;
  cv.className = h ? (h.kind === 'enemy' ? 'smite' : 'pointer') : '';
  UI.showTip(ev.clientX, ev.clientY, isArranging() ? null : h);
});
cv.addEventListener('pointerleave', () => { hover.x = hover.y = -1; hover.item = null; pointerGone(); UI.showTip(0, 0, null); });
// coming back to the window after a while: someone may notice (throttled to one check a second)
let touchT = 0;
document.addEventListener('pointermove', () => { const n = performance.now(); if (n - touchT > 1000) { touchT = n; touch(); } });
cv.addEventListener('pointerdown', (ev) => {
  if (isArranging()) {
    if (ev.button === 2) {
      if (isDraggingLayout()) { cancelDrag(); arrangeDrag = false; }
      else if (arrangeTool() !== 'move') { setArrangeTool('move'); }
      UI.syncArrangeUI();
      return;
    }
    const [x, y] = localXY(ev);
    const [sx, sy] = screenToScene(x, y);
    if (beginDrag(hitTest(sx, sy), sx, sy)) {
      arrangeDrag = true;
      UI.syncArrangeUI();
      return;
    }
  }
  drag = { x: ev.clientX, y: ev.clientY, moved: false };
});
cv.addEventListener('contextmenu', (ev) => {
  if (!isArranging()) return;
  ev.preventDefault();
  if (isDraggingLayout()) { cancelDrag(); arrangeDrag = false; }
  else if (arrangeTool() !== 'move') { setArrangeTool('move'); }
  UI.syncArrangeUI();
});
addEventListener('pointerup', (ev) => {
  if (arrangeDrag) {
    arrangeDrag = false;
    endDrag();
    UI.syncArrangeUI();
    drag = null;
    return;
  }
  const d = drag; drag = null;
  if (!d || d.moved || ev.target !== cv || isArranging()) return;
  const [x, y] = localXY(ev);
  holdTour(14);   // tapping anything while the tour runs means: stay a while
  UI.clickWorld(ev.clientX, ev.clientY, sceneHit(x, y));
});
document.addEventListener('pointerdown', (ev) => { if (!stage.contains(ev.target) && !ev.target.closest('#almanac')) UI.closeCard(); });
$('almanacBtn').onclick = () => UI.toggleAlmanac();
$('focusBtn').onclick = () => UI.toggleFocusUI();
$('arrangeBtn').onclick = () => UI.toggleArrangeUI();
$('scenicBtn').onclick = () => cycleMode();
$('wonderRibbon').onclick = UI.showToday;
// the Lens: hover its button to peek, click to pin
$('lensBtn').onclick = () => UI.toggleLensUI();
$('lensBtn').onpointerenter = () => (lens.hover = true);
$('lensBtn').onpointerleave = () => (lens.hover = false);
$('smiteChip').onclick = () => {
  // smite the foe closest to the castle
  const e = W.live.enemies.filter((e) => e.hp > 0).sort((a, b) => a.x - b.x)[0];
  if (e) W.smite(e);
  W.S.lastInput = W.S.t;
};
addEventListener('keydown', (ev) => {
  if (ev.isComposing || ev.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && (ev.key === 'z' || ev.key === 'Z') && isArranging()) {
    ev.preventDefault();
    if (undoLayout()) UI.syncArrangeUI();
    return;
  }
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.repeat) return;
  if (ev.key === 'Escape') {
    if (isArranging()) {
      if (isDraggingLayout()) { cancelDrag(); arrangeDrag = false; UI.syncArrangeUI(); return; }
      UI.toggleArrangeUI(false); return;
    }
    if (isFocused()) { UI.toggleFocusUI(false); return; }
    if (!UI.closeCard()) UI.toggleAlmanac(false);
    return;
  }
  if (isFocused() && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
    ev.preventDefault();
    holdTour(16);
    cycleFocusSpot(ev.key === 'ArrowRight' ? 1 : -1);
    UI.syncFocusUI();
    return;
  }
  if (ev.key === 'h' || ev.key === 'H') cycleMode();
  if (ev.key === 'f' || ev.key === 'F') UI.toggleFocusUI();
  if (ev.key === 't' || ev.key === 'T') UI.toggleTourUI();
  if ((ev.key === 'n' || ev.key === 'N') && currentSuggestion()) { acceptSuggestion(); UI.syncFocusUI(); }
  if (ev.key === 'm' || ev.key === 'M') UI.toggleArrangeUI();
  if (ev.key === 'a' || ev.key === 'A') UI.toggleAlmanac();
  if (ev.key === 'l' || ev.key === 'L') UI.toggleLensUI();
  const map = { 1: 'top', 2: 'bottom', 3: 'left', 4: 'right', 5: 'showcase' };
  if (map[ev.key] && !embedded) setEdge(map[ev.key]);
});

// ------------------------------------------------------------------ boot
W.setSfx(sfx);
W.setLayoutHook(invalidateStatic);
W.setViewHook(() => cam.view);
W.init();
bindFocusWorld({
  S: W.S, live: W.live, GATE_X: W.GATE_X, CORE_X: W.CORE_X, coreZ: W.coreZ,
  toast: W.toast, burst: W.burst, roadZ: W.roadZ, ensureFarm: pastureDebug.ensureFarm, animalName,
  earn: W.earn, winter: () => W.season() === 3,
  siteAt: W.siteAt, projSpot: W.projSpot, projDef: W.projDef, projLvl: W.projLvl,
  currentGuest, currentCaravan,
});
bindFollowWorld({ S: W.S });
// notable moments offer a gentle "look here" chip; the camera never moves unless the player says yes
setNoteHook((kind, a) => {
  const sg = (id, spot, key, pri = 1) => suggestFocus({ id, spot, label: () => tr('focus.sg.' + key), sub: () => tr('focus.sg.' + key + '.sub'), pri });
  if (kind === 'rift') sg('rift:' + a, 'rift', 'rift');
  else if (kind === 'celeb' && a === 'concert' && concertStageNow()) {
    // Inkwell's touring concert has its own staging: the offer follows the wagon in, on the golden line
    suggestFocus({ id: 'celeb:concert', label: () => tr('focus.sg.celeb'), sub: () => tr('focus.sg.celeb.sub'), ...concertFocus(), alive: () => !!concertStageNow(), ttl: 30, pri: 2 });
  } else if (kind === 'celeb') sg('celeb:' + a, 'plaza', 'celeb');
  else if (kind === 'proj' && getFocusSpot('w:' + a)) sg('proj:' + a, 'w:' + a, 'proj', 2);
  // a passing merchant or a deer: offered while they are actually there, and the offer follows them
  else if (kind === 'seen' && (a === 'caravan' || a === 'deer') && lifeDebug.M[a]) {
    const m = lifeDebug.M;
    suggestFocus({ id: 'seen:' + a, label: () => tr('focus.sg.' + a), sub: () => tr('focus.sg.' + a + '.sub'), anchor: () => [m[a]?.x ?? 60, m[a]?.z ?? 1.2, 0.9], zoom: 2, subject: a === 'deer' ? 1.5 : 2, half: [3, 2], rise: 2, alive: () => !!m[a], ttl: 18 });
  }
});
initGuests();
startRoster();   // the village's working citizens come from the machine's apps
if (LAB) { W.pauseSaving(); labMod.seed(params); }
else await W.syncFromServer();
const back = W.load();
if (!LAB) await offerLegacySave();
initGuests();
if (back) setAway(back.away * 1000);
// the machine's history and the heralds (a gentle notice, the readings peek out for a moment)
await loadLedger();
startInsight();
setHeraldHook((text, sub) => {
  W.toast(text, 'herald', sub);
  W.live.toasts[W.live.toasts.length - 1].life = 9;
  peekLens(12);
});
// seasons layer over the palette; repaint when one turns
applyTheme(themeOpen(themeId) ? themeId : 'meadow', W.season());
W.setSeasonHook((sn) => { applyLook(); clearSprites(); invalidateStatic(); });
// the kingdom's province repaints the land (and the cached ground) when it changes
setTravelHook(() => { clearSprites(); invalidateStatic(); });
// a grand work finished, restyled or put away: the road lives in the cached ground
setWorksHook(() => { invalidateStatic(); UI.refreshAlmanac?.(); });
setArtModeHook(() => { clearSprites(); invalidateStatic(); });
setCosmeticsHook(() => { clearSprites(); invalidateStatic(); });
applyLook(); clearSprites(); invalidateStatic();
if (!LAB || params.get('live') === '1') connectLive();
applyLayout(false);

const intro = $('intro');
if (!back) {
  setTimeout(() => intro.classList.add('gone'), 3200);
  setTimeout(() => W.toast(tr('t.welcome'), 'info', tr('t.welcome.sub')), 3600);
} else {
  intro.remove();
  if (back.away > 60) {
    const m = Math.round(back.away / 60);
    W.toast(tr('t.away', { t: m >= 60 ? tr('unit.hr', { n: Math.round(m / 60) }) : tr('unit.min', { n: m }) }), 'win', tr('t.away.sub', { g: back.g, w: back.w, s: back.s }));
  } else W.toast(tr('t.back'), 'info');
}
setTimeout(() => intro.isConnected && intro.remove(), 5000);
const qaParam = params.get('qa');
const dayParam = params.get('day');
if (dayParam != null && dayParam !== '' && Number.isFinite(+dayParam)) W.S.day = clamp(+dayParam, 0, 1);
if (qaParam) {
  setTimeout(() => {
    const entries = qaParam.split(',').map((p) => { const i = p.search(/[:=]/); return i >= 0 ? [p.slice(0, i), p.slice(i + 1)] : [p, '']; });
    let qaDest = null, qaStage = null, qaTab = null, qaAge = 0;
    for (const [k, v] of entries) {
      if (k === 'lang' && v) { setLang(v); W.live.bubbles.length = 0; }
      if (k === 'art' && (v === 'classic' || v === 'watercolor')) setArtMode(v);
      if (k === 'loc' && LOC_KEYS.includes(v)) { (W.S.locs ||= {})[v] = 1; travel(v, true); }
      if (k === 'day' && Number.isFinite(+v)) W.S.day = clamp(+v, 0, 1);
      if (k === 't' && Number.isFinite(+v)) qaAge = Math.max(0, +v);
      if (k === 'crop' && v) { pastureDebug.selectCrop(0, v); pastureDebug.selectCrop(1, v); }
    }
    for (const [k, v] of entries) {
      if (k === 'guest' && v) guestDebug.start(v);
      if (k === 'cameo' && v) wonderDebug.start(v, qaAge);
      if (k === 'event' && v) skyEventDebug.start(v);
      if (k === 'celeb' && v) celebrationDebug.start(v);
      if (k === 'spectacle' && v) spectacleDebug.start(v);
      if (k === 'arrange' && v) UI.toggleArrangeUI(v === '1' || v === 'true');
      if (k === 'focus' && v) UI.toggleFocusUI(v);
      if (k === 'exp' && v) qaDest = v;
      if (k === 'stage' && v) qaStage = v;
      if (k === 'tab' && v) qaTab = v;
    }
    if (qaDest || qaStage) { applyQaAdventure(qaDest || 'ocean', qaStage); fitKingdom(true); }
    if (qaTab) { UI.showTab(qaTab); UI.toggleAlmanac(true); }
  }, 450);
}

// ------------------------------------------------------------------ loop
let perfN = 0;
let lastTick = performance.now(), nextTick = lastTick, timer;
let hudT = 0, saveT = 0, msAvg = 0, fpsCount = 0, fpsT = lastTick;
function step(dt) {
  const n = UI.settings.speed;
  W.live.atmK = 1 / n;   // smoke, leaves and other air keep real-time pace however fast the kingdom is hurried
  for (let i = 0; i < n; i++) {
    // the Lab's gallery holds the kingdom still (villagers, foes, animals) so only the item it triggered moves
    if (!W.live.labHold) W.update(dt);
    updateLife(dt); updateSkyEvents(dt); updateGuests(dt); updateRifts(dt);
    updateCelebrations(dt); if (!W.live.labHold) updatePasture(dt);
  }
  updateWorks(dt);
  updateSpectacles(dt, !!(currentGuest() || currentWonder() || glassBusy()));
}
// The Lab steps compared frames by the same fixed amount while they are held, so every version reaches the same state
// (each frame's own clock would give it a different number of ticks, and the seeded random stream would drift).
function labAdvance(secs, dt = 0.1) {
  const held = W.live.labHold, frozen = W.live.labFreeze;
  W.live.labHold = false; W.live.labFreeze = false; W.live.labStepping = true;
  try {
    for (let i = 0, n = Math.round(secs / dt); i < n; i++) {
      updateTelemetry(dt);
      step(dt);
      updateGlass(dt, !!currentWonder());
      updateWonders(dt, { busy: !!(currentGuest() || lifeDebug.M.caravan), glass: glassBusy() });
    }
  } finally { W.live.labHold = held; W.live.labFreeze = frozen; W.live.labStepping = false; }
}
function targetFps() {
  if (document.hidden) return 0;
  const { fps, performanceMode } = UI.settings;
  const focused = document.hasFocus();
  if (performanceMode === 'power') return focused ? 10 : 5;
  if (performanceMode === 'adaptive' && !focused) return 10;
  return fps;
}
function paintStage(dt) {
  ctx.setTransform(cv.width / STAGE.w, 0, 0, cv.height / STAGE.h, 0, 0);
  setPaintLite(UI.settings.performanceMode === 'power');
  setRosterPower(UI.settings.performanceMode === 'power');   // the cheap painter keeps the idle strip light
  if (split) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cam.W, cam.H); ctx.clip();
    renderFrame(ctx, dt, W.S.t);
    ctx.restore();
    drawPane(ctx, W.S.t, dt);
  } else renderFrame(ctx, dt, W.S.t);
}
function tick() {
  const now = performance.now();
  const rate = targetFps();
  const interval = rate ? 1000 / rate : 1000;
  nextTick = Math.max(nextTick + interval, now + interval * 0.5);
  const dt = clamp((now - lastTick) / 1000, 0.001, rate ? 0.25 : 1);
  lastTick = now;
  const t0 = performance.now();
  if (!W.live.labHold) updateTelemetry(dt);   // held Lab frames keep the same machine readings, stepped only by labAdvance
  if (rate) {
    if (W.live.labSky) holdAtmos(now); else tickAtmos(now);   // the sky's own clock: real elapsed time, independent of frame rate, game speed and focus
    // Keep simulation steps stable at low render rates.
    // a frozen Lab frame (version comparison) holds every system, events included; LAB.advance steps them together
    if (!W.live.labFreeze) {
      const slices = Math.ceil(dt / 0.1);
      for (let i = 0; i < slices; i++) step(dt / slices);
      const wonder = currentWonder();
      updateGlass(dt, !!wonder);
      updateWonders(dt, { busy: !!(currentGuest() || lifeDebug.M.caravan), glass: glassBusy() });
    }
    fitKingdom(false);
    updateCam(dt);
    updateSocial(dt);
    updateTour(dt, UI.tourBusy());
    updateFocus(dt);
    paintStage(dt);
    msAvg = msAvg * 0.92 + (performance.now() - t0) * 0.08;
    fpsCount++;
    hudT += dt;
    if (hudT > 0.2) { hudT = 0; UI.updateHUD(); }
  } else {
    step(dt);
  }
  if (now - fpsT > 1000) {
    UI.perf.fps = Math.round(fpsCount * 1000 / (now - fpsT)); fpsCount = 0; fpsT = now; UI.perf.ms = msAvg;
    if (app.prefs && (++perfN % 10 === 0 || perfN === 2)) fetch('/api/perf', { method: 'POST', body: JSON.stringify({ fps: UI.perf.fps, target: rate, performanceMode: UI.settings.performanceMode, focused: document.hasFocus(), ms: +msAvg.toFixed(2), dpr: cam.dpr, w: cv.width, h: cv.height, idle: document.body.classList.contains('idle'), hidden: document.hidden, ow: outerWidth, oh: outerHeight, iw: innerWidth, ih: innerHeight, sx: screenX, sy: screenY, dprRaw: devicePixelRatio }) }).catch(() => {});
  }
  saveT += dt;
  if (saveT > 10) { saveT = 0; W.pushToServer(W.save()); }
  timer = setTimeout(tick, Math.max(0, nextTick - performance.now()));
}

// The WebView compositor presents the canvas at vsync. A deadline timer keeps
// the drawing cadence independent of requestAnimationFrame's focus policies.
function rescheduleRendering() {
  clearTimeout(timer);
  nextTick = fpsT = performance.now();
  fpsCount = 0;
  perfN = 0;
  timer = setTimeout(tick, 0);
}
addEventListener('focus', rescheduleRendering);
addEventListener('blur', rescheduleRendering);
addEventListener('cd-render-settings', rescheduleRendering);
document.addEventListener('visibilitychange', rescheduleRendering);
rescheduleRendering();
addEventListener('beforeunload', () => W.pushToServer(W.save(), true));
// debugging / testing handle
window.CD = {
  W, tele, cam, setEdge, UI, app, life: lifeDebug,
  rifts: { summonPack, travel, unlockPack, unlockLocation, PACK_KEYS, LOC_KEYS },
  guests: guestDebug, wonders: wonderDebug, works: worksDebug,
  celeb: celebrationDebug, pasture: pastureDebug, spectacles: spectacleDebug, layout: layoutDebug, focus: focusDebug, follow: followDebug, scenic: setScenic, uiMode: setMode,
  revealKeepsake: UI.revealKeepsake, pingKeepsake, keepsakeSpot, cancelDrag, evaluatePlacement,
  pin(x) { cam.camX = x; },
};
if (LAB) labMod.install({ fitKingdom, setEdge, applyLayout, params, advance: labAdvance });
