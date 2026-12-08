// Houses are pinned apps. This is the one place that joins the two worlds:
//  * the economy's six cottage plots (S.houses, saved as levels only) and the player's pins (prefs, see pins.js)
//  * pinning gives the app a free first-level home on its plot; unpinning takes that free home away again. A home the
//    player improved (level 2+) stays as an empty home that still pays its tax, so nothing they bought is ever lost.
//  * a plot with no home draws nothing at all: no placeholder house, no "for sale" sign
//  * what a house shows of its app (running or not, how hard it works) is read from the roster, live or simulated
import { S } from './world.js';
import { tele } from './telemetry.js';
import { roster } from './roster.js';
import { pinList, pinAtPlot, plotOfPin, onPins } from './pins.js';

export const plotIndex = (h) => S.houses.indexOf(h);
// a pinned app moves into its plot: the home exists as soon as it is pinned (idempotent, cheap: at most six plots)
export function syncPinnedHomes() {
  for (const p of pinList()) { const h = S.houses[plotOfPin(p)]; if (h && h.lvl <= 0) h.lvl = 1; }
}
onPins((_, gone) => {
  for (const p of gone) { const h = S.houses[plotOfPin(p)]; if (h && h.lvl === 1) h.lvl = 0; }
});

// what a house tells about its app: { pin, g, state: 'on' | 'off' | 'unknown', level 0..2, cpu, mem }
// level is how hard the app works by the pin's own metric (processor or memory): 0 idle, 1 working, 2 hard
const CPU_BIN = [0.5, 6], RAM_BIN = [300, 1500];
export function homeOf(h) {
  const pin = pinAtPlot(plotIndex(h));
  if (!pin) return null;
  const real = tele.mode === 'live' && roster.live;
  const g = real ? roster.byKey.get(pin.key) || null : null;
  const state = !real ? 'unknown' : g ? 'on' : 'off';
  const cpu = g ? g.cpu : 0, mem = g ? g.mem : 0;
  const v = pin.metric === 'ram' ? mem : cpu, bin = pin.metric === 'ram' ? RAM_BIN : CPU_BIN;
  const level = state !== 'on' ? 0 : v >= bin[1] ? 2 : v >= bin[0] ? 1 : 0;
  return { pin, g, state, level, cpu, mem };
}
