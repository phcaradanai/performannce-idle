# CORE DEFENDER — Visual Lab

The Lab lets you see any asset, event, animation or scene on demand, using the real production code, without waiting
for a random encounter and without touching anyone's save. Use it before and after every visual change.

```
PORT=7788 node server/server.js        # the core-defender-dev launch entry
http://localhost:7788/lab.html
CD_LAB_WRITE=1 PORT=7788 node server/server.js   # also lets the model workspace save model files
```

Because the sandbox is sealed (see *Safety*), it is designed to run beside a live kingdom on 7777 too. So far it has only
been exercised on 7788. The Lab is a developer tool, so its own controls are in English only; the game frames inside
it still follow `lang`.

## What it does

For the current art pass, open **Overlook vs Valley · widest** or **Overlook vs Valley · close-up**.
Both Classic frames start held with the same camera pose, viewport, palette, season and weather. Select **Show in scene**
to put an asset on screen, or **Close up in scene** to follow it with the
game's focus camera. Use **Run all** or the event step controls to watch
an action in both versions.

- [Widest matched view](http://localhost:7788/lab.html?compare=wide#preset=overlook&day=0.45)
- [Matched overlook close-up](http://localhost:7788/lab.html?compare=close#preset=overlookClose&day=0.45)
- [Cozy Barn level 3](http://localhost:7788/lab.html#preset=overlook&asset=barn&variant=3)
- [Frostmere Igloo](http://localhost:7788/lab.html#preset=overlook&asset=pprop:igloo&loc=tundra&season=3)
- [Starlight Concert](http://localhost:7788/lab.html#preset=overlook&asset=celeb:concert&day=0.73)

The Workshop Ink fixes (see the Art Bible's *Workshop Ink*), each live:

- [Forge · GPU low, medium, high](http://localhost:7788/lab.html#preset=forgeGpu&art=classic) and [Workshop vs Overlook at full GPU](http://localhost:7788/lab.html#preset=forgeVs&art=classic)
- [Mine yard · storage low, medium, high](http://localhost:7788/lab.html#preset=mineDisk&art=classic)
- [Castle and pond · panned to the castle end](http://localhost:7788/lab.html#preset=castleEnd&art=classic) (Showcase 1440×820, fullscreen 1920×1080, 1280×720)
- [Events at the forge · playing size](http://localhost:7788/lab.html#preset=forgeEvents&art=classic) and [Starlight Concert · Workshop vs Overlook](http://localhost:7788/lab.html#preset=concertVs&art=classic)
- [Creatures contact sheet](http://localhost:7788/lab.html#sheet=mobs&ks=100&art=classic) (foe contours, golem, wraith)
- [Animals](http://localhost:7788/lab.html#sheet=animals&ks=90&art=classic), [companions](http://localhost:7788/lab.html#sheet=companions&ks=90&art=classic) and [wildlife](http://localhost:7788/lab.html#sheet=wildlife&ks=70&art=classic) (fox family, deer, white stag, tortoise, owl, dragonling) with the shared contour
- [Town critters](http://localhost:7788/lab.html#sheet=critters&ks=38&art=classic) at playing size (and `ks=90` for detail): every habitat's critters, including the pond fauna, plaza doves and meadow butterflies. To check placement and scale, pan through the regular town scene by day, at dusk and at night.
- A single frame, full size: `index.html?lab=1&embed=1&edge=showcase&dir=workshop&art=classic&vital=gpu:high&shot=forge`
  (also `vital=disk:low|medium|high&shot=mine`, `shot=castle`, `play=concert`)

| Area | What you get |
| --- | --- |
| **Assets** (the catalog) | Everything the game draws: 513 entries in 16 categories players recognise (Buildings, Farm, Props, Vegetation, Terrain, Sky, Weather, Effects, Characters, Creatures, Cameos, Events, Atelier, Grand works, Provinces, Scenes & tools). Each entry has the game's own name (its `tr()` label), common aliases and its visually distinct states: upgrade levels, house styles, coats, elites. It is built from the registries in `js/lab-assets.js`, so new content appears by itself. |
| **Search** | Results are ranked: exact name, then alias, then prefix and word matches. *barn* puts the Cozy Barn first, *igloo* the tundra igloo, *aurora* the sky event. **Enter** opens the first result and **Esc** clears the box. The trigger buttons below filter with the same query. |
| **Inspector** | Opens above the frames when you click an entry. You get: <ul><li>a **live preview** per frame, so versions compare side by side, painted by the real painter on a plain ground. **Close-up** paints it large (not enlarged); **Game size** uses the first frame's real scale with pixels enlarged 3×.</li><li>**Side/Top** view, a **State** picker for upgrade levels, and **Classic/Watercolor** in one click.</li><li>Beside the preview, the **live frame cropped to where the thing stands**, ringed.</li><li>**◎ Show in scene**: applies what the thing needs to appear (province, season, hour, weather, a built level or an unlock in the sandbox) and runs it if it is an event. The header controls follow.</li><li>**🔍 Close up in scene**: the game's own focus camera. Things in front of it fade, as they do for players.</li><li>For events: **▶ Trigger**, **❚❚ Pause**, **⟲ Replay** and **⏭ +0.5 s**, across every frame.</li><li>**✎ Edit model** opens a rigged asset in the model workspace. **⤓ Save PNG** is optional.</li></ul>It works in the `young` kingdom too: the Barn opens there, and can be shown in the scene before it is built. |
| **Asset links** | `lab.html#asset=barn` opens the Barn and `#asset=barn&variant=3` opens it at Lv 3. Others: `#asset=pprop:igloo`, `#asset=moment:aurora`, `#asset=cameo:steamTrain`. Editing the hash opens another asset without a reload. `&q=tower` pre-fills the search. |
| **Compare** | One or more live game frames side by side: Showcase, Normal vs Watercolor, four palettes, four hours, five dock sizes (1600×230 to 285×800), bottom strip in both modes, four provinces, four seasons. |
| **Look controls** | Palette, art mode, time of day (frozen), season, weather (held), province, display mode, language, *Kingdom* (`full` = everything built, met and owned; `young` = a brand-new save). A frame keeps its own comparison setting (the "ember" frame stays ember). |
| **Triggers** (the first catalog) | Every inspectable thing, read from the game's registries (≈420 items): visitors, cameos, Easter eggs, wonders, glass moments, sightings and sky events, rare creatures, celebrations, spectacles and sky charms, every foe (and its elite), every expedition destination × stage, companions, ambience, every Atelier item by slot, grand-work styles, weather, provinces, Rift packs, focus places, telemetry scenarios. Click to trigger in every frame. |
| **Calm** (on by default) | Holds random arrivals (visitors, cameos, sightings, glass moments, sky events, spectacles, the nightly starry roll) so only what you trigger is on screen. Villagers, waves and ambient life carry on. |
| **Same start everywhere** | `Math.random` is one seeded stream in the Lab. A reload paints the same kingdom, and each trigger reseeds first, so every compared frame starts the event the same way. |
| **Storyboard** | Runs a whole catalog group in turn and keeps stills at chosen times (e.g. `1,3.5,7` s) in one table. |
| **Contact sheets** | Production painters on one ground line at **true relative size** beside a 1-unit reference villager: guests, mobs, villagers, companions (with Biscuit), farm animals, heroes, guardians, expedition NPCs, buildings, province props (coast, dune, tundra: the igloo lives here), trees. Each cell is cropped to what the model paints. **View** switches Side and Top (vertical docks); **Game size** sets the scale to the first frame's real pixels per unit; *Silhouette* fills them with ink for the squint test. See [MODEL_BIBLE.md](MODEL_BIBLE.md). |
| **Gallery** | Every item of a catalog group pulled out of the scene **one by one**, for judging model and art direction up close: visitors, cameos, Easter eggs, wonders, glass moments, sky events, creatures, celebrations, spectacles, foes, companions, cosmetics, anything in the catalog. A dedicated showcase frame renders at **Detail** 1×, 2× (default) or 3× resolution with the look settings above; for each item it resets, watches the quiet scene for a second (whatever moves then is not the item), triggers it, and keeps the largest changed region over the chosen times (cameos cross the screen, so one moment is not enough). Each tile shows a **cut-out** (unchanged pixels removed, on checker paper) beside the in-context crop at native size (*with its surroundings*, on by default, shows that crop). While it captures, the kingdom and the sky's clock are held (`W.live.labHold`, runtime only, never saved) so villagers, road traffic and drifting clouds are not mistaken for the item; the item's own system keeps running. Celebrations, spectacles and Easter eggs are staged with villagers, so those groups run with the kingdom live. Nearby pieces are joined (three owl wagons come out as one procession); slow arrivals get later looks (12 s, 20 s) only when nothing has appeared by the last chosen time. If the changed region covers over half the frame the item is retried once; an item with no visible change comes back as the whole frame, sharp, labelled *whole frame*. One capture runs at a time (the buttons are disabled meanwhile). *Capture every group* runs them all. It keeps rendering while another tab is open. |
| **Version** (art direction) | Picks a named look from `js/artdir.js` for every frame: **Workshop Ink** (the game's default), **Overlook Ink**, **Valley Ink**, **Crafted Ink**, **Living Ink**, **Inkwell**, **Current** (the first look, *Original* in the game's Settings), **Storybook Ink**, and any later direction. Versions change only how things are painted, never where they are, what they do or how long they last. A Lab frame can paint any version (`dir=`); a normal page accepts only the three player versions. The choice is never written to the kingdom save. Every version stays in the list, so later directions can be compared with earlier ones. |
| **Models** (model workspace) | Every rigged cameo and event character (`js/models/`, drawn by `js/rig.js`). Choosing one, here or by clicking its cameo or event in the Catalog, opens it at once. **Previous painting** (the flat painter Inkwell and Original still use) sits beside the **Living Ink model**, at the same scale, clock and light. Drag the model to turn it and use the wheel to zoom; *Turn*, *Tilt* and *Zoom* sliders and *Game angle / Side / ¾ / Front / Top* set the camera. **Clip**, play/pause, a **Time** scrubber and **Speed** drive both views together. **Parts**: click a pivot dot or a list entry to select a part, then edit its position, rotation, scale, size fields, material, depth bias and visibility, or its animation channels (add, edit or remove `sin`/`abs`/`spin`/`keys`). *Move pivot* drags a pivot in the view. **Materials**: colour, shade, gloss, alpha and glow per material. Every edit goes into the model object inside every game frame, so the viewport, the **game-size strip** (previous and new at the first frame's real pixels per unit, 1×–3×) and the kingdom frames all change on the next frame. *Silhouette* is the squint test. **▶ In the scene** runs the asset in every frame from the current time (a cameo crosses; an event starts `sceneAt` seconds in, with its staged camera). **Versions side by side** loads a held frame per version for that comparison. **Save to file** writes `js/models/<id>.js` when the dev server runs with `CD_LAB_WRITE=1`, **Copy JSON** works everywhere, and **Revert** restores the opened state. The flat painters cannot turn, so the previous view keeps its one angle. |
| **Version presets** | *Versions side by side*: a 960×540 showcase per version. *Versions · docks · modes*: every version × Normal and Watercolor, in the 1600×230 bottom dock and the 330×800 vertical dock. Both start **held** (see below) so their frames stay matched. |
| **Crafted vs Living · Classic** | `lab.html#preset=craft&season=3`: the two earlier versions side by side in Classic, matched frame for frame. Bottom dock (1600×230) and left dock (330×800), each at day and night, plus the Starlight Concert staged in both bottom-dock frames at once (▶ Run all starts them together). |
| **Hold all / Run all, +5 s** | A held frame pauses the whole kingdom (villagers, guests, events, weather, telemetry and the sky's clock). **+5 s** steps every frame together in fixed 0.1 s ticks, interleaved across frames, so the same visitor or event is at the same age, pose and place in each version. Trigger an event in every frame (catalog click), then step to the moment you want to compare. |
| **Inventory** | The live registry listing, as Markdown, for `docs/INVENTORY.md`. |
| **Copy link** | The URL hash reproduces the view: `lab.html#preset=palettes&day=0.8&season=3&weather=storm`. `&sheet=mobs&ks=40&view=top` opens a contact sheet; `&bare=1` hides the controls for screenshots; `&gallery=cameos` opens the Gallery and captures that group; `#preset=versions&model=lumen` opens the model workspace on Lumen over one frame per version. |

## Fullscreen perspective checks

Use [Market at playing size](http://localhost:7788/lab.html#preset=perspectiveMarket) for widescreen, square and
the previous camera. The [concert](http://localhost:7788/lab.html#preset=perspectiveEvent), [Overview and ends](http://localhost:7788/lab.html#preset=perspectiveMap)
and [local inspection](http://localhost:7788/lab.html#preset=perspectiveInspect) presets reproduce the remaining checks.
Direct sandbox frames accept `shot=market|castle|rift|overview|hidden` and `camera=baseline`. For `shot=hidden`, use
`inspect=0` to start with the forge opaque. Alt-click at the worker behind the forge to make the overlapping part
of the building fade. `LAB.occlusion()` reports the active subject and its covers.

## Console API (inside any frame)

A frame is `index.html?lab=1&embed=1&edge=showcase|bottom|top|left|right` plus `art`, `pal`, `day`, `season`,
`weather`, `loc`, `ui`, `fixture`, `calm=0`, `freeze=0`, `live=1` (real telemetry), `dir=` (art-direction version),
`hold=1` (start held), `vital=<gpu|disk|cpu|net|ram>:<low|medium|high>` (holds one machine reading at that level in the
simulated custom scenario), `shot=forge|mine|castle` (frames that place the way the player's camera would: the forge a
step closer than the Showcase, the mine yard with focus occlusion on, the castle end panned until castle and pond
both fit), `play=<celebration id>` (starts it, runs it to its readable moment and frames it) and the older `qa=` keys. In it:

```js
LAB.look({ pal: 'ember', art: 'classic', day: 0.8, season: 3, weather: 'storm', loc: 'coast', ui: 'full', lang: 'th', glow: 0.5 })
LAB.run('guests', 'mecha');            LAB.run('expeditions', 'ocean:boss');   LAB.reset();
LAB.vital('gpu', 'high');              LAB.shot('mine');   LAB.shot('castle');   LAB.playEvent('celebrations', 'concert');
LAB.catalog();   LAB.sheet('mobs', canvas, { ks: 40, view: 'top', silhouette: true });   LAB.measure('guests', 40, 'top');
await LAB.sweep({ wait: 700 });        // smoke test: triggers every item, returns anything that threw
LAB.snap(360);   LAB.inventory();      LAB.state();
await LAB.gallery('celebrations', { only: ['fireworks'], times: [1, 2.5, 4.5, 7] })   // → items: { name, box, url (crop), cut (cut-out PNG), ks }
```

The asset catalog (`js/lab-assets.js`):

```js
LAB.assets.search('barn');               // ranked [{ id, name, cat, aliases, variants, need, … }]
LAB.assets.get('barn', '3');             // one entry; need = what it takes to appear in that state
LAB.assets.preview('barn', canvas, { variant: '3', view: 'top', fit: true })   // the real painter, fitted to the canvas
LAB.assets.show('pprop:igloo', { close: true })   // conditions + sandbox state + trigger, then the focus camera
LAB.assets.screenBox('barn');            // where it is on screen now, from the renderer's own click boxes
await LAB.assets.coverage();             // the coverage check below, in this frame
```

Rigged models (Living Ink frames):

```js
LAB.rig.list();                         // [{ id, name, kind, event, old }] every model; LAB.rig.modelFor('concert') → 'lumen'
LAB.rig.draw(ctx, 'lumen', { t: 1.3, clip: 'heart', yaw: 0.6 });   // the model, into any canvas (model units)
LAB.rig.drawOld(ctx, 'lumen', 1.3, 'heart');                        // the previous flat painter, same units
LAB.rig.models.lumen;  LAB.rig.touch('lumen');                      // the live object the game draws; touch after editing
// cost at game scale: time a draw in a loop
const g = document.createElement('canvas').getContext('2d'), t0 = performance.now();
for (let i = 0; i < 300; i++) { g.setTransform(14, 0, 0, 14, 150, 150); LAB.rig.draw(g, 'wyrm', { t: i / 60 }); }
(performance.now() - t0) / 300;         // ms per draw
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

## The rebuilt town (Lantern Vale)

Fullscreen shows the vale ([Perspective Bible](PERSPECTIVE_BIBLE.md)); the Lab compares it with the earlier layout and shows every district.

| Preset | What it shows |
| --- | --- |
| [`townBefore`](http://localhost:7788/lab.html#preset=townBefore) | Earlier layout (`town=legacy`) and the vale at the same state, hour and viewport: whole kingdom, market and forge, castle end, Rift end. |
| [`townBlueprint`](http://localhost:7788/lab.html#preset=townBlueprint) | The plan (`bp=1`) drawn over the live frame: districts, routes, yards, bridges. |
| [`townViews`](http://localhost:7788/lab.html#preset=townViews) | Every district: castle, market, forge, farm, gate, mine, towers, rift, jetty, practice, orchard, wilds. |
| [`townModes`](http://localhost:7788/lab.html#preset=townModes) | Classic and Watercolor, day and night, a second palette. |
| [`townDocks`](http://localhost:7788/lab.html#preset=townDocks) | The same world in the four docks (side and top views). |
| [`townProvinces`](http://localhost:7788/lab.html#preset=townProvinces) | Vale, coast, dune and tundra: the vale is its own province; the others keep the earlier lowland. |

Frame parameters: `town=legacy` paints the earlier layout (its smaller pan envelope too); `bp=1` overlays the blueprint; `dir=hearth` is the
active art version (the default; `dir=lantern` is the 30°/54° pass, `dir=town` the vale before the volume rebuild); `angle=yaw,elevation` tries another camera on
one frame (Lab only); `shot=` accepts `overview|market|castle|rift|farm|gate|towers|jetty|practice|orchard|wilds` besides the earlier names;
`loc=` picks the province and `day=` the hour. In the game, `CD.focus.set('town.lake'|'town.orchard'|'town.wilds')` frames a habitat and
`CD.focus.hits()` lists the critters on screen to tap (`crit:<id>`); `CD.pan(dx, dy)` and `CD.overview()` move the camera.

Coverage: the nine `town:*` Terrain entries and `town:life` are marked `fullscreen: true`. The docks do not draw the vale, so the check defers them in the docks and
proves them in the **showcase** frame (1280×720), which the CLI now always keeps in the run (`deferred` in `tools/lab-coverage.mjs`). The perspective sprite
families the vale adds (`persp:*`) are claimed in `SPRITE_CLAIM`.

## Stage: the four anchors in one frame, and its audit

[`stage`](http://localhost:7788/lab.html#preset=stage) frames the **Cottage, Mine, Tower and Gate together with a moving ore cart** in one live Classic frame (`shot=stage`: the mine
is fed so its cart runs), in Townwright, Lantern and Hearth with the same viewport, hour, seed and held state. It is the frame the art direction is judged on:
can the mine entrance, the tower balcony, the cottage door and the gate be recognised at a glance, and do their bases sit on the same ground?

`node tools/stage-audit.mjs [base-url] [--dirs=town,lantern,hearth] [--secs=6] [--w=1440 --h=900] [--json]` drives that scene in headless Chrome (the
dev server must be running) and measures instead of eyeballing:

| Check | What it measures |
| --- | --- |
| anchor | the sprite's drawn centre and foot against its projected base and hit box (px) |
| contact | the share of the strip under each sprite's base that is a soft, dark, translucent shadow |
| light | whether the left half of the tower's shaft and of the hill is lighter than the right (one warm light from the upper left) |
| pivot | the cart's heading against the rail under it, and how far its four wheels are from the two rails over a full loop, on straights and in bends |
| occlusion | after focusing the mine, which covers fade (`LAB.occlusion()`) |
| frame | the game's own per-frame cost (`CD.UI.perf.ms`) while the cart runs and the camera drifts, plus a CPU profile bucketed by file: sprite painters, scene drawing, ground and camera, simulation, GC, idle, and the browser's own raster |

Read the numbers as relative: headless Chrome here has no GPU, and a busy machine moves every figure together (re-run, and alternate versions). Last
run (Stage, 1440×900, 6 s): anchors within 0.5 px; contact shadow under all four bases; tower and hill lit from the left in Hearth (the tower's shaft did not read lighter on the left in
Townwright or Lantern); cart heading exact, wheels on the rails on straights and up to 0.17 units off in bends; frame 15.6 / 15.1 / 15.3 ms
(Townwright / Lantern / Hearth); sprite painters and blits 0.4–0.7 % of the profile, idle 81 %. The
[Perspective Bible](PERSPECTIVE_BIBLE.md) records what that means for the rendering technique (no PixiJS or Three.js was needed).

[`minegate`](http://localhost:7788/lab.html#preset=minegate) is the district frame at ordinary playing zoom (`shot=minegate`: Classic, 32 px per unit, the mine yard busy).
`node tools/minegate-audit.mjs [base-url] [--district=minegate|forge|market|castle|towers|rift|farm|jetty|practice|orchard|wilds] [--pal=meadow,ember,seaglass,plum] [--times=day,night] [--art=classic|watercolor] [--overlay=dir] [--json] [--strict] [--pre=js]` measures it in every palette by day and night (`--art=watercolor` measures the Watercolor look; the calm-patch threshold was calibrated on Classic and the Watercolor grain lifts the frame's median saliency by about 20 %; its rest check prints OPEN in several frames where Classic passes, the cause is not established, and the tool is not recalibrated for it, see the Art Bible):
whether the mine mouth, gate door, cottage door and archer read, whether the two entrances lead the eye over the landmarks, whether the gatehouse hides the mine or its rail loop, and how far the nearest
calm patch is (`--pre=js` runs a what-if snippet in the sealed page first, for example hiding some dressing). The Art Bible (*Mine–Gate eye order*) gives the thresholds; `base-url` can be a second server running another tree, for before/after runs.
`--district` runs the same measures on another district's frame, which the Lab shows as `shot=d-<name>` (`d-market`, `d-forge`, `d-castle`, `d-farm`, `d-gate`, `d-towers`, `d-rift`, `d-jetty`, `d-practice`, `d-orchard`, `d-wilds`: the town's own district views at ordinary zoom, a medium-busy disk); the hero, key details and competing landmarks of each are listed at the top of the tool (`DIST_CODE`) and in the Art Bible (*The same criterion, applied to the rest of the town*). A district may also list `info` landmarks (peers in the same district, or neighbours of a quarter with no landmark of its own): their order against the hero is printed as `unscored-vs-N-landmarks` and never fails the run.

Matched captures of the Lantern pass against Hearth (stage, triad, mine, towers, forge, castle, overview, night, Watercolor, a second palette, both docks, the concert) are in
`docs/art/hearth/`; the capture helper opens each as `index.html?lab=1&embed=1&ui=quiet&hold=1&art=classic&day=0.45&edge=…&dir=…&shot=…` and overrides only the
parameter being compared (a repeated parameter is ignored: the first copy wins).

## Coverage check

Use `node tools/lab-coverage.mjs --quick` to check search, stills, upgrade
states, world placement, event triggers and the painter registry while
iterating. Omit `--quick` for the live-render check. That check can retry a
sky event in the showcase when neither dock shows its full effect.

```
node tools/lab-coverage.mjs                         # dev server on 7788; for another port pass its base:
node tools/lab-coverage.mjs http://localhost:7789
```

Headless Chrome opens two docks: the bottom dock (1600×230, side view) and the left dock (330×800, top view). It runs
`LAB.assets.coverage()` in each. An entry counts as covered only when it can be:

- **found**: searching its own name returns it;
- **opened**: every state paints visible pixels with the real painter, and every trigger runs;
- **rendered**: proven by one of these, in order:
  - *painter*: a still or one of its states paints visible pixels with the real painter;
  - *drawn in the live scene*: the renderer's own trace (depth-sorted items, click boxes, sprites) shows it while the
    Lab walks every province, summer and winter, day and night, or its click box is on screen once revealed;
  - *triggered and seen*: an event is triggered in the live frame (the kingdom keeps running, since its systems run
    the event). It counts when one of its own painters draws, or something new draws that the calm frames before the
    trigger did not. That can be a named function, an inline closure (told apart by its line), a click box or an
    occlusion item. It can also count by a change of more than 24 tiles in the first two seconds. Background drawing is
    learned first, in every province by day and by night: the sky cache refreshing, foes walking in, the renderer's own
    traffic. It never counts.
  - *conditions applied and seen*: a setting or a condition (a cosmetic, a weather, a sky charm off, a season, an hour,
    a province) is set to another value of its kind first. It is then compared on a held frame, where nothing else
    moves: more than 120 changed pixels at full size.

  The full render check runs in the bottom dock. The left dock re-checks only what the strip could not show. An entry
  fails only when neither dock shows it. A few layers are always on screen and have no trigger (the road, the
  overlook, fences, sky life). They are listed as *always-on* for review by eye and are not counted as proven.

Two more checks catch assets the catalog does not know about yet:

- every exported painter (`draw*`, `*Sprite`) in the game's modules belongs to an entry (`uses`), or is listed in
  `NOT_ASSETS` with the reason;
- `js/lab-trace.js` records what the renderer adds to the scene: depth-sorted items, click boxes and sprite families. It
  does this in every province, in summer and winter, by day and by night. Each record must be claimed by an entry
  (`probe`) or listed in `TRACE_PARTS`.

The tool exits 1 and lists the gaps. With a failure it also prints any page errors, since a render that throws stops
drawing. That is how the negative-radius bug in `iw-people.js` was found. A headless frame that stalls without an error
is run once more. Removing the Barn entry makes the check fail three ways: `pasture.drawBarn`, `item:barn` and
`hit:barn:barn` are all unclaimed.

## Extending it

New content usually appears by itself, because the catalog is built from the registries (`GUESTS`, `cameos`, `MOBS`,
`CELEBRATIONS`, `SPECTACLES`, `MOMENT_KEYS`, `COSMETICS`, `DESTS`, `WORKS`, `PACKS`, …). If you add a new *kind* of thing:

1. give it a debug starter next to its system (most have one: `guestDebug.start`, `wonderDebug.start`, …);
2. add one `G(...)` group in `catalog()` in `js/lab.js`, and, if it is a figure, one entry in `FAMILIES`;
3. if it depends on saved state, make sure the `full` fixture in `seed()` owns or unlocks it;
4. if it is drawn inline, not through a registry the catalog already reads, give it one entry in `build()` in
   `js/lab-assets.js`. The entry needs:
   - a name and aliases;
   - its painter (export it from its module, as `drawBarn` is) and its states;
   - what it `need`s to appear;
   - how to find it: `hit` on its click box, or an `anchor`;
   - the `probe` tokens the trace sees.

Then run `node tools/lab-coverage.mjs`. It fails until the new thing can be found, opened and rendered.

Run `LAB.sweep()` once afterwards: an empty error list means every item still starts and draws.
