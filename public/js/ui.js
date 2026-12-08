import { scenic, onScenicChange } from './scenic.js';
// DOM layer: the frosted HUD, build/upgrade cards, tooltips, toasts and the
// Royal Almanac drawer (kingdom, signals, look, window). Every string goes
// through i18n so English and Thai stay complete.
import { S, live, act, COSTS, canAfford, towerStats, smite, say, chatterFor, rates, resetSave, rankOf, B, gateMax,
  PROJECTS, projDef, projLvl, projCost, projMax, startProject, RELIC_SETS, setDone, relicCount, sendExpedition, suggestDest, expCost, expTime,
  holdFestival, festActive, festReady, FEST_COST, season, seasonDay, SEASON_DAYS, TRADE, trade, tradeQuote, projTitle, projPerk } from './world.js';
import { tele, SCENARIOS, setMode, setScenario, fmtBytes } from './telemetry.js';
import { audio, setSound } from './audio.js';
import { clamp, THEMES, themeId, applyTheme, PAL } from './util.js';
import { clearSprites, drawEnemy, fx, setGlow } from './art.js';
import './atmosphere-text.js';
import './trade-text.js';
import { chooseSave, exportSave, offerLegacySave } from './save-transfer.js';
import { artMode, setArtMode } from './watercolor.js';
import { DIR } from './artdir.js';
import './valley-text.js';
import { PACKS, PACK_KEYS, LOCATIONS, LOC_KEYS, MOB_BASE, activePack, packOpen, locOpen, location, attuning, unlockPack, summonPack, unlockLocation, travel, setDrift, driftOn, SUMMON_COST } from './rifts.js';
import { toggleFollow } from './adventure.js';
import {
  DESTS, DEST_ORDER, HERO_DEFS, ADV_OUTFITS, ADV_HATS, DISCOVERIES,
  ensureAdv, routeOpen, discoveryCount, renownBonusPct, currentStage,
  pickChoice, castSupportAid, tapHero, customizeHero,
} from './adventure-rpg.js';
import { invalidateStatic } from './render.js';
import { t as tr, tl as tl_, lang, LANGS, setLang, onLang, nameOf, applyStatic } from './i18n.js';
import { MOMENT_KEYS, CREATURE_KEYS } from './moments.js';
import { GUESTS, GUEST_KEYS, KEEPS, metCount, greet, portrait, statueCost, STATUE_MAX, EMBLEMS, EMBLEM_KEYS, BANNER_COLS, emblemsOpen, eraOfDay, requestPhoto, setAlbumHook, captionOf, pingKeepsake, keepsakeSpot, getLastUnlockedKeep, clearLastUnlockedKeep } from './guests.js';
import { lens, setLens, story, timelineSVG, chronicleEvents, eventMarkers, chronRanges, ledger, heraldsOn, setHeralds, escapeHTML as esc } from './insight.js';
import { CELEBRATIONS, activeCelebration, celebCost, startCelebration, interactCelebration } from './celebrations.js';
import {
  CROPS, ANIMAL_SPECIES, ANIMAL_ACCS, BARN_COSTS, FARM_UPGRADES, farmHarmony,
  animalName, barnSlots, ensureFarm, selectCrop, upgradeBarn, buyFarmUpgrade, adoptAnimal, customizeAnimal, petAnimal,
} from './pasture.js';
import {
  ROAD_STYLES, PLACEABLE_PROPS, MAX_PROPS, ensureLayout,
  isArranging, arrangeTool, setArranging, setArrangeTool, setRoadStyle, undoLayout, canUndo, resetLayout,
} from './layout.js';
import { followRef, followNext, canFollow, followedNow, toggleTour, tourOn, holdTour, onTourChange, followCart } from './focus-follow.js';
import { FOCUS_SPOTS, onFocusDesc, setFocusInsets, spotsNow, spotLabel, spotDesc, onFocusChange, currentSuggestion, acceptSuggestion, dismissSuggestion, foundIn, totalIn, placeComplete, isFocused, activeFocusId, activeCustomFocus, setFocusSpot, focusWorldTarget, toggleFocusSpot, cycleFocusSpot, interactCritter, spotActivity } from './focus.js';
import { cam, setOverview } from './cam.js';
import {
  SPECTACLES, SPECTACLE_KEYS, SKY_CHARMS, activeSpectacle, nextSpectacleIn,
  startSpectacle, setSkyCharm, interactSpectacle,
} from './spectacles.js';
import { beaconCost, commission, commissions, lightBeacon, wonderKeys, wonderNotice, interactWonder } from './wonders.js';
import { cameoLabel } from './cameos.js';
import { WORKS, workState, startWork, setStyle, toggleShow, progress, minutesLeft, missing, reqText, nextWork, themeOpen, themeReq, shown as workShown } from './works.js';
import { COSMETIC_GROUPS, COLLECTIONS, bySlot, itemOf, equipped, isOwned, canBuy, reqMet, reqLabel, buyCosmetic, equipCosmetic, equipCollection, previewCollection, completedCollectionCount, setPreview, clearPreview, previewState, collectionProgress, ownedCount, totalUnlockableCount, renderCosmeticThumb } from './cosmetics.js';
import { vitalLabel } from './vitals.js';
import { hrPane, wireHR, updateHR, hrOpen, hrSelect } from './hr.js';
import { tasksPane, wireTasks, updateTasks, tasksOpen, openPlace, switchToApp } from './taskmgr.js';
import { placeFor } from './places.js';
import { homeOf } from './pin-homes.js';
import { unpin as unpinApp, setMetric } from './pins.js';
import { crewLabel, appLabel } from './crew.js';
import { roster, ARCH, mood as jobMood } from './roster.js';

const $ = (id) => document.getElementById(id);
export const perf = { ms: 0, fps: 0, frames: 0 };
const frameRates = [15, 24, 30];
const performanceModes = ['consistent', 'adaptive', 'power'];
export const settings = { speed: 1, fps: 30, performanceMode: 'adaptive' };
export function updateRenderSettings({ fps = settings.fps, performanceMode = settings.performanceMode }) {
  const rate = frameRates.includes(fps) ? fps : 24;
  const mode = performanceModes.includes(performanceMode) ? performanceMode : 'adaptive';
  if (rate === settings.fps && mode === settings.performanceMode) return;
  settings.fps = rate;
  settings.performanceMode = mode;
  refreshRenderSettings();
  dispatchEvent(new Event('cd-render-settings'));
}

function refreshRenderSettings() {
  const description = $('performanceDesc');
  if (!description) return;
  $('fpsSeg').querySelectorAll('button').forEach((b) =>
    b.setAttribute('aria-pressed', b.classList.toggle('on', +b.dataset.fps === settings.fps)));
  $('performanceSeg').querySelectorAll('button').forEach((b) =>
    b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.performance === settings.performanceMode)));
  description.textContent = tr('performance.' + settings.performanceMode + '.d');
}
// set by main.js when running as the docked desktop app
export const app = { prefs: null, set: null, expand: null, op: null };

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const fmt = (n) => n >= 10000 ? compact.format(n) : Math.floor(n).toString();
const COL = { gold: 'var(--p-gold)', wood: 'var(--p-wood)', stone: 'var(--p-stone2)' };
function costHTML(c) {
  if (!c) return '';
  return '<span class="cost">' + ['gold', 'wood', 'stone'].filter((k) => c[k]).map((k) =>
    `<span class="${S.res[k] < c[k] ? 'no' : ''}" title="${tr('res.' + k)}" aria-label="${tr('res.' + k)} ${c[k]}"><i style="background:${COL[k]}"></i>${c[k].toLocaleString(lang)}</span>`).join('') + '</span>';
}
const rankName = () => tr('rank.' + (S.rank ?? rankOf()));
const scenName = (k) => tr('sc.' + k);

// ------------------------------------------------------------------ HUD
const toastEls = new Map();
const shown = { gold: 0, wood: 0, stone: 0 };
let firstHud = true;
export function updateHUD() {
  for (const k of ['gold', 'wood', 'stone']) {
    const v = S.res[k];
    const prev = Math.floor(shown[k]);
    shown[k] = firstHud || Math.abs(v - shown[k]) < 1 ? v : shown[k] + (v - shown[k]) * 0.45;
    const el = $(k);
    el.textContent = fmt(shown[k]);
    el.parentElement.title = `${tr('res.' + k)} · ${Math.floor(v).toLocaleString(lang)}`;
    if (Math.floor(shown[k]) > prev + 3 && !firstHud) { const c = el.parentElement; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  }
  firstHud = false;
  $('rankChip').textContent = rankName();
  $('rankChip').title = rankName();
  const alive = live.enemies.filter((e) => e.hp > 0).length;
  const sname = tr('season.' + season());
  $('waveChip').textContent = alive ? tr('hud.seasonFoes', { s: sname, f: alive }) : tr('hud.season', { s: sname, n: seasonDay() });
  $('waveChip').title = (alive ? tr('wave.road') : tr('wave.next', { s: Math.ceil(S.waveT) })) + ' · ' + tr('wave', { n: S.wave });
  $('lensBtn').classList.toggle('on', lens.on);
  $('lensBtn').setAttribute('aria-pressed', lens.on);
  const hp = S.core.hp / S.core.max;
  $('coreM').hidden = hp > 0.995;
  $('coreBar').style.width = (100 * hp).toFixed(0) + '%';
  const bm = $('buildM');
  bm.hidden = !S.build;
  if (S.build) { bm.firstElementChild.style.width = (100 * S.build.t / S.build.total).toFixed(0) + '%'; bm.title = tr('hud.build', { name: projName(S.build.k, projLvl(S.build.k) + 1), p: Math.floor(100 * S.build.t / S.build.total) }); }
  $('smiteChip').classList.toggle('away', !alive);
  $('smiteChip').disabled = !alive;
  $('smiteRing').style.strokeDashoffset = (100 * Math.max(0, S.smiteCd) / 9).toFixed(1);
  const live_ = tele.mode === 'live';
  $('srcBadge').className = live_ ? 'live' : 'sim';
  $('almanacBtn').title = tr('alm.btn', { src: live_ ? tr('src.live') : tr('src.sim', { name: scenName(tele.scenario) }) });
  const event = wonderNotice(), ribbon = $('wonderRibbon');
  ribbon.hidden = !event;
  const status = $('wonderStatus');
  const announcement = event?.rare ? tr('wonder.' + event.key) + ' · ' + cameoLabel(event, tr) : '';
  if (status.textContent !== announcement) status.textContent = announcement;
  if (event) {
    const title = tr('wonder.' + event.key);
    const label = event.lane ? cameoLabel(event, tr) : '';
    ribbon.dataset.lane = event.lane || '';
    ribbon.classList.toggle('rare', !!event.rare);
    const symbol = event.rare ? '★' : '✦';
    if ($('wonderSymbol').textContent !== symbol) $('wonderSymbol').textContent = symbol;
    if ($('wonderLane').textContent !== label) $('wonderLane').textContent = label;
    $('wonderLane').hidden = !label;
    if ($('wonderName').textContent !== title) $('wonderName').textContent = title;
    ribbon.title = tr('wonder.' + event.key + '.d') + ' · ' + tr('wonder.open');
  }
  // toasts
  const box = $('toasts');
  const seen = new Set();
  for (const ts of live.toasts) {
    seen.add(ts);
    let el = toastEls.get(ts);
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast ' + ts.kind + (ts.action ? ' clickable' : '');
      const span = document.createElement('span');
      span.textContent = ts.text;
      el.append(span);
      if (ts.action) {
        const go = document.createElement('i');
        go.className = 'toast-go';
        go.textContent = '↗';
        el.append(go);
        el.title = tr('toast.clickTip');
        el.addEventListener('pointerdown', (e) => e.stopPropagation());
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          closeCard();
          if (isArranging()) { setArranging(false); syncArrangeUI(); }
          ts.action?.();
          ts.t = Math.max(ts.t, ts.life - 0.3);
        });
      }
      if (ts.sub) { const small = document.createElement('small'); small.textContent = ts.sub; el.append(small); }
      box.appendChild(el);
      toastEls.set(ts, el);
    }
    el.classList.toggle('out', ts.t > ts.life - 0.6);
  }
  for (const [ts, el] of toastEls) if (!seen.has(ts)) { el.remove(); toastEls.delete(ts); }
  if (almanacOpen) updateAlmanacLive();
}

// ------------------------------------------------------------------ tooltip
export function showTip(x, y, h) {
  const tip = $('tip');
  if (!h) { tip.style.opacity = '0'; return; }
  let hint = '';
  const place = placeFor(h.kind, h.ref);
  if (place) hint = tr('tm.tip.place', { what: tr('tm.' + place + '.what') });
  else if (h.kind === 'enemy') hint = S.smiteCd <= 0 ? tr('tip.smite') : tr('tip.smiteIn', { s: Math.ceil(S.smiteCd) });
  else if (h.kind === 'villager') hint = h.ref.role === 'townsfolk' ? tr('tip.hello') : tr('role.short.' + h.ref.role);
  else if (h.kind === 'tower') hint = h.ref.type ? tr('tip.upgrade') : tr('tip.build');
  else if (h.kind === 'house') hint = h.ref.lvl ? tr('tip.improve') : tr('tip.build');
  else if (['farm', 'lumber', 'quarry', 'gate', 'castle'].includes(h.kind)) hint = tr('tip.manage');
  else if (h.kind === 'guard') hint = tr('role.short.guard');
  else if (h.kind === 'lens') hint = tr('tip.lens');
  else if (h.kind === 'guest') hint = tr('tip.greet');
  else if (h.kind === 'cart') hint = tr('tip.cart');
  else if (h.kind === 'keep' || h.kind === 'statue' || h.kind === 'keepBeacon') hint = tr('tip.keep');
  else if (h.kind === 'vital') hint = tr('tip.vital');
  else if (h.kind === 'work') hint = tr('wk.tip');
  else if (h.kind === 'animal') hint = tr('tip.pet');
  else if (h.kind === 'celeb') hint = tr(h.ref === 'fireworks' ? 'celeb.fireTip' : h.ref === 'nightMarket' ? 'celeb.stallTip' : 'celeb.stageTip');
  else if (h.kind === 'spectacle') hint = tr('spec.' + h.ref + '.desc');
  else if (h.kind === 'easter') hint = tr('eg.tip');
  else if (h.kind === 'barn') hint = tr('tip.manage');
  else if (h.kind === 'trade') hint = tr('tip.trade');
  else if (h.kind === 'spot') hint = tr('tip.focusSpot');
  else if (h.kind === 'critter') hint = tr('tip.ecoCritter');
  else if (h.kind === 'adventure') hint = tr(h.ref === 'pane' ? 'adv.paneTip' : h.ref === 'open' ? 'adv.openTip' : 'adv.closeTip');
  else hint = tr('tip.inspect');
  tip.innerHTML = `${esc(h.label)}<small>${esc(hint)}</small>`;
  tip.style.opacity = '1';
  const r = tip.getBoundingClientRect();
  tip.style.left = clamp(x + 14 < innerWidth - r.width ? x + 14 : x - r.width - 12, 4, innerWidth - r.width - 4) + 'px';
  tip.style.top = clamp(y - r.height - 8 >= 4 ? y - r.height - 8 : y + 14, 4, innerHeight - r.height - 4) + 'px';
}

