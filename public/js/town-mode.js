// Which fullscreen town is drawn. The rebuilt town (the Lantern Vale blueprint in town.js) is the game's layout.
// The Visual Lab can still draw the previous fullscreen layout, with its earlier camera envelope, for matched
// comparisons: add `town=legacy` to a Lab frame. Nothing here is ever saved, and the stored placements are the same
// in both towns (houses, towers, sites and projects keep their coordinates).
const browser = typeof location !== 'undefined';
const q = new URLSearchParams(browser ? location.search : '');
const lab = browser && q.get('lab') === '1' && window.CD_LAB === true;
export const TOWN_LEGACY = lab && q.get('town') === 'legacy';
// The Lab's Blueprint view draws the plan (districts, routes, yards, terrace heights, doors, camera limits) over the scene: bp=1.
export const TOWN_BLUEPRINT = lab && q.get('bp') === '1';
