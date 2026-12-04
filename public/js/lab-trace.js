// What the renderer actually drew, recorded only while the Visual Lab's coverage check turns it on (off in play: one
// boolean test per sprite request, scene item and click target). lab-assets.js compares it with the Lab's catalog, so
// a new asset the game draws but the Lab cannot open is flagged.
export const TRACE = { on: false, sprites: new Set(), items: new Set(), hits: new Set() };
export function traceReset() { TRACE.sprites.clear(); TRACE.items.clear(); TRACE.hits.clear(); }