// ------------------------------------------------------------------ cards
let card = null;
let focusBeforeCard = null;
export function closeCard() {
  if (!card) return false;
  const restore = card.contains(document.activeElement);
  card.remove(); card = null;
  if (restore && focusBeforeCard?.isConnected) focusBeforeCard.focus({ preventScroll: true });
  return true;
}
function openCard(x, y, html, bind) {
  closeCard();
  focusBeforeCard = document.activeElement;
  card = document.createElement('div');
  card.className = 'card';
  card.setAttribute('role', 'dialog');
  card.innerHTML = `<button class="x" title="${tr('alm.closeTip')}">×</button>` + html;
  document.body.appendChild(card);
  const r = { width: card.offsetWidth, height: card.offsetHeight }; // unscaled (ignores the pop-in animation)
  card.style.left = clamp(x - r.width / 2, 6, innerWidth - r.width - 6) + 'px';
  card.style.top = Math.max(6, y - r.height - 14 > 6 ? y - r.height - 14 : Math.min(y + 14, innerHeight - r.height - 6)) + 'px';
  card.querySelector('.x').onclick = closeCard;
  card.querySelector('.x').focus({ preventScroll: true });
  bind && bind(card);
  card.addEventListener('pointerdown', (e) => e.stopPropagation());
}
function actBtn(id, title, desc, cost, enabled = true) {
  const ok = enabled && canAfford(cost);
  return `<button class="act" data-a="${id}" ${ok ? '' : 'disabled'}><div><b>${title}</b><span class="d">${desc}</span></div>${costHTML(cost)}</button>`;
}
function wire(el, map) {
  el.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => { S.lastInput = S.t; if (map[b.dataset.a]()) reopen(); }));
}
let lastOpen = null;
function reopen() { if (lastOpen) { const [x, y, h] = lastOpen; openFor(x, y, h); } }
// buy and sell offers shared by the merchant wagon and the Market Square card (prices come from world.js's one quote table)
const TRADE_KEYS = ['wood', 'stone', 'sellWood', 'sellStone'];
function tradeActs() {
  const lvl = projLvl('market');
  if (!lvl) return '';
  return TRADE_KEYS.filter((k) => !TRADE[k].req || lvl >= TRADE[k].req).map((k) => {
    const q = tradeQuote(k), have = q.sell ? (S.res[q.res] || 0) : S.res.gold;
    const label = q.sell ? tr('trade.' + k, { g: q.give.toLocaleString(), n: q.take }) : tr('trade.' + k, { n: q.give, g: q.take.toLocaleString() });
    return `<button class="act" data-a="t_${k}" ${have >= q.take ? '' : 'disabled'}><div><b>${label}</b></div></button>`;
  }).join('') + (lvl < 2 ? `<div class="sub">${tr('trade.sellLocked')}</div>` : '');
}
const tradeWires = () => Object.fromEntries(TRADE_KEYS.map((k) => ['t_' + k, () => { trade(k); return true; }]));
const followAct = () => `<button class="act" data-a="follow"><div><b>◎ ${tr('follow.card')}</b><span class="d">${tr('follow.card.d')}</span></div></button>`;
const stat = (k, v) => `<div class="stat"><span>${tr(k)}</span><b>${v}</b></div>`;
const sub = (s) => `<div class="sub">${s}</div>`;
const projName = projTitle;
const mmss = (sec) => { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
const NEXT = {
  archer: [null, null, [13, 0.95], [20, 0.8], [28, 0.72], [38, 0.65]],
  mage: [null, null, [28, 2.6], [42, 3], [58, 2.5], [78, 2.2]],
};

// The places of the kingdom that are parts of the machine: clicking one opens the Task Manager on that place.
// The older cards (hire workers, projects, the cart) stay one click away from the place's panel (openLedgerCard).
const LEDGER_HIT = { cpu: { kind: 'farm', ref: 'mill', label: 'Windmill' }, gpu: { kind: 'vital', ref: 'gpu', label: 'Forge' }, ram: { kind: 'farm', ref: 'granary', label: 'Granary' },
  disk: { kind: 'quarry', ref: 'mine', label: 'Mine' }, sys: { kind: 'castle', ref: 'castle', label: 'Castle' } };
function openLedgerCard(place) { const h = LEDGER_HIT[place]; if (h) openFor(innerWidth / 2, innerHeight * 0.62, h, true); }
function openInHR(key) { hrSelect(key); showTab('hr'); }
export function showPlace(place, appKey = null) {
  closeCard();
  tab = 'tasks';
  if (!almanacOpen) toggleAlmanac(true); else { refreshAlmanac(); updateAlmanacLive(); }
  openPlace(place, appKey);
}

export function openFor(x, y, h, ledger = false) {
  lastOpen = [x, y, h];
  const k = h.kind, ref = h.ref;
  if (k === 'enemy') { closeCard(); return; }
  if (!ledger) { const pl = placeFor(k, ref); if (pl) { showPlace(pl); return; } }
  if (k === 'guest') {
    const g = greet(ref), id = KEEPS[ref], era = GUESTS.find((e) => e.k === ref).era;
    openCard(x, y, `<h3>${tr('g.' + ref)}</h3>${sub(`<span class="era">${tr('era.' + era)}</span> ${g.visits > 1 ? tr('gc.visit', { n: g.visits }) : tr('gc.first')}`)}
      <p class="gline">“${g.line}”</p>${sub(tr(g.first ? 'gc.keep' : 'gc.kept', { k: tr('k.' + id) }))}
      <div class="acts"><button class="act" data-a="locateKeep"><div><b>${tr('gc.locateKeep')}</b><span class="d">${tr('k.' + id)}</span></div></button>${followAct()}</div>`,
      (el) => wire(el, { locateKeep: () => { revealKeepsake(id); return false; }, follow: () => { startFollow('guest', null); return false; } }));
    if (g.first && almanacOpen && tab === 'guests') updateAlmanacLive();
    return;
  }
  if (k === 'keep') { openCard(x, y, `<h3>${tr('k.' + ref)}</h3>${sub(tr('kd.' + ref))}`); return; }
  // a machine reading: its name in words, and the key to its three states
  if (k === 'vital') {
    const canCart = ref === 'disk' && live.carts.length > 0;
    openCard(x, y, `<h3>${vitalLabel(ref)}</h3>${sub(tr('vt.' + ref + '.h'))}<p class="vkey">${tr('vt.' + ref + '.key').split(' · ').map((l) => `<span>${l}</span>`).join('')}</p>${canCart ? `<div class="acts"><button class="act" data-a="followCart"><div><b>◎ ${tr('card.quarry.followCart')}</b><span class="d">${tr('card.quarry.followCart.d')}</span></div></button></div>` : ''}`,
      canCart ? (el) => wire(el, { followCart: () => { calmForFocus(); followCart(); syncFocusUI(); return false; } }) : null);
    return;
  }
  if (k === 'cart') {
    openCard(x, y, `<h3>${tr('card.cart')}</h3>${sub(tr('card.cart.sub'))}
      ${stat('card.cart.load', tr(ref?.load ? 'card.cart.full' : 'card.cart.empty'))}
      <div class="acts">${followAct()}</div>`,
      (el) => wire(el, { follow: () => { startFollow('cart', ref); return false; } }));
    return;
  }
  if (k === 'statue') { openCard(x, y, `<h3>${h.label}</h3>${sub(tr('kd.' + KEEPS[ref]))}`); return; }
  if (k === 'villager' || k === 'guard') {
    const v = ref;
    say(v, chatterFor(v), 3.6, true);
    if (v.job) {
      // a working citizen: their trade, the app they stand for and a way to open their file
      const g = roster.byKey.get(v.job.key), live_ = g && !g.sim && roster.live;
      openCard(x, y, `<h3>${esc(nameOf(v.ni))}</h3>${sub(esc(tr('hr.card.line', { job: tr('arch.' + v.job.arch), app: appLabel(v.job) })))}
        ${sub(esc(tr('arch.' + v.job.arch + '.d')))}
        ${g ? stat('hr.feeling', esc(tr('hr.mood.' + jobMood(g)))) + (live_ ? stat('hr.col.cpu', g.cpu + '%') + stat('hr.col.ram', Math.round(g.mem) + ' MB') : '') : ''}
        <div class="acts"><button class="act" data-a="file"><div><b>${esc(tr('hr.card.open'))}</b><span class="d">${esc(live_ ? tr('hr.live') : tr('hr.sim'))}</span></div></button>${followAct()}</div>`,
        (el) => wire(el, { file: () => { closeCard(); hrSelect(v.job.key); showTab('hr'); if (!almanacOpen) toggleAlmanac(true); return false; }, follow: () => { startFollow(k, v); return false; } }));
      return;
    }
    const role = v.elder ? 'elder' : v.child ? 'child' : v.role;
    openCard(x, y, `<h3>${nameOf(v.ni)}</h3>${sub(tr('role.' + role))}<div class="acts">${followAct()}</div>`,
      (el) => wire(el, { follow: () => { startFollow(k, v); return false; } }));
    return;
  }
  if (k === 'tower') {
    const tw = ref;
    if (!tw.type) {
      openCard(x, y, `<h3>${tr('card.towerPlot')}</h3>${sub(tr('card.towerPlot.sub'))}<div class="acts">
        ${actBtn('archer', tr('card.archer'), tr('card.archer.d'), COSTS.archer[0])}
        ${actBtn('mage', tr('card.mage'), tr('card.mage.d'), COSTS.mage[0])}</div>`,
        (el) => wire(el, { archer: () => act('tower', Object.assign(tw, { newType: 'archer' })), mage: () => act('tower', Object.assign(tw, { newType: 'mage' })) }));
    } else {
      const st = towerStats(tw);
      const next = COSTS[tw.type][tw.lvl];
      const n = next && NEXT[tw.type][tw.lvl + 1];
      const nst = n ? (tw.type === 'archer' ? `${tr('card.dmg')} ${n[0]} · ${n[1]}s` : `${tr('card.dmg')} ${n[0]} · ${tr('card.splash')} ${n[1]}`) : '';
      openCard(x, y, `<h3>${tr('card.towerLv', { type: tr('lbl.' + tw.type), n: tw.lvl })}</h3>
        ${stat('card.dmg', st.dmg)}${stat('card.reload', st.cd + 's')}${stat('card.range', st.range)}
        <div class="acts">${next ? actBtn('up', tr('card.upTo', { n: tw.lvl + 1 }), nst, next) : sub(tr('card.maxed'))}</div>`,
        (el) => wire(el, { up: () => act('tower', tw) }));
    }
    return;
  }
  if (k === 'house') {
    const hs = ref;
    const c = COSTS.house[hs.lvl];
    const g = (l) => (0.18 * l).toFixed(2);
    const upgrade = c ? actBtn('b', tr(hs.lvl ? 'card.improve' : 'card.build'), hs.lvl ? tr('card.taxTo', { g: g(hs.lvl + 1) }) : tr('card.tax', { g: g(1) }), c) : sub(tr('card.home'));
    const home = homeOf(hs);
    if (!home) {
      // a home improved before the Task Manager: nobody lives there yet, but it still pays its tax
      openCard(x, y, `<h3>${tr('tm.house.vacant')}</h3>${sub(tr('tm.house.vacant.d'))}${sub(tr('card.cottage.sub', { g: g(hs.lvl) }))}
        <div class="acts"><button class="act" data-a="tm"><div><b>${tr('tm.house.open')}</b></div></button>${upgrade}</div>`,
        (el) => wire(el, { tm: () => { showPlace('cpu'); return false; }, b: () => act('house', hs) }));
      return;
    }
    // a pinned app's house: its live status and the next useful actions
    const key = home.pin.key, name = home.pin.app, other = home.pin.metric === 'ram' ? 'cpu' : 'ram';
    const live_ = (hm) => hm.state === 'on'
      ? stat('hr.col.cpu', `${hm.cpu >= 10 ? Math.round(hm.cpu) : hm.cpu.toFixed(1)}%`) + stat('hr.col.ram', hm.mem >= 1024 ? (hm.mem / 1024).toFixed(1) + ' GB' : Math.round(hm.mem) + ' MB') + stat('tm.app.procs', hm.g.n)
      : sub(esc(hm.state === 'off' ? tr('tm.house.off.d') : tr('tm.house.unknown', { app: name })));
    const stateTxt = (hm) => tr('tm.house.state.' + (hm.state === 'on' ? 'on' : hm.state === 'off' ? 'off' : 'sim'));
    openCard(x, y, `<h3>${esc(name)}</h3>${sub(`<span id="hcState">${esc(tr('tm.house.sub', { state: stateTxt(home) }))}</span>`)}
      <div id="hcLive">${live_(home)}</div>
      <div class="acts">
        <button class="act" data-a="switch" ${home.state === 'on' ? '' : 'disabled'}><div><b>${tr('tm.act.switch')}</b><span class="d">${tr('tm.act.switch.d')}</span></div></button>
        <button class="act" data-a="track"><div><b>${tr('tm.track', { m: tr('tm.house.' + home.pin.metric) })}</b><span class="d">${tr('tm.track.d', { m: tr('tm.house.' + other).toLowerCase() })}</span></div></button>
        <button class="act" data-a="tm"><div><b>${tr('tm.house.open')}</b></div></button>
        <button class="act" data-a="unpin"><div><b>${tr('tm.act.unpin')}</b><span class="d">${tr('tm.act.unpin.d')}</span></div></button>
        ${upgrade}</div><div class="sub" id="hcMsg" role="status" aria-live="polite"></div>`,
      (el) => {
        wire(el, {
          switch: () => { el.querySelector('#hcMsg').textContent = tr('tm.sw.busy'); switchToApp(key).then((r) => { const m = el.querySelector('#hcMsg'); if (m) m.textContent = r.text; }); return false; },
          track: () => { setMetric(key, other); return true; },
          tm: () => { showPlace(home.pin.metric === 'ram' ? 'ram' : 'cpu', key); return false; },
          unpin: () => { unpinApp(key); closeCard(); return false; },
          b: () => act('house', hs),
        });
        // the card is live: the app's numbers follow while it stays open
        const timer = setInterval(() => {
          if (!el.isConnected) { clearInterval(timer); return; }
          const hm = homeOf(hs);
          if (!hm || hm.pin.key !== key) { clearInterval(timer); closeCard(); return; }
          const L = el.querySelector('#hcLive'), S_ = el.querySelector('#hcState'), sw = el.querySelector('[data-a="switch"]');
          if (L) L.innerHTML = live_(hm);
          if (S_) S_.textContent = tr('tm.house.sub', { state: stateTxt(hm) });
          if (sw) sw.disabled = hm.state !== 'on';
        }, 1000);
      });
    return;
  }
  if (k === 'farm' || k === 'lumber' || k === 'quarry') {
    const lvl = S.econ[k];
    const c = lvl < B.workers ? COSTS[k](lvl + 1) : null;
    const spotId = k === 'farm' ? 'pasture' : null;
    const canCart = k === 'quarry' && live.carts.length > 0;
    openCard(x, y, `<h3>${tr('card.' + k)}</h3>${sub(tr('card.' + k + '.sub', { n: lvl }))}<div class="acts">${c ? actBtn('h', tr('card.' + k + '.hire'), tr('card.workers', { a: lvl, b: lvl + 1 }), c) : sub(tr('card.staffed'))}
      ${spotId ? `<button class="act" data-a="inspect"><div><b>${tr('focus.inspectBtn')}</b><span class="d">${tr('focus.' + spotId)}</span></div></button>` : ''}
      ${canCart ? `<button class="act" data-a="followCart"><div><b>◎ ${tr('card.quarry.followCart')}</b><span class="d">${tr('card.quarry.followCart.d')}</span></div></button>` : ''}</div>`,
      (el) => wire(el, { h: () => act(k, null), inspect: () => { closeCard(); if (spotId) toggleFocusUI(spotId); return false; }, followCart: () => { calmForFocus(); followCart(); syncFocusUI(); return false; } }));
    return;
  }
  if (k === 'gate') {
    const c = COSTS.gate[S.gate.lvl];
    openCard(x, y, `<h3>${tr('card.gate', { n: S.gate.lvl })}</h3>${stat('card.integrity', `${Math.ceil(S.gate.hp)} / ${S.gate.max}`)}
      <div class="sub" style="margin-top:6px">${tr('card.gate.sub')}</div>
      <div class="acts">${c ? actBtn('g', tr(S.gate.lvl === 1 ? 'card.gate.stone' : 'card.gate.iron'), tr('card.integrityTo', { n: gateMax(S.gate.lvl + 1) }), c) : sub(tr('card.gate.max'))}
      ${S.guards < B.guards ? actBtn('r', tr('card.hireGuard'), tr('card.guards', { a: S.guards, b: S.guards + 1 }), COSTS.guard(S.guards)) : ''}
      <button class="act" data-a="inspect"><div><b>${tr('focus.inspectBtn')}</b><span class="d">${tr('focus.gate')}</span></div></button></div>`,
      (el) => wire(el, { g: () => act('gate'), r: () => act('guard'), inspect: () => { closeCard(); toggleFocusUI('gate'); return false; } }));
    return;
  }
  if (k === 'castle') {
    openCard(x, y, `<h3>${tr('card.castle')}</h3>${sub(tr('card.castle.sub'))}
      ${stat('card.core', `${Math.ceil(S.core.hp)} / ${S.core.max}`)}${stat('card.guardsN', `${S.guards} / ${B.guards}`)}
      <div class="acts">${S.guards < B.guards ? actBtn('r', tr('card.hireGuard'), tr('card.guards.d'), COSTS.guard(S.guards)) : ''}
      <button class="act" data-a="p"><div><b>${tr('card.projects')}</b><span class="d">${tr('card.projects.d')}</span></div></button>
      <button class="act" data-a="inspect"><div><b>${tr('focus.inspectBtn')}</b><span class="d">${tr('focus.keep')}</span></div></button></div>`,
      (el) => wire(el, { r: () => act('guard'), p: () => { closeCard(); tab = 'projects'; toggleAlmanac(true); refreshAlmanac(); updateAlmanacLive(); }, inspect: () => { closeCard(); toggleFocusUI('keep'); return false; } }));
    return;
  }
  if (k === 'trade') {
    // the passing merchant's wagon: the same buy and sell offers as the Market Square, right where the player is looking
    openCard(x, y, `<h3>${tr('trade.title')}</h3>${sub(tr(projLvl('market') ? 'trade.sub' : 'trade.none'))}<div class="acts">${tradeActs()}
      ${projLvl('market') ? '' : `<button class="act" data-a="plan"><div><b>${tr('trade.go')}</b><span class="d">${tr('trade.go.d')}</span></div></button>`}</div>`,
      (el) => wire(el, { ...tradeWires(), plan: () => { closeCard(); tab = 'projects'; toggleAlmanac(true); showTab('projects'); return false; } }));
    return;
  }
  if (k === 'project') {
    const pj = projDef(ref), lvl = projLvl(ref), c = projCost(pj);
    const building = S.build && S.build.k === ref;
    const status = building ? tr('pj.building', { p: Math.floor(100 * S.build.t / S.build.total), t: mmss(S.build.total - S.build.t) })
      : lvl >= projMax(pj) ? tr('pj.done') : S.build ? tr('pj.busy', { name: projName(S.build.k, projLvl(S.build.k) + 1) }) : '';
    const spotMap = { fountain: 'plaza', gardens: 'pond', market: 'market', amphitheater: 'market', observatory: 'gate', bell: 'market' };
    const spotId = spotMap[ref] || null;
    openCard(x, y, `<h3>${projName(ref, building || !lvl ? lvl + 1 : lvl)}</h3>${sub(tr('projd.' + ref))}
      <div class="sub"><b>${tr('pj.perk')}</b> ${projPerk(ref, Math.min(projMax(pj), lvl + (building || lvl < projMax(pj) ? 1 : 0)))}</div>${status ? sub('<em>' + status + '</em>') : ''}
      <div class="acts">${ref === 'market' ? tradeActs() : ''}${c && !building ? actBtn('b', tr(lvl ? 'pj.upgrade' : 'pj.build'), tr('pj.time', { t: Math.round(pj.time[lvl] / 60) }), c, !S.build) : ''}
      ${c && !building && S.pin !== ref ? `<button class="act" data-a="pin"><div><b>${tr('pj.pin')}</b><span class="d">${tr('pj.pin.d')}</span></div></button>` : ''}
      ${spotId ? `<button class="act" data-a="inspect"><div><b>${tr('focus.inspectBtn')}</b><span class="d">${tr('focus.' + spotId)}</span></div></button>` : ''}</div>`,
      (el) => wire(el, { ...tradeWires(), b: () => startProject(ref), pin: () => { S.pin = ref; return true; }, inspect: () => { closeCard(); if (spotId) toggleFocusUI(spotId); return false; } }));
    return;
  }
  const mean = tr('mean.' + ref);
  openCard(x, y, `<h3>${h.label}</h3>${mean.startsWith('mean.') ? '' : sub(mean)}`);
}

const sv = (c) => PAL[c] || c;
function workIcon(k, cs) {
  const a = sv(cs[0]), b = sv(cs[1] || cs[0]), c = sv(cs[2] || cs[1] || cs[0]);
  const body = {
    lanterns: `<path d="M1 4 Q14 12 27 4" fill="none" stroke="var(--p-ink)" stroke-opacity=".5"/><ellipse cx="7" cy="9" rx="2.4" ry="3" fill="${a}"/><ellipse cx="14" cy="10.5" rx="2.4" ry="3" fill="${b}"/><ellipse cx="21" cy="9" rx="2.4" ry="3" fill="${c}"/>`,
    gardens: `<circle cx="6" cy="9" r="2.6" fill="${a}"/><circle cx="12" cy="8" r="2.6" fill="${b}"/><circle cx="18" cy="9" r="2.6" fill="${a}"/><circle cx="23" cy="7.5" r="2" fill="${c}"/><path d="M2 17H26M4 12V19M9 12V19M14 12V19M19 12V19M24 12V19" stroke="var(--p-wood)" stroke-width="1.4"/>`,
    kites: `<path d="M14 1L20 8L14 15L8 8Z" fill="${a}"/><path d="M14 1L8 8L14 15Z" fill="${b}"/><path d="M14 15 Q11 18 8 17 Q5 16 3 19" fill="none" stroke="var(--p-ink)" stroke-opacity=".5"/>`,
    road: `<rect x="1" y="6" width="26" height="10" rx="2" fill="${a}"/><g fill="${b}"><ellipse cx="5" cy="9" rx="2.5" ry="1.6"/><ellipse cx="11" cy="9" rx="2.5" ry="1.6"/><ellipse cx="17" cy="9" rx="2.5" ry="1.6"/><ellipse cx="23" cy="9" rx="2.5" ry="1.6"/><ellipse cx="8" cy="13" rx="2.5" ry="1.6"/><ellipse cx="14" cy="13" rx="2.5" ry="1.6"/><ellipse cx="20" cy="13" rx="2.5" ry="1.6"/></g>`,
    dress: `<path d="M5 2H13V17L9 14L5 17Z" fill="${a}" stroke="${b}"/><path d="M15 2H23V17L19 14L15 17Z" fill="${a}" stroke="${b}"/><circle cx="9" cy="8" r="1.6" fill="${b}"/><circle cx="19" cy="8" r="1.6" fill="${b}"/>`,
    moongate: `<circle cx="14" cy="10" r="6.5" fill="${b}" fill-opacity=".55"/><circle cx="14" cy="10" r="7.5" fill="none" stroke="var(--p-stone2)" stroke-width="2.6"/><circle cx="14" cy="2.5" r="1.4" fill="${a}"/><rect x="4" y="18" width="20" height="1.6" fill="var(--p-stone2)"/>`,
    waterway: `<ellipse cx="14" cy="13" rx="11" ry="4" fill="${b}" fill-opacity=".45"/><ellipse cx="9" cy="12" rx="3.2" ry="2.2" fill="${a}"/><ellipse cx="18.5" cy="13.5" rx="2.8" ry="2" fill="${c}"/><circle cx="9" cy="10.8" r="1" fill="#fff"/>`,
    archways: `<path d="M5 18V9A9 8 0 0 1 23 9V18" fill="none" stroke="${b}" stroke-width="2.6"/><path d="M8 18V10A6 5 0 0 1 20 10V18" fill="none" stroke="${a}" stroke-width="1.2"/><circle cx="14" cy="3" r="1.8" fill="${c}"/>`,
  }[k];
  return `<svg viewBox="0 0 28 20" width="34" height="24" aria-hidden="true">${body}</svg>`;
}
export function inspectWorld(h) {
  const subject = h.inspect;
  if (!subject) return;
  closeCard();
  focusWorldTarget({
    id: subject.id, label: h.label, holdFrame: true, lockedZoom: cam.zoom,
    anchor: () => subject.figure && Number.isFinite(h.ref?.x)
      ? [h.ref.x, h.ref.z, 0.6] : [subject.x, subject.z, 0.8],
  });
  syncFocusUI();
}

export function clickWorld(x, y, h) {
  S.lastInput = S.t;
  if (!h) { closeCard(); return; }
  if (h.kind === 'enemy') { smite(h.ref); closeCard(); return; }
  if (h.kind === 'animal') { petAnimal(h.ref); if (almanacOpen && tab === 'farm') updateAlmanacLive(); closeCard(); return; }
  if (h.kind === 'celeb') { interactCelebration(h.ref, x, y); closeCard(); return; }
  if (h.kind === 'spectacle') { interactSpectacle(h.ref, x, y); closeCard(); return; }
  if (h.kind === 'easter') { interactWonder(x, y); closeCard(); return; }
  if (h.kind === 'critter') { interactCritter(h); closeCard(); return; }
  if (h.kind === 'keepBeacon') { revealKeepsake(h.ref); return; }
  if (h.kind === 'spot') { closeCard(); toggleFocusUI(h.ref); return; }
  if (h.kind === 'barn') { closeCard(); tab = 'farm'; toggleAlmanac(true); showTab('farm'); return; }
  if (h.kind === 'province' && h.ref[0] === 'igloo') {
    const [, wx, wz] = h.ref;
    closeCard();
    focusWorldTarget({
      id: 'prov:igloo', label: tr('prop.igloo'), desc: tr('focus.igloo.d'),
      anchor: () => [wx, wz, 0.85], alive: () => location() === 'tundra',
      zoom: 2.65, half: [2.2, 1.65], rise: 2.15,
    });
    syncFocusUI();
    return;
  }
  if (h.kind === 'lens') { closeCard(); tab = 'chronicle'; toggleAlmanac(true); showTab('chronicle'); return; }
  // the expedition: its badge, interactive split-screen controls, or the party on the road
  if (h.kind === 'adventure') {
    const r = String(h.ref || '');
    if (r === 'open') toggleFollow(true);
    else if (r === 'close') toggleFollow(false);
    else if (r === 'journal') { closeCard(); tab = 'journal'; toggleAlmanac(true); showTab('journal'); return; }
    else if (r === 'aid') castSupportAid();
    else if (r.startsWith('choice:')) pickChoice(+r.split(':')[1]);
    else if (r.startsWith('hero:')) tapHero(+r.split(':')[1]);
    if (almanacOpen && tab === 'journal') updateAlmanacLive();
    closeCard();
    return;
  }
  if (h.kind === 'info' && h.ref === 'companion') {   // a tap on the Atelier companion: its name and a line about it
    const id = equipped('companion');
    openCard(x, y, `<h3>${tr('cos.companion.' + id)}</h3>${sub(tr('cos.companion.' + id + '.d'))}`);
    return;
  }
  if (h.ref === 'expedition') { toggleFollow(true); closeCard(); return; }
  if (h.kind === 'work') { closeCard(); tab = 'projects'; toggleAlmanac(true); showTab('projects'); return; }
  openFor(x, y, h);
}

// ------------------------------------------------------------------ almanac
let almanacOpen = false, tab = 'tasks';
let pendingRevealKeep = null;
const TABS = ['tasks', 'kingdom', 'farm', 'hr', 'projects', 'atelier', 'realms', 'guests', 'journal', 'chronicle', 'signals', 'settings'];
let atelierGrp = 'arch', atelierSlot = 'buildingStyle';
let carvePick = null, album = null, albumAt = 0;
const mobURL = new Map();
function mobSrc(kind, seen) {
  const key = kind + (seen ? 1 : 0) + themeId;
  if (mobURL.has(key)) return mobURL.get(key);
  const c0 = document.createElement('canvas'); c0.width = c0.height = 160;
  const g = c0.getContext('2d'), b = MOB_BASE[kind] || { size: 1 };
  drawEnemy(g, 80, 140, 90 / b.size, { kind, size: b.size, facing: 1, phase: 1, hit: 0, rank: 0, alt: 0, seed: 1, x: 0, hp: 1, max: 1 }, 0.5);
  // trim to the drawn pixels (skipping the faint shadow) so every mob fills its tile
  const px = g.getImageData(0, 0, 160, 160).data; let x0 = 160, y0 = 160, x1 = 0, y1 = 0;
  for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) if (px[(y * 160 + x) * 4 + 3] > 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const c = document.createElement('canvas'), w = Math.max(1, x1 - x0 + 4), h = Math.max(1, y1 - y0 + 4); c.width = w; c.height = h;
  const g2 = c.getContext('2d'); g2.drawImage(c0, x0 - 2, y0 - 2, w, h, 0, 0, w, h);
  if (!seen) { g2.globalCompositeOperation = 'source-in'; g2.fillStyle = 'rgba(70,55,79,0.55)'; g2.fillRect(0, 0, w, h); }
  const url = c.toDataURL(); mobURL.set(key, url); return url;
}
const portraitURL = new Map();
function portraitSrc(k, mode) { const key = k + mode + themeId; if (!portraitURL.has(key)) portraitURL.set(key, portrait(k, mode).c.toDataURL()); return portraitURL.get(key); }
function loadAlbum() {
  if (location.protocol === 'file:') { album = []; return; }
  albumAt = Date.now();
  fetch('/api/album', { cache: 'no-store' }).then((r) => r.json()).then((a) => { album = Array.isArray(a) ? a.reverse() : []; if (almanacOpen && tab === 'guests') updateAlmanacLive(); }).catch(() => {});
}
setAlbumHook(loadAlbum);
let chronRange = 0, chronHour = null, chronBin = null;
const SIGS = [
  { k: 'cpu', col: 'coral', m: () => tr('sig.cpu') + tr(tele.slow.cpu > 0.55 ? 'sig.cpu.hi' : 'sig.cpu.lo') },
  { k: 'gpu', col: 'lavender', m: () => tr('sig.gpu') + tr(tele.slow.gpu > 0.5 ? 'sig.gpu.hi' : 'sig.gpu.lo') },
  { k: 'ram', col: 'sage', m: () => tr('sig.ram', { n: Math.round(tele.s.ram * 12) }) + tr(tele.slow.ram > 0.78 ? 'sig.ram.hi' : 'sig.ram.lo') },
  { k: 'disk', col: 'peach', m: () => tr('sig.disk', { n: live.carts.length }) + tr(tele.slow.disk > 0.45 ? 'sig.disk.hi' : 'sig.disk.lo') },
  { k: 'net', col: 'teal', m: () => tr('sig.net', { n: live.birds.length, b: fmtBytes(tele.netBps) }) },
  { k: 'procs', col: 'gold', m: () => tr('sig.procs', { n: live.villagers.filter((v) => v.role === 'townsfolk' && v.visible).length }) },
];
const SET_COL = { crown: 'gold', wild: 'sage', deep: 'peach', star: 'lavender' };
const edgeIcon = (x, y, w, h) => `<svg width="22" height="16"><rect x="1" y="1" width="20" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-opacity=".45"/><rect class="e" x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/></svg>`;
export function setTheme(id) {
  applyTheme(id);
  try { localStorage.setItem('coreDefender.theme', id); } catch (_) {}
  clearSprites(); invalidateStatic();
}
// a new language rebuilds the panel and re-labels the static HUD
onLang(() => {
  applyStatic();
  live.toasts.length = 0;
  const el = $('almanac');
  const change = el.contains(document.activeElement) && document.activeElement.matches('[data-lang]');
  el.innerHTML = '';
  if (almanacOpen) {
    buildAlmanac(); refreshAlmanac(); updateAlmanacLive(); placeAlmanac(stripRect, stripEdge);
    if (change) el.querySelector(`[data-lang="${lang}"]`).focus({ preventScroll: true });
  }
  closeCard();
  syncArrangeUI();
  syncFocusUI();
  syncCamHUD();
  updateHUD();
});
function buildAlmanac() {
  const el = $('almanac');
  const scen = Object.keys(SCENARIOS).map((k) => `<button data-sc="${k}">${scenName(k)}</button>`).join('');
  const themes = Object.entries(THEMES).map(([k, v]) => `<button class="theme" data-theme="${k}"><span class="sw">${v.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span><b>${tr('theme.' + k)}</b><small></small></button>`).join('');
  const langs = Object.entries(LANGS).map(([k, v]) => `<button data-lang="${k}" lang="${k}">${v}</button>`).join('');
  const tg = (id, k) => `<button class="tog" id="${id}"><i></i><span>${tr(k)}</span></button>`;
  el.innerHTML = `<nav class="alm-nav">
    <div class="alm-title"><b>${tr('alm.title')}</b><small id="almSub"></small></div>
    <div class="tabs">${TABS.map((k) => `<button data-tab="${k}" aria-controls="pane-${k}">${tr('tab.' + k)}</button>`).join('')}</div>
    <button class="x" id="almX" aria-label="${tr('alm.closeTip')}" title="${tr('alm.closeTip')}">×</button>
  </nav>
  <section class="pane" data-pane="tasks">${tasksPane()}</section>
  <section class="pane" data-pane="kingdom">
    <div><div class="sec">${tr('alm.chronicle')}</div><div class="stats" id="stats"></div></div>
    <div><div class="sec" id="seasonHead"></div><div class="scen" id="seasonNote"></div>
      <div id="festBox"></div></div>
    <div><div class="sec">${tr('alm.play')}</div>
      ${tg('stewardBtn', 'alm.steward')}${tg('stewardPlusBtn', 'alm.stewardPlus')}${tg('soundBtn', 'alm.sound')}${tg('speedBtn', 'alm.speed')}
      <div class="scen">${tr('alm.stewardNote')}</div></div>
    <div class="wide"><div class="sec">${tr('celeb.title')}</div><div class="scen">${tr('celeb.note')}</div><div id="celebBox"></div></div>
    <div class="wide"><div class="sec">${tr('spec.title')}</div><div class="scen">${tr('spec.desc')}</div><div id="specBox"></div>
      <div class="sec" style="margin-top:10px">${tr('spec.charmTitle')}</div><div class="scen">${tr('spec.charmDesc')}</div><div id="charmBox"></div></div>
  </section>
  <section class="pane" data-pane="farm">
    <div class="wide"><div class="sec">${tr('farm.title')}</div><div class="scen">${tr('farm.note')}</div></div>
    <div class="wide"><div class="sec">${tr('farm.crops')}</div><div id="farmCrops"></div></div>
    <div class="wide"><div class="sec">${tr('farm.barn')}</div><div id="farmBarn"></div></div>
    <div class="wide"><div class="sec">${tr('farm.herd')} <small class="cnt" id="farmHerdCnt"></small></div><div id="farmHerd"></div></div>
  </section>
  <section class="pane" data-pane="hr">${hrPane()}</section>
  <section class="pane" data-pane="projects">
    <div class="wide"><div class="phead"><span class="scen" id="projHead"></span><span class="trade" id="tradeBox"></span></div><div class="pgrid" id="pgrid"></div></div>
    <div class="wide works"><h2 class="sec">${tr('wk.title')} <small class="cnt" id="wkCnt"></small></h2><p class="scen">${tr('wk.note')}</p><div class="pgrid" id="worksGrid"></div></div>
    <div class="wide commissions"><h2 class="sec">${tr('decor.title')}</h2><p class="scen">${tr('decor.note')}</p><div class="pgrid" id="decorGrid"></div><div id="beaconBox"></div></div>
  </section>
  <section class="pane" data-pane="atelier">
    <div class="wide"><div class="phead"><h2 class="sec" style="margin:0;border:0;padding:0">${tr('cos.title')} <small class="cnt" id="cosCnt"></small></h2><button class="mini go" data-do="arrange">${tr('lay.title')}</button></div><p class="scen" style="margin:4px 0 8px">${tr('cos.note')}</p><div class="seg at-grps" id="atGrps"></div><div class="seg at-slots" id="atSlots"></div><div class="pgrid at-grid" id="atGrid"></div></div>
  </section>
  <section class="pane" data-pane="realms">
    <div class="wide"><div class="sec">${tr('rl.places')}</div><div class="pgrid" id="rlPlaces"></div><div class="scen">${tr('rl.placesNote')}</div></div>
    <div class="wide"><div class="sec">${tr('rl.packs')} <small class="cnt" id="rlCnt"></small></div><div class="pgrid" id="rlPacks"></div>
      ${tg('driftTog', 'rl.drift')}<div class="scen">${tr('rl.packsNote')}</div></div>
  </section>
  <section class="pane" data-pane="guests">
    <div class="wide"><div class="sec">${tr('gb.visitors')} <small class="cnt" id="gbCnt"></small></div><div class="ggrid" id="gbGrid"></div><div class="scen" id="gbEra"></div></div>
    <div><div class="sec">${tr('gb.keeps')}</div><div class="sights" id="gbKeeps"></div><div class="scen">${tr('gb.keepNote')}</div>
      <div class="sec">${tr('gb.statues')}</div><div id="gbStat"></div></div>
    <div><div class="sec">${tr('gb.heraldry')}</div>
      <label class="fld"><span>${tr('gb.name')}</span><input id="realmIn" maxlength="28" spellcheck="false" placeholder="${tr('gb.namePh')}"></label>
      <div class="sub2">${tr('gb.banner')}</div><div class="swatches" id="gbCols"></div>
      <div class="sub2">${tr('gb.emblem')}</div><div class="emblems" id="gbEm"></div><div class="scen" id="gbEmNote"></div></div>
    <div class="wide2"><div class="sec">${tr('gb.album')} <button class="mini go" data-do="snap">${tr('gb.snap')}</button></div><div class="album" id="gbAlbum"></div><div class="scen">${tr('gb.albumNote')}</div></div>
    <div><div class="sec">${tr('gb.letters')}</div><div class="letters" id="gbLetters"></div></div>
  </section>
  <section class="pane" data-pane="journal">
    <div class="wide"><div class="phead"><h2 class="sec" style="margin:0;border:0;padding:0">${tr('alm.expedition')} <small class="cnt" id="advMeta"></small></h2></div><div id="expBox"></div></div>
    <div class="wide"><div class="sec">${tr('adv.tabParty')}</div><div class="pgrid adv-party" id="advParty"></div></div>
    <div class="wide"><div class="sec">${tr('adv.tabDisc')} <small class="cnt" id="advDiscCnt"></small></div><div class="scen" style="margin-bottom:6px">${tr('adv.atelierNote')}</div><div class="pgrid adv-discs" id="advDiscs"></div></div>
    <div class="wide"><div class="sec">${tr('adv.tabChronicle')}</div><div id="advHist"></div></div>
    <div class="wide2"><div class="sec">${tr('alm.relics')} <small class="cnt" id="relicCnt"></small></div><div class="relics" id="relics"></div></div>
    <div><div class="sec">${tr('alm.sights')}</div><div class="sights" id="sights"></div>
      <div class="sec" style="margin-top:8px">${tr('alm.creatures')}</div><div class="sights" id="creatures"></div><div class="scen" id="sightsNote"></div>
      <div class="sec" style="margin-top:8px">${tr('wonder.sightings')}</div><div class="sights" id="wondersSeen"></div>
      <div class="sec" style="margin-top:8px">${tr('spec.title')}</div><div class="sights" id="specsSeen"></div></div>
  </section>
  <section class="pane" data-pane="chronicle">
    <header class="wide chron-head"><h2 class="sec">${tr('alm.chronicleTitle')}</h2><span class="chron-badge">${tr('ch.windowBadge')}</span></header>
    <div class="chron-side"><h3 class="sec">${tr('ch.record')}</h3><div class="seg" id="chronRange" aria-label="${tr('ch.range')}"></div>
      <p class="scen">${tr('ch.gaps')}</p><div id="tline"></div><div class="event-axis" id="eventAxis"></div><div class="story" id="story"></div></div>
    <div class="chron-side"><div class="phead"><h3 class="sec">${tr('ch.events')}</h3><button class="mini" data-do="bin:all" id="clearBin" hidden>${tr('ch.allEvents')}</button></div><div id="eventLog"></div></div>
  </section>
  <section class="pane" data-pane="signals">
    <div class="wide"><div class="sec">${tr('alm.machine')}</div><div class="sigs">${SIGS.map((s) => `<div class="sig"><span class="n">${s.k.toUpperCase()}</span><span class="bar"><b id="b_${s.k}" style="background:var(--p-${s.col})"></b></span><span class="v" id="v_${s.k}"></span><span class="m" id="m_${s.k}"></span></div>`).join('')}</div></div>
    <div><div class="sec">${tr('alm.source')}</div>
      <div class="seg" id="srcSeg"><button data-src="live">${tr('alm.live')}</button><button data-src="sim">${tr('alm.sim')}</button></div>
      <div class="scen" id="srcInfo"></div>
      <div id="simBox"><div class="seg" id="scSeg" style="margin-top:4px">${scen}</div><div class="scen" id="scDesc"></div><div id="custom"></div></div></div>
    <div><div class="sec">${tr('alm.fair')}</div><div class="note">${tr('alm.fairNote')}</div></div>
  </section>
  <section class="pane" data-pane="settings">
    <div><div class="sec">${tr('alm.language')}</div><div class="seg" id="langSeg">${langs}</div>
      <div class="sec" style="margin-top:13px">${tr('alm.artMode')}</div><div class="seg" id="artSeg"><button data-art="watercolor">${tr('art.watercolor')}</button><button data-art="classic">${tr('art.classic')}</button></div>
      <p class="scen" style="margin-top:5px">${tr('art.mode.d')}</p>
      </div>
    <div class="render-settings">
      <h3 class="sec" id="fpsHeading">${tr('alm.fps')}</h3>
      <div class="seg" id="fpsSeg" role="group" aria-labelledby="fpsHeading">${frameRates.map(fps => `<button data-fps="${fps}">${fps} FPS</button>`).join('')}</div>
      <h3 class="sec" id="performanceHeading">${tr('alm.performance')}</h3>
      <div class="seg" id="performanceSeg" role="group" aria-labelledby="performanceHeading" aria-describedby="performanceDesc">${performanceModes.map(mode => `<button data-performance="${mode}">${tr('performance.' + mode)}</button>`).join('')}</div>
      <p class="scen" id="performanceDesc"></p>
      <h3 class="sec" id="glowHeading" style="margin-top:13px">${tr('alm.glow')}</h3>
      <div class="sl" style="grid-template-columns:1fr 54px"><input type="range" id="glowIn" min="0" max="150" step="5" aria-labelledby="glowHeading" aria-describedby="glowDesc"><span id="glowV"></span></div>
      <p class="scen" id="glowDesc">${tr('alm.glow.d')}</p>
    </div>
    <div class="wide2"><div class="sec">${tr('alm.palette')}</div><div class="themes">${themes}</div>
      <div class="scen">${tr('alm.paletteNote')}</div></div>
    ${app.prefs ? `<div><div class="sec">${tr('alm.edge')}</div>
      <div class="seg edges" id="edgeSeg"><button data-edge="top" title="${tr('edge.top')}">${edgeIcon(2, 2, 18, 4)}</button><button data-edge="bottom" title="${tr('edge.bottom')}">${edgeIcon(2, 10, 18, 4)}</button><button data-edge="left" title="${tr('edge.left')}">${edgeIcon(2, 2, 5, 12)}</button><button data-edge="right" title="${tr('edge.right')}">${edgeIcon(15, 2, 5, 12)}</button></div>
      <div class="sl" style="margin-top:8px"><span>${tr('alm.size')}</span><input type="range" id="sizeIn" min="140" max="480" step="10"><span id="sizeV"></span></div>
      <div class="scen">${tr('alm.drag')}</div></div>
    <div><div class="sec">${tr('alm.behaviour')}</div>
      <div class="seg" id="modeSeg">${['reserve', 'float', 'normal'].map((m) => `<button data-mode="${m}">${tr('mode.' + m)}</button>`).join('')}</div>
      <div class="scen" id="modeDesc"></div></div>
    <div><div class="sec">${tr('alm.options')}</div>${tg('fsBtn', 'opt.fs')}${tg('quietBtn', 'opt.quiet')}${tg('tbBtn', 'opt.tb')}${tg('startupBtn', 'opt.startup')}
      <div class="links"><button class="link" id="deskBtn">${tr('alm.shortcut')}</button><button class="link warn" id="quitBtn">${tr('alm.quit')}</button></div></div>` : ''}
    <div><div class="sec">${tr('alm.insight')}</div>${tg('heraldBtn', 'opt.heralds')}${tg('lensTog', 'opt.lens')}<div class="scen">${tr('alm.insightNote')}</div></div>
    <div><div class="sec">${tr('alm.cost')}</div><div class="stats" id="cost"></div>
      <div class="links"><button class="link" id="exportSaveBtn">${tr('save.export')}</button><button class="link" id="importSaveBtn">${tr('save.import')}</button><button class="link" id="findSaveBtn">${tr('save.find')}</button></div>
      <div class="links"><button class="link warn" id="resetBtn">${tr('alm.reset')}</button></div></div>
  </section>`;
  $('almX').onclick = () => toggleAlmanac(false);
  $('driftTog').onclick = () => { setDrift(!driftOn()); $('driftTog').classList.toggle('on', driftOn()); };
  el.querySelectorAll('[data-pane]').forEach((pane) => { pane.id = 'pane-' + pane.dataset.pane; });
  wireHR($('pane-hr'));
  wireTasks($('pane-tasks'), { openHR: openInHR, legacy: openLedgerCard });
  $('realmIn').value = S.realm || '';
  $('realmIn').oninput = (e) => { S.realm = e.target.value.slice(0, 28); };
  $('realmIn').addEventListener('keydown', (e) => e.stopPropagation());
  el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; refreshAlmanac(); updateAlmanacLive(); }));
  el.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => setLang(b.dataset.lang)));
  el.querySelectorAll('[data-art]').forEach((b) => (b.onclick = () => { setArtMode(b.dataset.art); refreshAlmanac(); }));
  el.querySelectorAll('[data-src]').forEach((b) => (b.onclick = () => { setMode(b.dataset.src === 'live'); refreshAlmanac(); }));
  el.querySelectorAll('[data-sc]').forEach((b) => (b.onclick = () => { setMode(false); setScenario(b.dataset.sc); refreshAlmanac(); }));
  el.querySelectorAll('[data-theme]').forEach((b) => (b.onclick = () => { if (!themeOpen(b.dataset.theme)) return; setTheme(b.dataset.theme); refreshAlmanac(); }));
  $('stewardBtn').onclick = () => { S.steward = !S.steward; refreshAlmanac(); };
  $('stewardPlusBtn').onclick = () => { S.stewardPlus = !S.stewardPlus; refreshAlmanac(); };
  $('heraldBtn').onclick = () => { setHeralds(!heraldsOn()); refreshAlmanac(); };
  $('lensTog').onclick = () => { setLens(!lens.on); refreshAlmanac(); };
  $('soundBtn').onclick = () => { setSound(!audio.on); refreshAlmanac(); };
  $('speedBtn').onclick = () => { settings.speed = settings.speed === 1 ? 4 : 1; refreshAlmanac(); };
  const setRendering = (patch) => {
    if (app.prefs) app.set(patch);
    else {
      updateRenderSettings(patch);
      for (const [key, value] of Object.entries(patch)) localStorage.setItem('coreDefender.' + key, value);
    }
  };
  const showGlow = () => { $('glowIn').value = Math.round(fx.glow * 100); $('glowV').textContent = fx.glow <= 0 ? tr('alm.glowOff') : Math.round(fx.glow * 100) + '%'; };
  $('glowIn').oninput = (e) => { setGlow(+e.target.value / 100); showGlow(); };
  showGlow();
  el.querySelectorAll('[data-fps]').forEach((b) => (b.onclick = () => setRendering({ fps: +b.dataset.fps })));
  el.querySelectorAll('[data-performance]').forEach((b) => (b.onclick = () => setRendering({ performanceMode: b.dataset.performance })));
  if (app.prefs) {
    el.querySelectorAll('[data-edge]').forEach((b) => (b.onclick = () => { app.set({ edge: b.dataset.edge }); refreshAlmanac(); }));
    el.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { app.set({ mode: b.dataset.mode }); refreshAlmanac(); }));
    $('sizeIn').oninput = (e) => { app.set({ size: +e.target.value }); $('sizeV').textContent = e.target.value + ' px'; };
    const tog = (id, k) => ($(id).onclick = () => { app.set({ [k]: !app.prefs[k] }); refreshAlmanac(); });
    tog('fsBtn', 'hideFullscreen'); tog('quietBtn', 'quietHud'); tog('tbBtn', 'taskbar'); tog('startupBtn', 'startup');
    $('deskBtn').onclick = () => { app.op('desktopShortcut'); $('deskBtn').textContent = tr('alm.shortcutDone'); };
    $('quitBtn').onclick = () => { app.op('quit'); document.body.style.opacity = 0.4; };
  }
  $('exportSaveBtn').onclick = exportSave;
  $('importSaveBtn').onclick = chooseSave;
  $('findSaveBtn').onclick = () => offerLegacySave(true);
  $('resetBtn').onclick = () => { if (confirm(tr('alm.resetAsk'))) { resetSave(); location.reload(); } };
  // delegated buttons inside live-rendered panes
  // #almanac itself survives a language rebuild (only its innerHTML is replaced), so bind these listeners once —
  // otherwise EN → TH → EN stacks a second and third handler and one click buys three times
  if (!el._almWired) el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled) return;
    const [d, arg] = b.dataset.do.split(':');
    S.lastInput = S.t;
    if (d === 'build') startProject(arg);
    else if (d === 'pin') S.pin = S.pin === arg ? null : arg;
    else if (d === 'dest') { if (routeOpen(arg)) S.expDest = arg; }
    else if (d === 'exp') sendExpedition(arg || S.expDest || suggestDest());
    else if (d === 'advaid') castSupportAid();
    else if (d === 'advoutfit') { const [i, v] = arg.split('.'); customizeHero(+i, 'outfit', v); }
    else if (d === 'advhat') { const [i, v] = arg.split('.'); customizeHero(+i, 'hat', v); }
    else if (d === 'fest') holdFestival();
    else if (d === 'trade') trade(arg);
    else if (d === 'go') travel(arg);
    else if (d === 'settle') unlockLocation(arg);
    else if (d === 'rpopen') unlockPack(arg);
    else if (d === 'rpsum') summonPack(arg);
    else if (d === 'follow') toggleFollow(true);
    else if (d === 'celeb') startCelebration(arg);
    else if (d === 'spec') startSpectacle(arg);
    else if (d === 'charm') setSkyCharm(arg);
    else if (d === 'arrange') { toggleAlmanac(false); toggleArrangeUI(true); return; }
    else if (d === 'crop') { const [fi, cid] = arg.split('.'); selectCrop(+fi, cid); }
    else if (d === 'barnUp') upgradeBarn();
    else if (d === 'fup') buyFarmUpgrade(arg);
    else if (d === 'adopt') adoptAnimal(arg);
    else if (d === 'pet') { const a = ensureFarm().animals.find((x) => x.id === +arg); if (a) petAnimal(a); }
    else if (d === 'acoat') { const a = ensureFarm().animals.find((x) => x.id === +arg); if (a) customizeAnimal(a.id, 'coat', (a.coat || 0) + 1); }
    else if (d === 'aacc') { const a = ensureFarm().animals.find((x) => x.id === +arg); if (a) { const nx = ANIMAL_ACCS[(ANIMAL_ACCS.indexOf(a.acc || 'none') + 1) % ANIMAL_ACCS.length]; customizeAnimal(a.id, 'acc', nx); } }
    else if (d === 'arem') customizeAnimal(+arg, 'remove');
    else if (d === 'range') { chronRange = +arg; chronHour = chronBin = null; }
    else if (d === 'bin') { chronBin = arg === 'all' || +arg === chronBin ? null : +arg; chronHour = null; }
    else if (d === 'hour') chronHour = arg === 'all' || +arg === chronHour ? null : +arg;
    else if (d === 'decor') commission(arg);
    else if (d === 'work') startWork(arg);
    else if (d === 'wstyle') { const [k, i] = arg.split('.'); setStyle(k, +i); }
    else if (d === 'wshow') toggleShow(arg);
    else if (d === 'beacon') lightBeacon();
    else if (d === 'cosgrp') {
      atelierGrp = arg;
      const g = COSMETIC_GROUPS.find((x) => x.k === arg);
      if (g) atelierSlot = g.slots[0];
    }
    else if (d === 'cosslot') atelierSlot = arg;
    else if (d === 'cosprev') { const it = itemOf(arg); if (it) setPreview(it.slot, it.id); }
    else if (d === 'cosbuy') buyCosmetic(arg);
    else if (d === 'coseq') { const it = itemOf(arg); if (it) equipCosmetic(it.slot, it.id); }
    else if (d === 'coseqset') equipCollection(arg);
    else if (d === 'cosprevset') previewCollection(arg);
    else if (d === 'keep') {
      S.keepOff[arg] = !S.keepOff[arg];
      if (!S.keepOff[arg]) { pendingRevealKeep = arg; pingKeepsake(arg, { dur: 5.5, kind: 'locate', burstNow: true }); }
    }
    else if (d === 'locateKeep') { revealKeepsake(arg); return; }
    else if (d === 'bcol') S.banner.c = arg === 'auto' ? null : arg;
    else if (d === 'em') S.banner.e = S.banner.e === arg ? null : arg;
    else if (d === 'pick') carvePick = arg;
    else if (d === 'carve') {
      const c = statueCost();
      if (carvePick && canAfford(c) && S.statues.length < STATUE_MAX && !S.statues.includes(carvePick)) {
        S.res.gold -= c.gold; S.res.stone -= c.stone; S.statues.push(carvePick);
        live.toasts.push({ text: tr('t.statue', { who: tr('g.' + carvePick) }), kind: 'win', sub: '', t: 0, life: 4 });
        carvePick = null;
      }
    }
    else if (d === 'snap') requestPhoto('you');
    else if (d === 'star' || d === 'del') {
      const id = +arg, ph = (album || []).find((p) => p.id === id);
      if (ph) {
        if (d === 'del') album = album.filter((p) => p !== ph); else ph.star = !ph.star;
        fetch('/api/album', { method: d === 'del' ? 'DELETE' : 'PATCH', body: JSON.stringify({ id, star: ph.star }) }).catch(() => {});
      }
    }
    else if (d === 'photo') {
      const ph = (album || []).find((p) => p.id === +arg);
      if (ph) { const r = b.getBoundingClientRect(); openCard(r.left + r.width / 2, r.top, `<img class="bigph" src="${ph.img}" alt=""><div class="sub">${esc(captionOf(ph))}</div>`); }
    }
    updateAlmanacLive();
  });
  if (!el._almWired) el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el._almWired = true;
}
function refreshAlmanac() {
  const el = $('almanac');
  el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.tab === tab)));
  el.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('on', p.dataset.pane === tab));
  el.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.lang === lang)));
  el.querySelectorAll('[data-art]').forEach((b) => b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.art === artMode())));
  el.querySelectorAll('[data-dir]').forEach((b) => b.setAttribute('aria-pressed', b.classList.toggle('on', b.dataset.dir === DIR)));
  const live_ = tele.mode === 'live';
  el.querySelectorAll('#srcSeg button').forEach((b) => {
    b.classList.toggle('on', (b.dataset.src === 'live') === live_);
    if (b.dataset.src === 'live') b.disabled = !tele.liveAvailable;
  });
  $('srcInfo').innerHTML = tele.liveAvailable
    ? (live_ ? tr('alm.liveInfo') + (tele.probe === 'ok' ? '' : tr('alm.probe', { s: tele.probe })) : tr('alm.simInfo'))
    : tr('alm.noLive', { s: tele.liveStatus });
  $('simBox').style.display = live_ ? 'none' : '';
  el.querySelectorAll('#scSeg button').forEach((b) => b.classList.toggle('on', !live_ && b.dataset.sc === tele.scenario));
  $('scDesc').textContent = tr('sc.' + tele.scenario + '.d');
  $('stewardBtn').classList.toggle('on', S.steward);
  $('stewardPlusBtn').classList.toggle('on', !!S.stewardPlus);
  $('heraldBtn').classList.toggle('on', heraldsOn());
  $('lensTog').classList.toggle('on', lens.on);
  $('soundBtn').classList.toggle('on', audio.on);
  $('speedBtn').classList.toggle('on', settings.speed > 1);
  refreshRenderSettings();
  el.querySelectorAll('[data-theme]').forEach((b) => {
    const open = themeOpen(b.dataset.theme);
    b.classList.toggle('on', b.dataset.theme === themeId); b.classList.toggle('locked', !open); b.disabled = !open;
    b.title = open ? '' : themeReq(b.dataset.theme);
    const r = b.querySelector('small'); if (r) r.textContent = open ? '' : themeReq(b.dataset.theme);
  });
  if (app.prefs) {
    const P = app.prefs;
    el.querySelectorAll('#edgeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.edge === P.edge));
    el.querySelectorAll('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === P.mode));
    $('modeDesc').textContent = tr('mode.' + P.mode + '.d');
    $('sizeIn').value = P.size; $('sizeV').textContent = P.size + ' px';
    $('fsBtn').classList.toggle('on', P.hideFullscreen); $('quietBtn').classList.toggle('on', P.quietHud);
    $('tbBtn').classList.toggle('on', P.taskbar); $('startupBtn').classList.toggle('on', P.startup);
  }
  const cu = $('custom');
  if (!live_ && tele.scenario === 'custom') {
    if (!cu.childElementCount) {
      cu.innerHTML = ['cpu', 'gpu', 'ram', 'disk', 'net'].map((k) => `<div class="sl"><span>${k.toUpperCase()}</span><input type="range" min="0" max="100" value="${Math.round(tele.custom[k] * 100)}" data-k="${k}"><span id="cv_${k}">${Math.round(tele.custom[k] * 100)}%</span></div>`).join('');
      cu.querySelectorAll('input').forEach((i) => (i.oninput = () => { tele.custom[i.dataset.k] = i.value / 100; $('cv_' + i.dataset.k).textContent = i.value + '%'; }));
    }
  } else cu.innerHTML = '';
}
// only rewrite a block when its content actually changed (keeps hover and focus steady)
function setHTML(id, html) {
  const el = $(id);
  if (!el || el._h === html) return;
  const restore = el.contains(document.activeElement) ? document.activeElement.dataset.do : null;
  el._h = html; el.innerHTML = html;
  if (restore) el.querySelector(`[data-do="${CSS.escape(restore)}"]:not(:disabled)`)?.focus({ preventScroll: true });
}
const costLine = (c) => costHTML(c);
function updateAlmanacLive() {
  hrOpen(tab === 'hr');
  if (tab === 'hr') updateHR();
  if (tab === 'tasks') { tasksOpen(true); updateTasks(); }   // the roster pace has one owner: fast on the HR and Task Manager tabs
  $('almSub').textContent = (S.realm ? S.realm + ' · ' : '') + tr('alm.day', { rank: rankName(), n: Math.floor(S.t / S.dayLen) + 1 });
  const row = (k, v) => `<div><span>${tr(k)}</span><b>${v}</b></div>`;
  if (tab === 'signals') for (const s of SIGS) {
    let v, txt;
    if (s.k === 'procs') { v = clamp((tele.s.procs - 100) / 400); txt = tele.avail.procs ? Math.round(tele.raw.procs) : 'n/a'; }
    else { v = tele.s[s.k]; txt = tele.avail[s.k] ? Math.round(v * 100) + '%' : 'n/a'; if (s.k === 'net') txt = tele.avail.net ? fmtBytes(tele.netBps) : 'n/a'; }
    $('b_' + s.k).style.width = (v * 100).toFixed(0) + '%';
    $('v_' + s.k).textContent = txt;
    $('m_' + s.k).innerHTML = s.m();
  }
  if (tab === 'kingdom') {
    const r = rates();
    setHTML('stats', row('st.waves', S.wave) + row('st.kills', S.stats.kills) + row('st.gold', Math.round(r.gold * 60)) + row('st.wood', Math.round(r.wood * 60))
      + row('st.stone', Math.round(r.stone * 60)) + row('st.built', S.stats.built || 0) + row('st.relics', `${relicCount()} / 12`) + row('st.fests', (S.festN || 0) + (S.celeb?.total || 0)));
    const sn = season();
    setHTML('seasonHead', `${tr('season.' + sn)} <small class="cnt">${tr('alm.seasonDay', { n: seasonDay(), m: SEASON_DAYS })}</small>`);
    setHTML('seasonNote', tr('season.' + sn + '.d'));
    const seaFest = S.fest && S.t < S.fest.until;
    const actCeleb = activeCelebration();
    const fest = seaFest
      ? `<div class="note"><b>${tr('fest.' + S.fest.season)}</b> · ${tr('alm.festOn', { t: mmss(S.fest.until - S.t) })}</div>`
      : `<div class="sec" style="margin-top:8px">${tr('alm.festival')}</div><div class="scen">${tr('alm.festNote', { name: tr('fest.' + sn) })}</div>
        <button class="act" data-do="fest" ${!festActive() && festReady() && canAfford(FEST_COST) ? '' : 'disabled'}><div><b>${tr('alm.festHold')}</b><span class="d">${actCeleb ? tr('celeb.active', { name: tr('celeb.' + actCeleb.id), t: mmss(actCeleb.until - S.t) }) : festReady() ? tr('alm.festPerk') : tr('alm.festWait', { t: mmss(S.fest.start + S.dayLen * 3 - S.t) })}</span></div>${costLine(FEST_COST)}</button>`;
    setHTML('festBox', fest);

    const cBanner = actCeleb ? `<div class="note" style="margin-bottom:6px">✦ <b>${tr('celeb.active', { name: tr('celeb.' + actCeleb.id), t: mmss(actCeleb.until - S.t) })}</b></div>` : '';
    const counts = S.celeb?.counts || {};
    setHTML('celebBox', `${cBanner}<div class="celeb-grid">${CELEBRATIONS.map((c) => {
      const cost = celebCost(c.id), isOn = actCeleb?.id === c.id, n = counts[c.id] || 0;
      const aff = !actCeleb && canAfford(cost);
      return `<div class="celeb-card${isOn ? ' live' : ''}">
        <div class="celeb-head"><b><i class="celeb-dot" style="background:${c.col}"></i>${tr('celeb.' + c.id)}</b>${n ? `<small class="cnt">${tr('celeb.hosted', { n })}</small>` : ''}</div>
        <span class="perk">${tr('celeb.' + c.id + '.d')}</span>
        <span class="celeb-perk">✦ ${tr('celeb.' + c.id + '.perk')}</span>
        <div class="pfoot">${costLine(cost)}<button class="mini go" data-do="celeb:${c.id}" ${aff ? '' : 'disabled'}>${tr('celeb.host')}</button></div>
      </div>`;
    }).join('')}</div>`);

    const actSpec = activeSpectacle();
    const sBanner = actSpec
      ? `<div class="note" style="margin-bottom:6px">✦ <b>${tr(`spec.${actSpec.id}.name`)}</b> · ${tr('spec.running')} (${mmss(actSpec.dur - actSpec.t)})</div>`
      : `<div class="scen" style="margin-bottom:6px">${tr('spec.nextIn', { m: Math.max(1, Math.ceil(nextSpectacleIn() / 60)) })}</div>`;
    setHTML('specBox', `${sBanner}<div class="spec-grid">${SPECTACLE_KEYS.map((id) => {
      const sp = SPECTACLES[id], isOn = actSpec?.id === id, aff = !actSpec && canAfford(sp.cost);
      return `<div class="spec-card${isOn ? ' live' : ''}">
        <div class="spec-head"><b>${tr(`spec.${id}.name`)}</b><span class="spec-tag">${tr(`spec.${id}.tag`)}</span></div>
        <span class="perk">${tr(`spec.${id}.desc`)}</span>
        <div class="pfoot">${costLine(sp.cost)}<button class="mini go" data-do="spec:${id}" ${aff ? '' : 'disabled'}>${isOn ? tr('spec.running') : tr('spec.sponsor')}</button></div>
      </div>`;
    }).join('')}</div>`);

    const curCharm = S.skyCharm || 'none';
    setHTML('charmBox', `<div class="charm-bar seg">${SKY_CHARMS.map((ch) => `<button data-do="charm:${ch.id}" class="${curCharm === ch.id ? 'on' : ''}">${tr('spec.charm.' + ch.id)}</button>`).join('')}</div>`);
  }
  if (tab === 'farm') {
    const f = ensureFarm(), harm = farmHarmony();
    const harmPill = `<div class="harmony-pill">✦ ${tr('farm.harmony', harm)}</div>`;
    setHTML('farmCrops', harmPill + [0, 1].map((fi) => `<div style="margin-bottom:8px"><div class="sub2">${tr(fi === 0 ? 'farm.field1' : 'farm.field2')}</div><div class="crop-swatches">${CROPS.map((cr) => {
      const own = !!f.cropsOwned[cr.id], on = f.crops[fi] === cr.id, aff = own || !cr.cost || canAfford(cr.cost);
      return `<button class="crop-chip${on ? ' on' : ''}" data-do="crop:${fi}.${cr.id}" ${aff ? '' : 'disabled'} title="${own || !cr.cost ? tr('farm.plant') : tr('farm.unlockCrop')}">
        <span class="crop-dot" style="background:linear-gradient(135deg,${cr.sw[0]},${cr.sw[1]})"></span>
        <span>${tr('crop.' + cr.id)}</span>
        ${on ? `<small>✓</small>` : !own && cr.cost ? costLine(cr.cost) : ''}
      </button>`;
    }).join('')}</div></div>`).join(''));

    const bCost = f.barn < 3 ? BARN_COSTS[f.barn] : null;
    const bSlots = barnSlots(f.barn);
    const upCards = FARM_UPGRADES.map((up) => {
      const built = !!f.upgrades[up.id];
      return `<div class="farm-card${built ? ' done' : ''}">
        <div class="farm-head"><b>${tr('fup.' + up.id)}</b>${built ? `<span class="pstate done">${tr('fup.built')}</span>` : ''}</div>
        <span class="perk">${tr('fup.' + up.id + '.d')}</span>
        ${built ? '' : `<div class="pfoot">${costLine(up.cost)}<button class="mini go" data-do="fup:${up.id}" ${canAfford(up.cost) ? '' : 'disabled'}>${tr('pj.build')}</button></div>`}
      </div>`;
    }).join('');
    setHTML('farmBarn', `<div class="farm-card${f.barn >= 3 ? ' done' : ''}">
        <div class="farm-head"><b>${f.barn ? tr('farm.barnLv', { n: f.barn }) : tr('farm.barnNone')}</b><small class="cnt">${f.animals.length} / ${bSlots}</small></div>
        <span class="perk">${tr('farm.barnSub', { n: f.animals.length, max: bSlots })}</span>
        <div class="pfoot">${bCost ? `${costLine(bCost)}<button class="mini go" data-do="barnUp" ${canAfford(bCost) ? '' : 'disabled'}>${tr('farm.barnUp')}</button>` : `<span class="pstate done">${tr('farm.barnMax')}</span>`}</div>
      </div><div class="farm-grid">${upCards}</div>`);

    setHTML('farmHerdCnt', `${f.animals.length} / ${bSlots} · ${tr('farm.pets', { n: f.pets || 0 })}`);
    const canAdopt = f.animals.length < bSlots;
    const adoptCards = ANIMAL_SPECIES.map((sp) => `<div class="farm-card">
      <div class="farm-head"><b>${tr('ani.' + sp.id)}</b><span class="coat-sw" style="background:${sp.coats[0]}"></span></div>
      <div class="pfoot">${costLine(sp.cost)}<button class="mini go" data-do="adopt:${sp.id}" ${canAdopt && canAfford(sp.cost) ? '' : 'disabled'}>${tr('farm.adopt')}</button></div>
    </div>`).join('');
    const herdCards = f.animals.map((a) => {
      const sp = ANIMAL_SPECIES.find((x) => x.id === a.kind) || ANIMAL_SPECIES[0];
      const coatCol = sp.coats[(a.coat || 0) % sp.coats.length];
      return `<div class="animal-card">
        <div class="farm-head"><b>${esc(animalName(a))}</b><span class="spec-tag">${tr('ani.' + a.kind)}</span></div>
        <div class="animal-meta"><span class="coat-sw" style="background:${coatCol}"></span><span>${tr('farm.acc')}: ${tr('acc.' + (a.acc || 'none'))}</span></div>
        <div class="animal-acts">
          <button class="mini go" data-do="pet:${a.id}">♥ ${tr('farm.pet')}</button>
          <button class="mini" data-do="acoat:${a.id}">${tr('farm.coat')}</button>
          <button class="mini" data-do="aacc:${a.id}">${tr('farm.acc')}</button>
          <button class="mini" data-do="arem:${a.id}">${tr('farm.release')}</button>
        </div>
      </div>`;
    }).join('');
    setHTML('farmHerd', `<div class="farm-grid">${herdCards}</div>
      ${canAdopt ? `<div class="sub2" style="margin-top:10px">${tr('farm.adopt')}</div><div class="farm-grid">${adoptCards}</div>` : `<div class="scen" style="margin-top:8px">${tr('farm.full')}</div>`}`);
  }
  if (tab === 'projects') {
    setHTML('projHead', S.build ? tr('pj.head.busy', { name: projName(S.build.k, projLvl(S.build.k) + 1), p: Math.floor(100 * S.build.t / S.build.total), t: mmss(S.build.total - S.build.t) }) : tr('pj.head.free'));
    const buyBtns = ['wood', 'stone'].map((k) => { const q = tradeQuote(k); return `<button class="mini go" data-do="trade:${k}" ${S.res.gold >= q.take ? '' : 'disabled'}>${tr('trade.' + k, { n: q.give, g: q.take.toLocaleString() })}</button>`; }).join('');
    const sellBtns = projLvl('market') >= 2 ? ['sellWood', 'sellStone'].map((k) => {
      const q = tradeQuote(k);
      return `<button class="mini" data-do="trade:${k}" ${(S.res[q.res] || 0) >= q.take ? '' : 'disabled'}>${tr('trade.' + k, { g: q.give.toLocaleString(), n: q.take })}</button>`;
    }).join('') : '';
    setHTML('tradeBox', projLvl('market') ? `<span class="scen">${tr('trade.note')}</span>${buyBtns}${sellBtns}` : '');
    setHTML('pgrid', PROJECTS.map((pj) => {
      const lvl = projLvl(pj.k), max = projMax(pj), c = projCost(pj), building = S.build && S.build.k === pj.k;
      const done = lvl >= max;
      const name = projName(pj.k, building || (!done && !lvl) ? lvl + 1 : done ? lvl : lvl + 1);
      const state = done ? `<span class="pstate done">${tr('pj.done')}</span>` : building ? `<span class="pstate">${tr('pj.pct', { p: Math.floor(100 * S.build.t / S.build.total) })}</span>`
        : `${costLine(c)}<span class="pbtns"><button class="mini${S.pin === pj.k ? ' on' : ''}" data-do="pin:${pj.k}" title="${tr('pj.pin.d')}">${tr(S.pin === pj.k ? 'pj.pinned' : 'pj.pin')}</button><button class="mini go" data-do="build:${pj.k}" ${!S.build && canAfford(c) ? '' : 'disabled'}>${tr(lvl ? 'pj.upgrade' : 'pj.build')}</button></span>`;
      return `<div class="pcard${done ? ' done' : ''}${building ? ' busy' : ''}"><b>${name}</b><span class="perk">${projPerk(pj.k, done ? lvl : lvl + 1)}</span><div class="pfoot">${state}</div>${building ? `<i class="pbar" style="width:${(100 * S.build.t / S.build.total).toFixed(0)}%"></i>` : ''}</div>`;
    }).join(''));
    // grand works: built one at a time on the real clock, then styled and displayed at will
    const nx = nextWork();
    setHTML('wkCnt', `${WORKS.filter((w) => workState(w.k) === 'done').length} / ${WORKS.length}`);
    setHTML('worksGrid', WORKS.map((w) => {
      const stt = workState(w.k), busy = !!S.showpieces.build, cs = w.styles[(S.showpieces.grand?.[w.k]?.style || 0) % 3];
      let foot;
      if (stt === 'done') foot = `<span class="wstyles">${w.styles.map((sc, i) => `<button class="sw${(S.showpieces.grand[w.k].style || 0) === i ? ' on' : ''}" data-do="wstyle:${w.k}.${i}" title="${tr('wk.s.' + w.k)[i]}" style="--c:${sv(sc[0])}"></button>`).join('')}</span><button class="mini" data-do="wshow:${w.k}">${tr(workShown(w.k) ? 'wk.hide' : 'wk.show')}</button>`;
      else if (stt === 'building') foot = `<span class="pstate">${tr('wk.mins', { n: minutesLeft(w.k) })}</span>`;
      else if (stt === 'locked') foot = `<span class="pstate lock">${missing(w.k).map(reqText).join(' · ')}</span>`;
      else foot = `${costLine(w.cost)}<span class="pbtns"><span class="pstate">${tr('wk.mins', { n: w.mins })}</span><button class="mini go" data-do="work:${w.k}" ${!busy && canAfford(w.cost) ? '' : 'disabled'} title="${busy ? tr('wk.busy') : ''}">${tr('wk.build')}</button></span>`;
      return `<div class="pcard wcard${stt === 'done' ? ' done' : ''}${stt === 'building' ? ' busy' : ''}${stt === 'locked' ? ' locked' : ''}${nx && nx.k === w.k && stt === 'ready' ? ' next' : ''}">
        <span class="wico">${workIcon(w.k, cs)}</span><b>${tr('wk.' + w.k)}</b><span class="perk">${tr('wk.' + w.k + '.d')}</span><div class="pfoot">${foot}</div>
        ${stt === 'building' ? `<i class="pbar" style="width:${(100 * progress(w.k)).toFixed(0)}%"></i>` : ''}</div>`;
    }).join(''));
    setHTML('decorGrid', commissions.map(({ key, cost }) => {
      const owned = Object.hasOwn(S.showpieces.owned, key), on = S.showpieces.owned[key];
      return `<div class="pcard decor-card${on ? ' done' : ''}"><b>${tr('decor.' + key)}</b><span class="perk">${tr('decor.' + key + '.d')}</span>
        <div class="pfoot">${owned ? `<span class="pstate">${tr(on ? 'decor.on' : 'decor.off')}</span>` : costLine(cost)}
        <button class="mini go" data-do="decor:${key}" ${owned || canAfford(cost) ? '' : 'disabled'}>${tr(owned ? (on ? 'decor.hide' : 'decor.show') : 'decor.buy')}</button></div></div>`;
    }).join(''));
    setHTML('beaconBox', `<button class="act beacon" data-do="beacon" ${S.showpieces.beacon || !canAfford(beaconCost) ? 'disabled' : ''}><div><b>${tr(S.showpieces.beacon ? 'decor.lure.on' : 'decor.lure')}</b><span class="d">${tr('decor.lure.d')}</span></div>${S.showpieces.beacon ? '' : costLine(beaconCost)}</button>`);
  }
  if (tab === 'journal') {
    const AState = ensureAdv();
    const dest = (S.expDest && routeOpen(S.expDest)) ? S.expDest : suggestDest();
    const cur = currentStage(S.exp);
    const discN = discoveryCount();
    setHTML('advMeta', `${tr('adv.renown', { n: AState.renown })} · ${tr('adv.bonus', { p: renownBonusPct() })}`);
    const ready = (AState.aidCd || 0) <= 0.1;
    const activeBanner = S.exp && cur
      ? `<div class="note"><b>${tr('dest.' + S.exp.dest)}</b> — ${tr('adv.awaySummary', { i: cur.idx + 1, n: S.exp.stages.length, stage: tr('adv.stageKind.' + cur.stage.kind), hp: Math.round(S.exp.hp), t: mmss(S.exp.total - S.exp.t) })}</div>
        <div class="pbtns" style="display:flex;gap:8px;margin:6px 0 10px">
          <button class="act" data-do="follow"><div><b>${tr('adv.follow')}</b></div></button>
          <button class="act" data-do="advaid" ${ready ? '' : 'disabled'}><div><b>${ready ? tr('adv.aidReady') : tr('adv.aidCd', { s: Math.ceil(AState.aidCd) })}</b><span class="d">${tr('adv.aidTip')}</span></div></button>
        </div>`
      : '';
    const atlasCards = DEST_ORDER.map((k) => {
      const d = DESTS[k], open = routeOpen(k), sel = k === dest;
      return `<div class="pcard adv-dest${sel ? ' done' : ''}${open ? '' : ' locked'}">
        <div class="phead"><b>${open ? tr('dest.' + k) : '??? · ' + tr('adv.secretTag')}</b><span class="badge">${tr('adv.tier', { n: d.tier })}</span></div>
        <span class="perk">${open ? tr('dest.' + k + '.sub') : tr('dest.lock.' + k)}</span>
        <div class="pfoot">${open
          ? `<span class="pstate">${tr('exp.note', { t: Math.max(1, Math.round(expTime(k) / 60)) })}</span>${S.exp ? '' : `<button class="mini go" data-do="dest:${k}">${sel ? '✓' : tr('adv.tabAtlas').split(' ')[0]}</button>`}`
          : `<span class="pstate lock">${tr('adv.secretTag')}</span>`}</div>
      </div>`;
    }).join('');
    setHTML('expBox', `${activeBanner}<div class="pgrid adv-atlas">${atlasCards}</div>${S.exp ? ''
      : `<button class="act" style="margin-top:8px" data-do="exp:${dest}" ${canAfford(expCost()) ? '' : 'disabled'}><div><b>${tr('adv.sendTo', { place: tr('dest.' + dest) })}</b><span class="d">${tr('dest.' + dest + '.sub')}</span></div>${costLine(expCost())}</button>`}`);

    // Adventuring Party Cards + Outfit/Hat customization
    setHTML('advParty', HERO_DEFS.map((def, idx) => {
      const h = AState.party[idx], out = ADV_OUTFITS[h.outfit] || ADV_OUTFITS.meadow;
      const outfits = Object.keys(ADV_OUTFITS).map((ok) => `<button class="sw${h.outfit === ok ? ' on' : ''}" data-do="advoutfit:${idx}.${ok}" title="${esc(tr('adv.outfit.' + ok))}" style="--c:${ADV_OUTFITS[ok].c1}"></button>`).join('');
      const hats = ADV_HATS.map((hk) => `<button class="mini${h.hat === hk ? ' on' : ''}" data-do="advhat:${idx}.${hk}">${tr('adv.hat.' + hk)}</button>`).join('');
      return `<div class="pcard adv-hero">
        <div class="phead"><b style="color:var(--p-ink)"><span class="adv-dot" style="background:${out.c1};border-color:${out.accent}"></span>${tr('adv.hero.' + def.id + '.name')}</b><span class="badge">${tr('adv.bond', { n: h.bond })}</span></div>
        <div class="scen"><b>${tr('adv.hero.' + def.id + '.title')}</b> · ${tr('adv.hero.' + def.id + '.skill')}</div>
        <div class="perk">${tr('adv.hero.' + def.id + '.bio')}</div>
        <div class="adv-cust"><span class="wstyles">${outfits}</span><div class="adv-hats">${hats}</div></div>
      </div>`;
    }).join(''));

    // 16 Discoveries
    setHTML('advDiscCnt', `${discN} / ${DISCOVERIES.length}`);
    setHTML('advDiscs', DISCOVERIES.map((dc) => {
      const got = !!AState.discoveries[dc.id];
      return `<div class="pcard adv-disc${got ? ' done' : ' locked'}">
        <b>${got ? '✦ ' + tr('adv.disc.' + dc.id) : '???'}</b>
        <span class="perk">${got ? tr('adv.disc.' + dc.id + '.d') : tr('dest.' + dc.dest)}</span>
      </div>`;
    }).join(''));

    // Adventure Chronicle
    setHTML('advHist', AState.history.length
      ? `<ul class="adv-hist">${AState.history.slice(0, 6).map((h) => `<li>${esc(tr('adv.histLine', {
          place: tr('dest.' + h.dest),
          choice: h.choice,
          boss: tr('adv.boss.' + h.boss),
          disc: tr('adv.disc.' + h.disc),
        }))}</li>`).join('')}</ul>`
      : `<div class="scen">${tr('adv.noHistory')}</div>`);

    const rel = S.relics || {};
    $('relicCnt').textContent = `${relicCount()} / 12`;
    setHTML('relics', Object.entries(RELIC_SETS).map(([k, list]) => `<div class="rset${setDone(k) ? ' done' : ''}"><span class="rname" style="--c:var(--p-${SET_COL[k]})">${tr('set.' + k)}</span>
      ${list.map((r) => rel[r] ? `<span class="relic got" title="${tr('relicd.' + r)}">${tr('relic.' + r)}</span>` : `<span class="relic">${tr('s.unknown')}</span>`).join('')}
      <span class="rperk">${tr('setperk.' + k)}</span></div>`).join(''));
    const seen = S.seen || {};
    const chip = (k, pre) => seen[k] ? `<span class="got">✦ ${tr(pre + k)}</span>` : `<span>${tr('s.unknown')}</span>`;
    setHTML('sights', MOMENT_KEYS.map((k) => chip(k, 's.')).join(''));
    setHTML('creatures', CREATURE_KEYS.map((k) => chip(k, 'cr.')).join(''));
    setHTML('wondersSeen', wonderKeys.map((k) => chip(k, 'wonder.')).join(''));
    setHTML('specsSeen', SPECTACLE_KEYS.map((k) => seen['spec:' + k] ? `<span class="got">✦ ${tr('spec.' + k + '.name')}</span>` : `<span>${tr('s.unknown')}</span>`).join(''));
    const all = MOMENT_KEYS.concat(CREATURE_KEYS);
    setHTML('sightsNote', tr('alm.sightsNote', { n: all.filter((k) => seen[k]).length, m: all.length }));
  }
  if (tab === 'guests') {
    if (!album || Date.now() - albumAt > 60000) { if (!album) album = []; loadAlbum(); }
    const met = metCount();
    $('gbCnt').textContent = tr('gb.count', { n: met, m: GUEST_KEYS.length });
    setHTML('gbGrid', GUESTS.map((e) => {
      const r = S.guests[e.k], st = r?.met ? 'met' : r?.n ? 'seen' : 'unknown';
      const img = portraitSrc(e.k, st === 'met' ? 'color' : st === 'seen' ? 'ghost' : 'shadow');
      const line2 = st === 'met' ? `${tr('era.' + e.era)} · ${tr('gb.visits', { n: r.n })}` : st === 'seen' ? tr('gb.glimpsed') : tr('gb.unknown');
      return `<div class="gcard ${st}" title="${st === 'met' ? esc(tr('k.' + KEEPS[e.k]) + ': ' + tr('kd.' + KEEPS[e.k])) : ''}"><span class="pic"><img src="${img}" alt=""></span><b>${st === 'unknown' ? '???' : tr('g.' + e.k)}</b><small>${line2}</small></div>`;
    }).join(''));
    setHTML('gbEra', (met ? '' : tr('gb.howto') + ' ') + tr('gb.era', { era: tr('era.' + eraOfDay()) }));
    const kept = GUEST_KEYS.filter((k) => S.guests[k]?.met);
    setHTML('gbKeeps', kept.length ? kept.map((k) => {
      const id = KEEPS[k], off = !!S.keepOff[id], nm = tr('k.' + id);
      return `<span class="keep-pill${off ? ' off' : ''}"><button class="chip${off ? '' : ' got'}" data-do="keep:${id}" title="${esc(tr('kd.' + id))}">${off ? '○' : '✦'} ${nm}</button><button class="keep-loc" data-do="locateKeep:${id}" title="${esc(tr('gb.locateTip', { k: nm }))}" aria-label="${esc(tr('gb.locateTip', { k: nm }))}">◎</button></span>`;
    }).join('') : `<span class="scen">${tr('gb.noKeeps')}</span>`);
    // statues: choose a greeted visitor, then commission one (gold and a little stone)
    const can = kept.filter((k) => !S.statues.includes(k));
    if (carvePick && !can.includes(carvePick)) carvePick = null;
    if (!carvePick && can.length) carvePick = can[0];
    const c = statueCost();
    setHTML('gbStat', `<div class="plinths">${Array.from({ length: STATUE_MAX }, (_, i) => S.statues[i] ? `<span class="plinth on" title="${tr('g.' + S.statues[i])}"><img src="${portraitSrc(S.statues[i], 'stone')}" alt=""></span>` : '<span class="plinth"></span>').join('')}</div>`
      + (S.statues.length >= STATUE_MAX ? `<div class="scen">${tr('gb.statueFull')}</div>` : !can.length ? `<div class="scen">${tr('gb.statueNone')} ${tr('gb.statueNote')}</div>`
        : `<div class="seg" style="margin-top:6px">${can.map((k) => `<button data-do="pick:${k}" class="${k === carvePick ? 'on' : ''}">${tr('g.' + k)}</button>`).join('')}</div>
          <button class="act" data-do="carve" ${canAfford(c) ? '' : 'disabled'}><div><b>${tr('gb.carve', { who: tr('g.' + carvePick) })}</b><span class="d">${tr('gb.statueNote')}</span></div>${costLine(c)}</button>`));
    setHTML('gbCols', [`<button class="sw auto${!S.banner.c ? ' on' : ''}" data-do="bcol:auto" title="${tr('gb.auto')}">A</button>`].concat(BANNER_COLS.map((k) => `<button class="sw${S.banner.c === k ? ' on' : ''}" data-do="bcol:${k}" style="--c:var(--p-${k})"></button>`)).join(''));
    const open = emblemsOpen();
    setHTML('gbEm', EMBLEM_KEYS.map((k, i) => `<button class="em${S.banner.e === k ? ' on' : ''}" data-do="em:${k}" ${i < open ? '' : 'disabled'}><svg viewBox="0 0 10 10"><path d="${EMBLEMS[k]}"/></svg></button>`).join(''));
    setHTML('gbEmNote', tr('gb.emblemNote', { n: open, m: EMBLEM_KEYS.length }));
    setHTML('gbAlbum', album.length ? album.map((p) => `<figure class="ph${p.star ? ' star' : ''}"><img src="${p.img}" alt="" data-do="photo:${p.id}"><figcaption>${esc(captionOf(p))}</figcaption>
      <span class="phb"><button data-do="star:${p.id}" title="${tr('gb.star')}">${p.star ? '★' : '☆'}</button><button data-do="del:${p.id}" title="${tr('gb.del')}">×</button></span></figure>`).join('') : `<span class="scen">${tr('gb.albumEmpty')}</span>`);
    const L = tl_('gl.letter'), realm = S.realm || tr('realm.default');
    setHTML('gbLetters', S.letters.length ? S.letters.slice(0, 6).map((l) => `<p class="letter">“${esc((L[l.i % L.length] || '').replace('{realm}', realm))}”<i>— ${esc(typeof l.w === 'number' ? nameOf(l.w) : l.w)} · ${new Date(l.at).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', { day: 'numeric', month: 'short' })}</i></p>`).join('') : `<span class="scen">${tr('gb.lettersEmpty')}</span>`);
  }
  if (tab === 'realms') {
    $('driftTog').classList.toggle('on', driftOn());
    const here = location(), ap = activePack(), at = attuning();
    setHTML('rlPlaces', LOC_KEYS.map((k) => {
      const L = LOCATIONS[k], open = locOpen(k);
      const foot = k === here ? `<span class="pstate done">${tr('rl.here')}</span>`
        : open ? `<span class="pbtns"><button class="mini go" data-do="go:${k}">${tr('rl.go')}</button></span>`
        : `${costLine(L.cost)}<span class="pbtns"><button class="mini go" data-do="settle:${k}" ${canAfford(L.cost) ? '' : 'disabled'}>${tr('rl.unlock')}</button></span>`;
      return `<div class="pcard place p-${k}${k === here ? ' done' : ''}"><b>${tr('loc.' + k)}</b><span class="perk">${tr('loc.' + k + '.d')}</span><span class="perk"><i class="dot" style="background:${PACKS[L.pack].a}"></i>${tr('rl.home', { name: tr('rp.' + L.pack) })}</span><div class="pfoot">${foot}</div></div>`;
    }).join(''));
    const all = PACK_KEYS.flatMap((k) => PACKS[k].mobs), met = all.filter((m) => (S.bestiary || {})[m]).length;
    $('rlCnt').textContent = tr('rl.bestiary', { n: met, m: all.length });
    setHTML('rlPacks', PACK_KEYS.map((k) => {
      const P = PACKS[k], open = packOpen(k);
      const mobs = P.mobs.map((m) => { const n = (S.bestiary || {})[m] || 0; return `<span class="mob" title="${tr('foe.' + m)} · ${n ? tr('rl.kills', { n }) : tr('rl.unseen')}"><img src="${mobSrc(m, n > 0)}" alt=""></span>`; }).join('');
      const foot = k === ap && !at ? `<span class="pstate done">${tr('rl.active')}</span>`
        : at && at.to === k ? `<span class="pstate">${tr('rl.attuning', { p: Math.floor((100 * at.t) / at.dur) })}</span>`
        : open ? `${costLine(SUMMON_COST)}<span class="pbtns"><button class="mini go" data-do="rpsum:${k}" ${at || !canAfford(SUMMON_COST) ? 'disabled' : ''}>${tr('rl.summon')}</button></span>`
        : `${costLine(P.cost)}<span class="pbtns"><button class="mini go" data-do="rpopen:${k}" ${canAfford(P.cost) ? '' : 'disabled'}>${tr('rl.open')}</button></span>`;
      return `<div class="pcard pack${k === ap ? ' done' : ''}" style="--pk:${P.a}"><b><i class="dot" style="background:${P.a}"></i>${tr('rp.' + k)}</b><span class="perk">${tr('rp.' + k + '.d')}</span><span class="mobs">${mobs}</span><div class="pfoot">${foot}</div></div>`;
    }).join(''));
  }
  if (tab === 'chronicle') {
    const win = chronRanges[chronRange] || 300;
    setHTML('chronRange', chronRanges.map((min, i) => `<button data-do="range:${i}" aria-pressed="${i === chronRange}" class="${i === chronRange ? 'on' : ''}">${tr('ch.win.' + min)}</button>`).join(''));
    const tk = win + ':' + Math.floor(Date.now() / 15000);
    if ($('tline')._k !== tk) {
      $('tline')._k = tk;
      setHTML('tline', timelineSVG(win));
      setHTML('story', story(win).lines.map((l) => `<p>${esc(l)}</p>`).join(''));
    }
    const log = $('eventLog'), entries = ledger.ev;
    const logKey = [win, chronHour, chronBin, Math.floor(Date.now() / 15000)].join(':');
    if (log._k !== logKey || log._last !== entries?.at(-1)) {
      log._k = logKey; log._last = entries?.at(-1);
      setHTML('eventAxis', eventMarkers(win, chronBin));
      $('clearBin').hidden = chronBin == null;
      setHTML('eventLog', chronicleEvents(win, chronBin, chronHour));
    }
  }
  if (tab === 'atelier') {
    setHTML('cosCnt', `${ownedCount()} / ${totalUnlockableCount()}`);
    const grpBtns = COSMETIC_GROUPS.map((g) => `<button data-do="cosgrp:${g.k}" class="${atelierGrp === g.k ? 'on' : ''}">${tr('cos.grp.' + g.k)}</button>`).join('')
      + `<button data-do="cosgrp:collections" class="${atelierGrp === 'collections' ? 'on' : ''}">${tr('cos.grp.collections')}</button>`;
    setHTML('atGrps', grpBtns);
    if (atelierGrp === 'collections') {
      setHTML('atSlots', `<span class="splendor-pill">✦ ${tr('cos.splendor', { n: B.splendorPct || 0, c: completedCollectionCount() })}</span>`);
      $('atSlots').style.display = '';
      setHTML('atGrid', COLLECTIONS.map((col) => {
        const pr = collectionProgress(col);
        const chips = col.items.map((k) => {
          const it = itemOf(k), ow = isOwned(k), eq = it && equipped(it.slot) === it.id;
          return `<span class="at-chip ${ow ? 'ow' : ''} ${eq ? 'eq' : ''}">${renderCosmeticThumb(it)}<span>${tr('cos.' + k)}</span></span>`;
        }).join('');
        const pct = Math.round((100 * pr.have) / Math.max(1, pr.total));
        return `<div class="pcard at-col ${pr.done ? 'done' : ''}" style="border-top:3px solid ${col.tint}">
          <div class="phead"><b>${tr('cos.col.' + col.id)}</b><span class="badge">${pr.done ? tr('cos.colDone') : tr('cos.colProg', pr)}</span></div>
          <div class="at-chips">${chips}</div>
          <div class="at-col-acts">
            <button class="mini" data-do="cosprevset:${col.id}">${tr('cos.preview')}</button>
            ${pr.done ? `<button class="mini go" data-do="coseqset:${col.id}">${tr('cos.equipSet')}</button>` : ''}
          </div>
          <i class="pbar" style="width:${pct}%;background:${col.tint}"></i>
        </div>`;
      }).join(''));
    } else {
      const grp = COSMETIC_GROUPS.find((g) => g.k === atelierGrp) || COSMETIC_GROUPS[0];
      if (!grp.slots.includes(atelierSlot)) atelierSlot = grp.slots[0];
      $('atSlots').style.display = '';
      setHTML('atSlots', grp.slots.map((sl) => `<button data-do="cosslot:${sl}" class="${atelierSlot === sl ? 'on' : ''}">${tr('cos.slot.' + sl)}</button>`).join(''));
      const curId = equipped(atelierSlot), pv = previewState();
      setHTML('atGrid', bySlot(atelierSlot).map((it) => {
        const ow = isOwned(it.key), isEq = ow && curId === it.id && !(pv && pv.slot === it.slot && pv.id !== it.id);
        const isPv = pv && pv.slot === it.slot && pv.id === it.id;
        const okReq = reqMet(it.req), aff = canBuy(it.key);
        const badge = it.rare ? `<span class="at-rare">${tr('cos.rare')}</span>` : '';
        const colTag = it.col ? `<span class="at-coltag">${tr('cos.col.' + it.col)}</span>` : '';
        const act = isEq ? `<span class="badge">${tr('cos.equipped')}</span>`
          : ow ? `<button class="mini go" data-do="coseq:${it.key}">${tr('cos.equip')}</button>`
            : !okReq ? `<span class="need">${reqLabel(it.req)}</span>`
              : `<button class="mini go" data-do="cosbuy:${it.key}" ${aff ? '' : 'disabled'}>${tr('cos.buy')}</button>`;
        const pvBtn = isEq ? '' : `<button class="mini ${isPv ? 'on' : ''}" data-do="cosprev:${it.key}">${tr(isPv ? 'cos.previewing' : 'cos.preview')}</button>`;
        return `<div class="pcard at-card ${isEq ? 'done' : ''} ${it.rare ? 'rare' : ''}">
          <div class="at-top"><div class="at-thumb">${renderCosmeticThumb(it)}</div><div class="at-meta"><b>${tr('cos.' + it.key)}</b><div class="at-tags">${badge}${colTag}</div></div></div>
          <div class="scen">${tr('cos.' + it.key + '.d')}</div>
          <div class="pbtns">${ow ? '' : costLine(it.cost)}${pvBtn}${act}</div>
        </div>`;
      }).join(''));
    }
  }
  if (tab === 'settings') {
    setHTML('cost', row('cost.frame', perf.ms.toFixed(1) + ' ms') + row('cost.rate', perf.fps + ' fps')
      + row('cost.server', tele.liveAvailable ? tr('cost.core', { n: (tele.cost.serverCore * 100).toFixed(1) }) : '—') + row('cost.probe', tele.cost.probeMs != null ? tele.cost.probeMs + ' ms' : '—'));
  }
}
// In the docked app the window grows inward while the Almanac is open and the
// drawer fills exactly that new space, flush against the strip.
const EXPAND = { h: 432, v: 428 };
let stripRect = null, stripEdge = 'bottom';
let panelTimer;
export function resizeAlmanac(edge) {
  if (!almanacOpen || !app.prefs || edge === 'showcase') return;
  app.expand(edge === 'left' || edge === 'right' ? EXPAND.v : EXPAND.h);
  clearTimeout(panelTimer);
  panelTimer = setTimeout(() => placeAlmanac(stripRect, stripEdge, true), 650);
}
export function placeAlmanac(r, edge, fallback = false) {
  stripRect = r; stripEdge = edge;
  const el = $('almanac');
  if (!almanacOpen || !r) return;
  if (!app.prefs || edge === 'showcase') {
    el.className = 'open float ' + (innerWidth < 600 || innerHeight < 330 ? 'vv' : 'h');
    el.style.cssText = '';
    return;
  }
  let x = 0, y = 0, w = innerWidth, h = innerHeight;
  if (edge === 'bottom') h = r.y;
  if (edge === 'top') { y = r.h; h = innerHeight - r.h; }
  if (edge === 'left') { x = r.w; w = innerWidth - r.w; }
  if (edge === 'right') w = r.x;
  const constrained = h < 145 || w < 180;
  if (constrained && fallback) {
    el.className = 'open float vv';
    el.style.cssText = '';
    return;
  }
  Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', maxHeight: '' });
  el.className = 'open dock from-' + edge + (w < 600 ? ' vv' : ' h');
  el.style.visibility = constrained ? 'hidden' : 'visible';
}
export function revealKeepsake(id) {
  if (!id || !keepsakeSpot(id)) return false;
  pendingRevealKeep = null;
  clearLastUnlockedKeep();
  closeCard();
  if (almanacOpen) toggleAlmanac(false);
  if (isArranging()) { setArranging(false); syncArrangeUI(); }
  focusWorldTarget({
    id: 'keep:' + id,
    anchor: () => {
      const sp = keepsakeSpot(id);
      return sp ? [sp.x, sp.z, sp.y || 0.7] : [20, 0, 0.7];
    },
    label: tr('k.' + id),
    desc: tr('kd.' + id),
    zoom: cam.view === 'top' ? 1.9 : 2.15,
  });
  syncFocusUI();
  pingKeepsake(id, { dur: 6.5, kind: 'locate', burstNow: true });
  return true;
}

export function toggleAlmanac(force) {
  const was = almanacOpen;
  almanacOpen = force ?? !almanacOpen;
  const el = $('almanac');
  $('almanacBtn').setAttribute('aria-expanded', almanacOpen);
  document.body.classList.toggle('panel-open', almanacOpen);
  if (almanacOpen) {
    if (!el.innerHTML) buildAlmanac();
    refreshAlmanac(); updateAlmanacLive();
    closeCard();
    if (!was && app.prefs) resizeAlmanac(stripEdge);
    placeAlmanac(stripRect, stripEdge);
    const recentKeep = getLastUnlockedKeep();
    if (!was && tab === 'guests' && recentKeep && !S.keepOff?.[recentKeep]) {
      pingKeepsake(recentKeep, { dur: 4.8, kind: 'locate', burstNow: false });
    }
  } else {
    clearPreview();
    hrOpen(false);
    clearTimeout(panelTimer);
    el.className = '';
    if (was && el.contains(document.activeElement)) $('almanacBtn').focus({ preventScroll: true });
    if (app.prefs && was) app.expand(0);
    if (was) {
      const rev = pendingRevealKeep || getLastUnlockedKeep();
      pendingRevealKeep = null;
      clearLastUnlockedKeep();
      if (rev && !S.keepOff?.[rev]) pingKeepsake(rev, { dur: 5.8, kind: 'new', burstNow: true });
    }
  }
}
export function isAlmanacOpen() { return almanacOpen; }
export function toggleLensUI() { setLens(!lens.on); updateHUD(); }
export function showTab(k) { if (!TABS.includes(k)) return; tab = k; if (almanacOpen) { refreshAlmanac(); updateAlmanacLive(); } }
export function showToday() {
  chronRange = 0; chronHour = chronBin = null;
  showTab('chronicle');
  toggleAlmanac(true);
}

// ------------------------------------------------------------------ Arrange Mode floating toolbar
export function syncArrangeUI() {
  const on = isArranging();
  const btn = $('arrangeBtn');
  if (btn) {
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on);
  }
  const bar = $('arrangeBar');
  if (!bar) return;
  bar.hidden = !on;
  if (!on) return;
  const lay = ensureLayout();
  const curTool = arrangeTool();
  const propsCount = lay.props.length;
  const roadBtns = ROAD_STYLES.map((st) => `<button data-arr="road:${st}" class="${lay.roadStyle === st ? 'on' : ''}">${tr('lay.road.' + st)}</button>`).join('');
  const propBtns = PLACEABLE_PROPS.map((pr) => {
    const active = curTool === 'place:' + pr.id;
    const costTxt = ['gold', 'wood', 'stone'].filter((k) => pr.cost[k]).map((k) => `${pr.cost[k]}${k[0].toUpperCase()}`).join(' ');
    return `<button data-arr="tool:place:${pr.id}" class="${active ? 'on' : ''}" ${propsCount >= MAX_PROPS || !canAfford(pr.cost) ? 'disabled' : ''} title="${esc(costTxt)}">${tr('prop.' + pr.id)}</button>`;
  }).join('');
  const hintKey = curTool === 'erase' ? 'lay.hint.erase' : curTool.startsWith('place:') ? 'lay.hint.place' : 'lay.hint.move';
  bar.innerHTML = `<div class="ab-row">
      <span class="ab-grp">
        <button data-arr="tool:move" class="${curTool === 'move' ? 'on' : ''}">${tr('lay.move')}</button>
        <button data-arr="tool:erase" class="${curTool === 'erase' ? 'on' : ''}">${tr('lay.erase')}</button>
      </span><i class="ab-sep"></i>
      <span class="ab-grp"><span class="ab-lbl">${tr('lay.road')}</span>${roadBtns}</span><i class="ab-sep"></i>
      <span class="ab-grp">
        <span class="ab-lbl">${propsCount}/${MAX_PROPS}</span>
        <button data-arr="undo" ${canUndo() ? '' : 'disabled'}>${tr('lay.undo')}</button>
        <button data-arr="reset">${tr('lay.reset')}</button>
        <button class="done" data-arr="done">${tr('lay.done')}</button>
      </span>
    </div>
    <div class="ab-row"><span class="ab-grp">${propBtns}</span></div>
    <div class="ab-hint">${esc(tr(hintKey))}</div>`;
  bar.title = tr(hintKey);
  if (!bar._bound) {
    bar._bound = true;
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-arr]');
      if (!b || b.disabled) return;
      const val = b.dataset.arr;
      if (val === 'done') toggleArrangeUI(false);
      else if (val === 'undo') undoLayout();
      else if (val === 'reset') resetLayout();
      else if (val.startsWith('road:')) setRoadStyle(val.slice(5));
      else if (val.startsWith('tool:')) setArrangeTool(val.slice(5));
      syncArrangeUI();
    });
  }
}

