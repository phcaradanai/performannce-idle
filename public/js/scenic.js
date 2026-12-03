// Display modes. The kingdom is the picture; the interface is a frame the player chooses how much of to see:
//   quiet   (default) a resource strip, a few icons and tiny badges at the edges, nothing over the scenery
//   scenic            almost no interface at all: the view is simply watched, and the controls return when the pointer visits
//   full              for management: the realm line, fuller notices and offers with their explanations
// A display preference only: it lives in this browser's storage (so it travels with Export / Import Save as a setting)
// and never touches the kingdom itself.
import { t as tr } from './i18n.js';
import './scenic-text.js';

const KEY = 'coreDefender.uiMode', MID = 'cd-ui', OLD = 'cd-scenic';
export const MODES = ['quiet', 'scenic', 'full'];
export const scenic = { on: false, mode: 'quiet' };   // `on` is true in scenic mode only
const subs = new Set();

function paint() {
  const b = document.body;
  b.classList.toggle('scenic', scenic.on);
  b.classList.toggle('ui-full', scenic.mode === 'full');
  const btn = document.getElementById('scenicBtn');
  if (btn) {
    const next = MODES[(MODES.indexOf(scenic.mode) + 1) % MODES.length];
    btn.dataset.mode = scenic.mode;
    btn.classList.toggle('on', scenic.mode !== 'quiet');
    btn.setAttribute('aria-pressed', scenic.mode !== 'quiet');
    btn.title = tr('hud.mode.' + scenic.mode) + ' · ' + tr('hud.mode.next', { m: tr('hud.mode.name.' + next) });
  }
  for (const fn of subs) fn(scenic.mode);
}
export function setMode(mode) {
  scenic.mode = MODES.includes(mode) ? mode : 'quiet';
  scenic.on = scenic.mode === 'scenic';
  try { localStorage.setItem(KEY, scenic.mode); } catch { /* private mode: just this session */ }
  paint();
  return scenic.mode;
}
export const cycleMode = () => setMode(MODES[(MODES.indexOf(scenic.mode) + 1) % MODES.length]);
// older callers: scenic view on / off (off returns to the quiet default)
export const setScenic = (on) => setMode(on ? 'scenic' : 'quiet');
export const toggleScenic = () => setScenic(!scenic.on);
export const onScenicChange = (fn) => { subs.add(fn); return () => subs.delete(fn); };

try {
  const saved = localStorage.getItem(KEY);
  const mid = localStorage.getItem(MID);
  scenic.mode = MODES.includes(saved) ? saved : MODES.includes(mid) ? mid : localStorage.getItem(OLD) === '1' ? 'scenic' : 'quiet';
  scenic.on = scenic.mode === 'scenic';
  if (!MODES.includes(saved) && scenic.mode !== 'quiet') localStorage.setItem(KEY, scenic.mode);   // an older key was migrated: keep it under the key Export / Import Save carries
} catch { /* default quiet */ }
// the button lives in static markup that is already parsed when modules run
paint();
