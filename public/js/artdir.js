// Art-direction versions: named looks the Visual Lab can compare side by side.
// `current` is the game's art and always the default. Another version is chosen per page with `dir=` in the URL, and
// only inside the Lab's sealed sandbox (`lab=1`, after lab-guard.js): a normal page always paints `current`. A version
// is never saved. It changes how things are painted, never where they are, what they do or how long they last.
// Keep every version here once added, so later directions can still be compared with earlier ones.
export const VERSIONS = {
  current: { name: 'Current', note: 'The shipped art: soft painted volumes, no contour lines (the Art Bible baseline).' },
  storybook: {
    name: 'Storybook Ink',
    note: 'Illustrated read: a palette-ink contour and a lifted value around every figure, bolder trade cues and faces at dock size, ' +
      'a quieter far landscape so the town leads, lived-in details on homes, and a staged visit for the bard (golden plume, ' +
      'motley half-cape, a bow with paper confetti on arrival, a glint running up the lute).',
  },
};
const q = new URLSearchParams(location.search);
const want = q.get('lab') === '1' && window.CD_LAB === true ? q.get('dir') : null;
export const DIR = Object.hasOwn(VERSIONS, want || '') ? want : 'current';
export const SB = DIR === 'storybook';