export function toggleArrangeUI(force) {
  const next = force ?? !isArranging();
  setArranging(next);
  if (next) {
    closeCard();
    if (isFocused()) { setFocusSpot(null); syncFocusUI(); }
  }
  syncArrangeUI();
}

// ------------------------------------------------------------------ Point-Focus inspection bar
function syncFocusChip(on) {
  const chip = $('focusChip');
  if (!chip) return;
  const sg = currentSuggestion();
  chip.hidden = !sg || on;      // while looking closely the offer lives inside the bar instead
  if (chip.hidden) return;
  // a small star at the edge; the offer and its Look button unfold only when the pointer or keyboard visits it
  const key = sg.label + '|' + (sg.sub || '');
  if (chip.dataset.key === key) return;
  chip.dataset.key = key;
  chip.innerHTML = `<button data-fc="go" class="fc-go" title="${esc(sg.label + (sg.sub ? ' · ' + sg.sub : '') + ' · ' + tr('focus.look.tip'))}" aria-label="${esc(sg.label)}"><span class="fc-star">✦</span><span class="fc-txt"><b>${esc(sg.label)}</b>${sg.sub ? `<small>${esc(sg.sub)}</small>` : ''}</span><em class="fc-look">${tr('focus.look')}</em></button><button data-fc="no" class="fc-no" aria-label="${esc(tr('focus.later'))}" title="${esc(tr('focus.later'))}">×</button>`;
  if (!chip._bound) {
    chip._bound = true;
    chip.addEventListener('pointerdown', (e) => e.stopPropagation());
    chip.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fc]');
      if (!b) return;
      if (b.dataset.fc === 'go') { closeCard(); if (isArranging()) { setArranging(false); syncArrangeUI(); } acceptSuggestion(); }
      else dismissSuggestion();
      syncFocusUI();
    });
  }
}

