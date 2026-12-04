// Art-direction versions: named looks of the same kingdom.
// Workshop Ink is the default. Earlier drawings stay selectable under Settings → Drawing
// (stored apart from the kingdom save) and the Visual Lab can pick any version with `dir=`.
// A version changes how things are painted, never where they are, what they do or how long they last, and it is never
// written to the kingdom save. Keep every version here once added, so later directions can be compared with earlier ones.
export const VERSIONS = {
  workshop: {
    name: 'Workshop Ink',
    note: 'Overlook Ink with the working kingdom made readable: the forge keeps its fire in the hearth and sends up smoke that ' +
      'thickens with the GPU, the event figures staged at buildings get clear silhouettes and lit places, and every model ' +
      'shares one slim palette-tinted charcoal contour with lighter seams and shaded faces.',
  },
  overlook: {
    name: 'Overlook Ink',
    note: 'A contoured lookout trail and slim, palette-tinted charcoal around the kingdom’s buildings, foliage, props and models.',
  },
  valley: {
    name: 'Valley Ink',
    note: 'Drawn for a higher view of the kingdom. Rebuilt farm and snow architecture, quieter material seams and connected routes through town.',
  },
  crafted: {
    name: 'Crafted Ink',
    note: 'The previous drawing: everything Living Ink draws, held to a single standard (docs/ART_BIBLE.md, "The crafted standard"). ' +
      'One upper-left light, palette-tinted shade faces, visible thickness on boards, rims and roofs, contact shadows under every post, ' +
      'wheel and trunk, ink weight by size, and layered self-shadowed clouds. Props, garden pieces and the remaining painted ' +
      'landmarks (bell tower, elder oak, market, library, observatory...) are redrawn to match the houses.',
  },
  living: {
    name: 'Living Ink',
    note: 'The model rebuild (the default before Crafted Ink): everything Inkwell draws, plus a forge fire that curls, licks and lights its hearth, ' +
      'and cameos and event characters rebuilt as jointed 2.5D models (parts, pivots, materials and animation clips in ' +
      'public/js/models/) that turn with the camera and can be edited live in the Visual Lab model workspace.',
  },
  inkwell: {
    name: 'Inkwell',
    note: 'The first redesign (the default before Living Ink): a hand-inked storybook kingdom. Confident warm-ink contours and hard cel shadows instead of ' +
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
export const DEFAULT_DIR = 'workshop';
export const DIR_KEY = 'coreDefender.artDir';
const browser = typeof location !== 'undefined';
const q = new URLSearchParams(browser ? location.search : '');
const lab = browser && q.get('lab') === '1' && window.CD_LAB === true;
// The Lab names a version per frame. A normal page reads the player's choice.
const want = lab ? q.get('dir') : !browser ? null : (() => { try { return localStorage.getItem(DIR_KEY); } catch (_) { return null; } })();
// Players see one drawing only: Workshop Ink. The earlier looks stay in the code for the Visual Lab's comparisons.
export const PLAYER_DIRS = ['workshop'];
const allowed = lab ? Object.keys(VERSIONS) : PLAYER_DIRS;
export const DIR = allowed.includes(want || '') ? want : DEFAULT_DIR;
export const SB = DIR === 'storybook';
// Workshop Ink is Overlook Ink plus its own fixes: every Overlook path stays on, and WORKSHOP switches the new work in
export const WORKSHOP = DIR === 'workshop';
export const OVERLOOK = WORKSHOP || DIR === 'overlook';
export const VALLEY = OVERLOOK || DIR === 'valley';
// Crafted Ink is Living Ink held to one standard: CRAFT switches the shared standard and the redrawn holdovers in
export const CRAFT = VALLEY || DIR === 'crafted';
// Living Ink is Inkwell plus rebuilt models: every Inkwell path stays on, and RIG switches the rebuilt fire and models in
export const RIG = DIR === 'living' || CRAFT;
export const IW = DIR === 'inkwell' || RIG;
// Settings: remember the choice outside the kingdom save, then reload (sprites, palettes and caches are built per look)
export function setArtDir(id) {
  if (!PLAYER_DIRS.includes(id) || id === DIR) return;
  try { localStorage.setItem(DIR_KEY, id); } catch (_) {}
  location.reload();
}
