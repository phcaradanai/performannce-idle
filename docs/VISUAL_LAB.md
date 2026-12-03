# CORE DEFENDER — Visual Lab

The Lab lets you see any asset, event, animation or scene on demand, using the real production code, without waiting
for a random encounter and without touching anyone's save. Use it before and after every visual change.

```
PORT=7788 node server/server.js        # the core-defender-dev launch entry
http://localhost:7788/lab.html
```

Because the sandbox is sealed (see *Safety*), it is designed to run beside a live kingdom on 7777 too. So far it has only
been exercised on 7788. The Lab is a developer tool, so its own controls are in English only; the game frames inside
it still follow `lang`.

## What it does

| Area | What you get |
| --- | --- |
| **Compare** | One or more live game frames side by side: Showcase, Normal vs Watercolor, four palettes, four hours, five dock sizes (1600×230 to 285×800), bottom strip in both modes, four provinces, four seasons. |
| **Look controls** | Palette, art mode, time of day (frozen), season, weather (held), province, display mode, language, *Kingdom* (`full` = everything built, met and owned; `young` = a brand-new save). A frame keeps its own comparison setting (the "ember" frame stays ember). |
| **Catalog** | Every inspectable thing, read from the game's registries (≈420 items): visitors, cameos, Easter eggs, wonders, glass moments, sightings and sky events, rare creatures, celebrations, spectacles and sky charms, every foe (and its elite), every expedition destination × stage, companions, ambience, every Atelier item by slot, grand-work styles, weather, provinces, Rift packs, focus places, telemetry scenarios. Click to trigger in every frame. |
| **Calm** (on by default) | Holds random arrivals (visitors, cameos, sightings, glass moments, sky events, spectacles, the nightly starry roll) so only what you trigger is on screen. Villagers, waves and ambient life carry on. |
| **Same start everywhere** | `Math.random` is one seeded stream in the Lab. A reload paints the same kingdom, and each trigger reseeds first, so every compared frame starts the event the same way. |
| **Storyboard** | Runs a whole catalog group in turn and keeps stills at chosen times (e.g. `1,3.5,7` s) in one table. |
| **Contact sheets** | Production painters on one ground line at **true relative size** beside a 1-unit reference villager: guests, mobs, villagers, companions (with Biscuit), farm animals, heroes, guardians, expedition NPCs, buildings, province props (coast, dune, tundra: the igloo lives here), trees. Each cell is cropped to what the model paints. **View** switches Side and Top (vertical docks); **Game size** sets the scale to the first frame's real pixels per unit; *Silhouette* fills them with ink for the squint test. See [MODEL_BIBLE.md](MODEL_BIBLE.md). |
| **Gallery** | Every item of a catalog group pulled out of the scene **one by one**, for judging model and art direction up close: visitors, cameos, Easter eggs, wonders, glass moments, sky events, creatures, celebrations, spectacles, foes, companions, cosmetics, anything in the catalog. A dedicated showcase frame renders at **Detail** 1×, 2× (default) or 3× resolution with the look settings above; for each item it resets, watches the quiet scene for a second (whatever moves then is not the item), triggers it, and keeps the largest changed region over the chosen times (cameos cross the screen, so one moment is not enough). Each tile shows a **cut-out** (unchanged pixels removed, on checker paper) beside the in-context crop at native size (*with its surroundings*, on by default, shows that crop). While it captures, the kingdom and the sky's clock are held (`W.live.labHold`, runtime only, never saved) so villagers, road traffic and drifting clouds are not mistaken for the item; the item's own system keeps running. Celebrations, spectacles and Easter eggs are staged with villagers, so those groups run with the kingdom live. Nearby pieces are joined (three owl wagons come out as one procession); slow arrivals get later looks (12 s, 20 s) only when nothing has appeared by the last chosen time. If the changed region covers over half the frame the item is retried once; an item with no visible change comes back as the whole frame, sharp, labelled *whole frame*. One capture runs at a time (the buttons are disabled meanwhile). *Capture every group* runs them all. It keeps rendering while another tab is open. |
| **Version** (art direction) | Picks a named look from `js/artdir.js` for every frame: **Current** (the shipped art, always the default) or **Storybook Ink**, and any later direction. Versions change only how things are painted, never where they are, what they do or how long they last. Only a Lab frame can paint a non-current version (`dir=` is ignored without `lab=1` and the sealed guard), and it is never saved. Every version stays in the list, so later directions can be compared with earlier ones. |
| **Version presets** | *Versions side by side*: a 960×540 showcase per version. *Versions · docks · modes*: every version × Normal and Watercolor, in the 1600×230 bottom dock and the 330×800 vertical dock. Both start **held** (see below) so their frames stay matched. |
| **Hold all / Run all, +5 s** | A held frame pauses the whole kingdom (villagers, guests, events, weather, telemetry and the sky's clock). **+5 s** steps every frame together in fixed 0.1 s ticks, interleaved across frames, so the same visitor or event is at the same age, pose and place in each version. Trigger an event in every frame (catalog click), then step to the moment you want to compare. |
| **Inventory** | The live registry listing, as Markdown, for `docs/INVENTORY.md`. |
| **Copy link** | The URL hash reproduces the view: `lab.html#preset=palettes&day=0.8&season=3&weather=storm`. `&sheet=mobs&ks=40&view=top` opens a contact sheet; `&bare=1` hides the controls for screenshots; `&gallery=cameos` opens the Gallery and captures that group. |

## Console API (inside any frame)

A frame is `index.html?lab=1&embed=1&edge=showcase|bottom|top|left|right` plus `art`, `pal`, `day`, `season`,
`weather`, `loc`, `ui`, `fixture`, `calm=0`, `freeze=0`, `live=1` (real telemetry), `dir=` (art-direction version),
`hold=1` (start held) and the older `qa=` keys. In it:

```js
LAB.look({ pal: 'ember', art: 'classic', day: 0.8, season: 3, weather: 'storm', loc: 'coast', ui: 'full', lang: 'th', glow: 0.5 })
LAB.run('guests', 'mecha');            LAB.run('expeditions', 'ocean:boss');   LAB.reset();
LAB.catalog();   LAB.sheet('mobs', canvas, { ks: 40, view: 'top', silhouette: true });   LAB.measure('guests', 40, 'top');
await LAB.sweep({ wait: 700 });        // smoke test: triggers every item, returns anything that threw
LAB.snap(360);   LAB.inventory();      LAB.state();
await LAB.gallery('celebrations', { only: ['fireworks'], times: [1, 2.5, 4.5, 7] })   // → items: { name, box, url (crop), cut (cut-out PNG), ks }
```

`LAB.measure(family)` returns `[name, height, width, lift]` in reference-villager heights (opaque pixels only). Use it to
check a new figure against the scale table in the Art Bible.

Matched comparison between frames (what the version presets and **+5 s** do):

```js
LAB.hold(true);                        // pause everything: kingdom, events, telemetry, sky clock (runtime only)
LAB.run('guests', 'bard');             // the same trigger in every frame
for (let i = 0; i < 520; i++) for (const f of frames) f.contentWindow.LAB.advance(0.1);   // interleaved, 52 s
```

`LAB.advance(secs)` reseeds the frame's random stream from the game clock and zeroes render-paced accumulators before
stepping, so frames stepped together stay identical. Step them **interleaved** in 0.1 s ticks: a few systems still read
the wall clock, and one long `advance(52)` per frame in turn lets them drift.

## Safety (why the Lab cannot hurt a save)

`js/lab-guard.js` runs before any module when the URL has `lab=1`:

- every non-GET request to `/api/*` (save, chronicle, album, prefs, perf) is answered locally and never reaches the server;
- boot reads of the save, chronicle, album and window prefs return empty answers, and the legacy-save import is skipped;
- every `coreDefender.*` localStorage key lives in memory for that page only (nothing written, the real save never read);
- the live telemetry stream (`EventSource`) is only opened with `live=1`, and the server's other GET routes are read-only;
- `sendBeacon`, `confirm` and `alert` are inert. `main.js` also pauses saving and seeds the sandbox kingdom from `js/lab.js`.

Normal pages pay nothing: the guard returns at once without `lab=1`, and `lab.js` is only imported in Lab mode.

## Extending it

New content usually appears by itself, because the catalog is built from the registries (`GUESTS`, `cameos`, `MOBS`,
`CELEBRATIONS`, `SPECTACLES`, `MOMENT_KEYS`, `COSMETICS`, `DESTS`, `WORKS`, `PACKS`, …). If you add a new *kind* of thing:

1. give it a debug starter next to its system (most have one: `guestDebug.start`, `wonderDebug.start`, …);
2. add one `G(...)` group in `catalog()` in `js/lab.js`, and, if it is a figure, one entry in `FAMILIES`;
3. if it depends on saved state, make sure the `full` fixture in `seed()` owns or unlocks it.

Run `LAB.sweep()` once afterwards: an empty error list means every item still starts and draws.