// The place is framed in whatever the HUD and the focus bar leave free, so nothing important hides behind a control.
function measureFocusInsets() {
  const cvEl = $('cv'), bar = $('focusBar');
  if (!cvEl || !isFocused() || !bar || bar.hidden) { setFocusInsets(0, 0); return; }
  const c = cvEl.getBoundingClientRect(), hud = $('hud')?.getBoundingClientRect(), r = bar.getBoundingClientRect();
  let top = hud ? Math.max(0, hud.bottom - c.top) : 0, bottom = 0;
  if (r.top > c.top + c.height * 0.5) bottom = Math.max(0, c.bottom - r.top);
  else top = Math.max(top, r.bottom - c.top);
  setFocusInsets(top + 3, bottom + 3);
}
addEventListener('resize', () => { if (isFocused()) measureFocusInsets(); });

export function syncFocusUI() {
  const on = isFocused();
  const id = activeFocusId();
  document.body.classList.toggle('focusing', on);
  const btn = $('focusBtn');
  if (btn) {
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on);
  }
  syncFocusChip(on);
  const bar = $('focusBar');
  if (!bar) return;
  bar.hidden = !on || scenic.mode !== 'full';
  if (bar.hidden) { setFocusInsets(0, 0); return; }
  const custom = activeCustomFocus();
  const list = spotsNow();
  const sp = list.find((s) => s.id === id) || list[0] || FOCUS_SPOTS[0];
  const pills = list.map((s) => {
    const live = spotActivity(s.id);
    return `<button data-foc="spot:${s.id}" class="${s.id === id ? 'on' : ''}${live ? ' live' : ''}">${esc(spotLabel(s))}${live ? '<i class="fb-dot"></i>' : ''}</button>`;
  }).join('');
  const customPill = custom ? `<span class="fb-custom">✦ ${esc(custom.label)}</span>` : '';
  const desc = custom ? (typeof custom.desc === 'function' ? custom.desc() : custom.desc) : spotDesc(sp);
  const nTot = custom ? 0 : totalIn(sp.id), nHave = nTot ? foundIn(sp.id) : 0;
  const notes = nTot ? `<span class="fb-notes${placeComplete(sp.id) ? ' done' : ''}" title="${esc(tr('focus.notes.tip'))}">✦ ${esc(tr('focus.notes', { a: nHave, b: nTot }))}</span>` : '';
  const sg = currentSuggestion();
  const sgBtn = sg ? `<button class="fb-sug" data-foc="sug" title="${esc(sg.sub || '')}">✦ ${esc(sg.label)}</button>` : '';
  const folBtn = canFollow() ? `<button class="fb-tool" data-foc="follow" title="${esc(tr('follow.tip'))}">◎ ${esc(tr(followedNow() ? 'follow.next' : 'follow.btn'))}</button>` : '';
  const tourBtn = `<button class="fb-tool${tourOn() ? ' on' : ''}" data-foc="tour" aria-pressed="${tourOn()}" title="${esc(tr('tour.tip'))}">${tourOn() ? '❚❚' : '▶'} ${esc(tr(tourOn() ? 'tour.stop' : 'tour.btn'))}</button>`;
  const overBtn = `<button class="fb-tool" data-foc="overview" title="${esc(tr('hud.overview'))}">⊞ ${esc(tr('focus.overview'))}</button>`;
  const prevScroll = bar.querySelector('.fb-pills')?.scrollLeft || 0;
  bar.innerHTML = `<div class="fb-row">
      <button data-foc="prev" title="${esc(tr('focus.prev'))}">◀</button>
      ${customPill}<div class="fb-pills">${pills}</div>
      <button data-foc="next" title="${esc(tr('focus.next'))}">▶</button>
      <button class="fb-close" data-foc="close">${tr('focus.close')}</button>
    </div>
    <div class="fb-desc">${esc(desc)}</div>
    <div class="fb-meta">${notes}${sgBtn}${folBtn}${tourBtn}${overBtn}</div>`;
  bar.title = desc;
  const row = bar.querySelector('.fb-pills'), cur = row?.querySelector('.on');
  if (row) {
    row.scrollLeft = prevScroll;
    if (cur) {   // keep the current place centred in the row, gently
      const want = cur.offsetLeft - (row.clientWidth - cur.offsetWidth) / 2;
      row.scrollTo({ left: Math.max(0, want), behavior: prevScroll ? 'smooth' : 'auto' });
    }
  }
  measureFocusInsets();
  if (!bar._bound) {
    bar._bound = true;
    bar.addEventListener('pointerdown', (e) => e.stopPropagation());
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-foc]');
      if (!b) return;
      const val = b.dataset.foc;
      if (val !== 'tour' && val !== 'close') holdTour(16);   // the player is steering: the tour waits
      if (val === 'close') setFocusSpot(null);
      else if (val === 'overview') { setFocusSpot(null); setOverview(false); syncCamHUD(); }
      else if (val === 'tour') toggleTourUI();
      else if (val === 'follow') followNext();
      else if (val === 'prev') cycleFocusSpot(-1);
      else if (val === 'next') cycleFocusSpot(1);
      else if (val === 'sug') acceptSuggestion();
      else if (val.startsWith('spot:')) setFocusSpot(val.slice(5));
      syncFocusUI();
    });
  }
}
// places, notes and offers change on their own (a visitor arrives, a note is found, a wonder is built)
onFocusChange(syncFocusUI);
onScenicChange(syncFocusUI);
onFocusDesc((d) => { const bar = $('focusBar'), el = bar?.querySelector('.fb-desc'); if (el) el.textContent = d; if (bar) bar.title = d; });

