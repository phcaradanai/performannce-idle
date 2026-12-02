// Scenic view: the interface recedes and the kingdom is simply watched. The HUD fades to nothing (it comes back when the
// pointer visits it), small notices keep only what is urgent, and at most one thought bubble floats at a time.
// A display preference only: it lives in this browser's storage and never touches the save.
import { t as tr } from './i18n.js';
import './scenic-text.js';

const KEY = 'cd-scenic';
export const scenic = { on: false };
const subs = new Set();

function paint() {
  document.body.classList.toggle('scenic', scenic.on);
  const b = document.getElementById('scenicBtn');
  if (b) { b.classList.toggle('on', scenic.on); b.setAttribute('aria-pressed', scenic.on); b.title = tr(scenic.on ? 'hud.scenic.on' : 'hud.scenic'); }
  for (const fn of subs) fn(scenic.on);
}
export function setScenic(on) {
  scenic.on = !!on;
  try { localStorage.setItem(KEY, scenic.on ? '1' : '0'); } catch { /* private mode: just this session */ }
  paint();
  return scenic.on;
}
export const toggleScenic = () => setScenic(!scenic.on);
export const onScenicChange = (fn) => { subs.add(fn); return () => subs.delete(fn); };

try { scenic.on = localStorage.getItem(KEY) === '1'; } catch { /* default off */ }
// the button lives in static markup that is already parsed when modules run
paint();
