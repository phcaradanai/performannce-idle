// Art-direction versions: named looks of the same kingdom.
// `inkwell` is the game's art and the default. `current` (the soft painted look shipped before the redesign) and
// `storybook` stay selectable: a player can switch back in Settings → Art style (stored apart from the kingdom save,
// under `coreDefender.artDir`), and the Visual Lab picks any version per frame with `dir=`.
// A version changes how things are painted, never where they are, what they do or how long they last, and it is never
// written to the kingdom save. Keep every version here once added, so later directions can be compared with earlier ones.
export const VERSIONS = {
  inkwell: {
    name: 'Inkwell',
    note: 'The redesign (default): a hand-inked storybook kingdom. Confident warm-ink contours and hard cel shadows instead of ' +
      'soft gradients; redrawn crooked cottages, a chunky keep, striped towers and scalloped trees; big-headed villagers ' +
      'with readable trades and faces; props that tell who lives where; a richer palette; and a staged headliner for the ' +
      'Starlight Concert.',
  },
  current: { name: 'Classic', note: 'The soft painted look before the redesign: gradient volumes, no contour lines.' },
  storybook: {
    name: 'Storybook Ink',
    note: 'Experiment on the classic art: a palette-ink contour and a lifted value around every figure, bolder trade cues and faces at dock size, ' +
      'a quieter far landscape so the town leads, lived-in details on homes, and a staged visit for the bard (golden plume, ' +
      'motley half-cape, a bow with paper confetti on arrival, a glint running up the lute).',
  },
};
export const DEFAULT_DIR = 'inkwell';
export const DIR_KEY = 'coreDefender.artDir';
const browser = typeof location !== 'undefined';
const q = new URLSearchParams(browser ? location.search : '');
const lab = browser && q.get('lab') === '1' && window.CD_LAB === true;
// the Lab names a version per frame; a normal page reads the player's choice (only `inkwell` and `current` are offered)
const want = lab ? q.get('dir') : !browser ? null : (() => { try { return localStorage.getItem(DIR_KEY); } catch (_) { return null; } })();
const allowed = lab ? Object.keys(VERSIONS) : ['inkwell', 'current'];
export const DIR = allowed.includes(want || '') ? want : DEFAULT_DIR;
export const SB = DIR === 'storybook';
export const IW = DIR === 'inkwell';
// Settings: remember the choice outside the kingdom save, then reload (sprites, palettes and caches are built per look)
export function setArtDir(id) {
  if (!['inkwell', 'current'].includes(id) || id === DIR) return;
  try { localStorage.setItem(DIR_KEY, id); } catch (_) {}
  location.reload();
}