// following a resident or taking the tour begins in the same calm way as looking closer: card and arranging step aside
function calmForFocus() {
  closeCard();
  if (isArranging()) { setArranging(false); syncArrangeUI(); }
}
export function startFollow(kind, ref) {
  calmForFocus();
  const ok = followRef(kind, ref);
  syncFocusUI();
  return ok;
}
export function toggleTourUI() {
  if (!tourOn()) calmForFocus();
  toggleTour();
  syncFocusUI();
}
// the tour keeps still while a panel is open, something is being arranged or a card is up
export const tourBusy = () => almanacOpen || isArranging() || !!card;
onTourChange(() => syncFocusUI());

export function toggleFocusUI(arg) {
  if (typeof arg === 'string') setFocusSpot(arg);
  else if (typeof arg === 'boolean') setFocusSpot(arg ? (activeFocusId() || 'pond') : null);
  else toggleFocusSpot();
  if (isFocused()) {
    closeCard();
    if (isArranging()) { setArranging(false); syncArrangeUI(); }
  }
  syncFocusUI();
}

export function syncCamHUD() {
  const ob = $('overviewBtn');
  if (ob) {
    const ov = !!cam.overview && !isFocused();
    ob.classList.toggle('on', ov);
    ob.setAttribute('aria-pressed', ov);
    ob.title = tr('hud.overview');
  }
  const focus = $('focusBtn');
  if (focus && cam.perspective) focus.title = tr('hud.angledInspect');
  const fb = $('fullscreenBtn');
  if (fb) {
    const fs = cam.edge === 'showcase';
    fb.classList.toggle('on', fs);
    fb.setAttribute('aria-pressed', fs);
    fb.title = tr(fs ? 'hud.returnDock' : 'hud.fullscreen');
    const p = fb.querySelector('path');
    if (p) p.setAttribute('d', fs
      ? 'M5.6 2.5v3.1H2.5M9.4 2.5v3.1h3.1M12.5 9.4H9.4v3.1M2.5 9.4h3.1v3.1'
      : 'M2.5 5.6V2.5h3.1M9.4 2.5h3.1v3.1M12.5 9.4v3.1H9.4M5.6 12.5H2.5V9.4');
  }
}
