# CORE DEFENDER — Fullscreen Perspective Bible

Fullscreen is a window onto **Lantern Vale**, the town the kingdom road runs through. Press **V** to enter or leave it, drag or use
the arrow keys to pan, scroll to zoom, and press **0** for the kingdom Overview. It opens on the market and forge, the working
street. The castle and its pond court close the west end, the mine, gate, tower country and Rift carry the eye east, and the
farm yards, cottage terraces, orchard slopes, lakes, jetty and wilds fill the land on either side of the road.

Bit Egg's launch trailer shows how a roof and the activity under it can read in the same shot. The Steam gallery shows how
connected paths and vegetation divide a busy district into places the eye can follow. CORE DEFENDER uses its own castle,
forge, farms, villagers, market and Starlight Concert. [Launch trailer](https://www.youtube.com/watch?v=I6fk7ZJqnp4) · [Steam screenshots](https://store.steampowered.com/app/2101390/Lost_and_Found_Co/)

Matched before/after captures (same progression state, hour and viewport) are in [docs/art/town/](art/town/): `before-*.png`
is the earlier layout, `after-*.png` is the vale. The earlier layout stays reproducible in the Lab with `town=legacy`.

**Which camera.** Fullscreen has three selectable drawings of the vale (`dir=` in the Lab): **Hearth Ink** (the default) looks from a low yaw
and a gentle elevation; **Lantern Ink** is the earlier 30° yaw / 54° elevation pass, kept for comparison; **Townwright Ink** is the vale before the
buildings were rebuilt as volumes. Matched captures of Lantern against Hearth are in [docs/art/hearth/](art/hearth/). The projection is a tool for
placement, depth and contact, not a rule about how every edge must look: see *Camera and scale* and the Art Bible's *Hearth standard*.

## Lantern Vale: the blueprint

The whole town is one authored plan in [town.js](../public/js/town.js), a deterministic function with no saved state. Read it as
a map before drawing anything near it:

| Part | What it holds |
| --- | --- |
| `DISTRICTS` (11) | Castle Court, High Street, Farm, Cottage Row, Orchard, Gate, Towers, Watch ridge, Rift, Shore and the Wilds, each on a near, middle or far layer. |
| `ROUTES` (28) | Streets, lanes and paths. A route ends on another route, a yard, the road or a stream bank, never in open grass. A path may end at a gate, stile or view. |
| `YARDS` (16) | Paved or packed floors for the places that matter: castle court, well, market, forge, barn, mill, gate plaza, lantern green, practice yard, jetty green, Rift plaza, watch green, stair landing, standing stones, cider press and the orchard gate. Each may carry a `motif` (the lantern green's medallion, the stones' rune ring). |
| `TERRACES` (5), `STAIRS` (7) | Raised ground with a stone or earth bank on its viewer-facing edges and a stair where a lane climbs. Terraces exist only in the vale. |
| `LAKES`, `STREAMS`, `BRIDGES` | Five lakes, the ruin brook and four bridges. Wherever a lane or the road meets a brook there is a bridge. |
| `FIELDS` (15), `HOMES` (24), `LINES` (12), `GROVES` (23), `PROPS` (51) | Crop rows and paddocks, cottages with a door on a lane, hedges, fences, walls and parapets, tree groves and orchard rows, and the small furniture of each place. |
| `SHORE`, `PIERS`, `BOATS`, `ISLES` | The front shore and its harbour: two piers, four boats, two isles. |
| `CANON` | The player's own buildings and the kingdom road. Nothing derived may stand on them. |
| `VIEWS`, `CLEARINGS` | Named camera poses for the Lab and the habitats that must stay free of trees. |

`node --test test/town.test.mjs` keeps the plan honest: route ends, the road band and the player's buildings stay clear, every
district projects inside the pan envelope, bridges sit over streams, terraces and homes agree about height, the concert court and
the critters' meadows stay open, and planned trees keep off lanes, lakes and yards.

Draw order and cost:

1. [town-land.js](../public/js/town-land.js) bakes the **land** once into a coarse whole-land canvas, and re-bakes **sharp tiles**
   lazily as the camera comes closer, so paving, fields and water are as crisp as roofs at any zoom. It paints base ground, terraces,
   routes, yards, fields, streams, bridges, lakes, the shore and the connectors that join each door to its lane. The kingdom road is
   painted by the game's own `drawRoad` with `noCourt`, so there is one road and one set of seams. The terrace top takes the tone of
   the ground around it (`groundAt`) so raised lawn reads as ground, not a pad.
2. [town-dress.js](../public/js/town-dress.js) adds the **live** layer to the depth-sorted scene next to the player's buildings:
   trees, cottages, hedges, fences, walls, piers, boats and props, then the ambient folk from [town-life.js](../public/js/town-life.js).
   Everything is culled to the view.
3. The vale is **fullscreen-only scenery**. The docks draw the same canonical world from the side and from above and do not show
   it. Its cost is measured in the [Inventory](INVENTORY.md) (about +10 % in the overview and market once the sprite cache has room for its ~270 distinct sprites). The other provinces (coast, dune, tundra) keep the earlier lowland (z < 7) with no terraces, lakes or harbour;
   `setProvince` is called once a frame.

## Camera and scale

- The fullscreen ground plane uses an orthographic camera set by one constant, `VIEW_DEG = [yaw, elevation]` in [perspective.js](../public/js/perspective.js):
  **12° and 38°** for Hearth Ink (a front-biased three-quarter view), **30° and 54°** for Lantern Ink and the versions before it. Ground
  coordinates are **x** along the kingdom, **z** away from the foreground, and **y** up. With yaw ψ and elevation e, a point projects to
  `u = AX·x + AZ·z` and `v = BX·x + BZ·z − LIFT·y`, where `AX = cos ψ`, `AZ = sin ψ`, `BX = sin e · sin ψ`, `BZ = −sin e · cos ψ`,
  `LIFT = cos e`. In Hearth the two ground axes are `(+0.978, +0.128)` and `(+0.208, −0.602)`, and height contributes `−0.788 × y` to screen Y
  (Lantern: `(+0.866, +0.405)`, `(+0.500, −0.701)`, `−0.588 × y`). Screen Y increases downward.
- **The camera is a choice, not a law.** No painter or rule may hard-code an angle. The two ground directions a painter can need are
  derived exports: `VIEWER` (the unit ground vector toward the viewer, for placing a front face) and `GROUND_RIGHT` (the unit ground vector that runs pure
  screen-right, for a plane laid along the front or a spire that sways). A painter that wants a wider side plane than the town's camera gives takes
  its own axes: `brush(g, px, view)` in `perspective-buildings.js` accepts `{AX, AZ, BX, BZ, LIFT}` and the gate uses it, while its ground placement, sort order and
  shadow stay in the shared coordinates. The Lab can try other angles on one frame with `?angle=yaw,elevation` (Lab only, `window.CD_LAB`).
- A height that the simulation keeps in world units but a sprite draws on screen is divided by `LIFT` in the projected views: the tower's launch height (`y0` in `world.js`), so a shot
  leaves near its muzzle whichever camera is chosen.
- `P` and `screenToWorld` in [cam.js](../public/js/cam.js) share that transform. Use `Pc` when retaining a point. Use the inverse at height
  zero for an Arrange drag or a cursor-pinned wheel zoom. Buildings, foundations, paths, ground effects and foot contacts draw from the same anchors.
- At zoom 1, the scale is **15 CSS px per world unit**. A grown villager is the visual yardstick at about **1.25 units of painted
  height**. Normal play uses approximately **31 px/unit** in a 1440×900 window and **23 px/unit** at 900×900 with the HUD visible.
  Upright character paintings keep their designed proportions at each zoom. For a projected building, check the **visible
  height** of the doorway against a villager after projection.
- Draw the ground first, then sort objects by the projected near–far position of the base from back to front. Set a stable
  local order for faces and attached parts. Contact shadows lie on the ground plane. Main cast shadows run down and right from
  the warm upper-left key light. Roofs get a broad light face and a cooler return. Keep joints and shingle marks quieter than silhouettes.

## Framing and movement

- The default district is centered near **(22, −0.4)** (`VIEWS.default`); `VIEWS.market` is **(25, −0.9)**. The camera fits a usable
  district using both canvas dimensions.
- The visible frame is measured in projected units. The pan envelope (`frameLimits` in [perspective.js](../public/js/perspective.js))
  runs from **−24 to 122** across and **−36 to 50** down in Hearth (**−24 to 112** and **−32 to 72** in Lantern; the lower camera makes the road run more nearly across the
  screen, so the east end projects further right). At each zoom the camera subtracts the visible extents on both sides of each
  axis, including the actual HUD inset and anchor. A frame wider or taller than the envelope centers that axis over the landscape.
- **The widest view never shows an unfinished border.** The baked land (`VRECT`, −60…140 by −50…90) is larger than the envelope, and the minimum
  zoom is also limited by `landSpan` (192 × 128 projected units), so even an ultrawide window sees painted land. At the far (top) pan limit the forest gives way to the
  baked, hazy mountain ranges (`RANGES` in `town.js`); in both Lantern and Hearth that is what fills the top corner. Hearth's lower camera shows the ranges' flat body
  rather than Lantern's jagged crest, so it reads as a quiet hazy band. The trade-off:
  an extremely wide, short window zooms in rather than showing more of the town. The same limit makes a tall portrait window (for example 720×1000) show
  slightly less than the full Overview width; the road corridor is always inside it.
- **The pan cannot drift into open water.** The front shore is a line in the ground plane (`seaCeiling`): the view's centre may pass it by a few units
  (the harbour, the jetty, the boats) but not far enough to leave a screen of sea. The jetty, harbour and front lake always have land beside them.
- Overview fits an authored projected rectangle from **(−10, −26)** to **(97, 34)** in Hearth (**(−10, −20)** to **(97, 56)** in Lantern) inside the available view. This is also the wheel's
  minimum scale. It keeps the keep, pond court, road, tower country, Rift and the lakes together from a fixed center. Overview refits on
  resize. A manually moved view retains its look-at and scale wherever the resized frame fits.
- At the west end, the keep's roofline and the near bank of the duck pond stay visible at normal zoom. At the east end, the Rift approach, the
  standing-stone wilds and the path around the trees stay visible. Treat extra landscape as a frame around these landmarks.
- **Quiet and Scenic** modes hide every panel and the menu bar; the HUD fades after 2.5 s idle (the camera, the town and its small events are
  what is on screen). **Building Focus** remains a camera action: it eases to the place, reveals the habitat and releases the view when done.
- The horizontal and vertical docks keep their camera and restore the earlier dock pose when fullscreen closes. **One world layout** serves
  fullscreen and all four docks; nothing about the vale moves a stored placement.

## Dressing a district

- Draw roof planes and wall returns from the footprint, then put the door sill on the same plot as the path. Use varied forms and color to
  separate neighboring buildings. The barn's braced doors, the forge's lit opening, and the market's striped awnings are readable cues at playing size.
- Every door meets a lane through a connector, every lane ends on something, and every wall, fence and hedge either closes a yard or
  has a gap where a lane crosses. Open land has a purpose: a paddock, a field, a green with a medallion, a clearing for deer or
  a pond for ducks. If a patch of grass does nothing, give it a job or a tree.
- Use an entrance apron, a forecourt, a lane, and a few purposeful props to describe what happens in each space. The forge has an open working
  apron. The market opens onto the road with room for customers. The Starlight Concert unfolds on the lantern green, with a clear audience area
  and a path back toward the market.
- Concentrate detail at workstations and path edges. Leave traversable ground at the center of a courtyard. Save the greatest contrast for doors,
  working figures, and the active performance.
- **District life** ([town-life.js](../public/js/town-life.js)): small routines tied to the place, each a pure function of the real-time
  atmosphere clock (`atm.t`), so they run the same at any game speed and cost nothing off screen. A farmer hoes the wheat rows and walks to the next; a
  porter carries sacks from the mill yard to the market stalls and sets them down; a recruit drills at the practice dummy; a fisher dangles a line
  from the jetty. The player's own village crew keeps the working places busy (farmers on `farmerAI`, the smith at the forge, miners at the yard, the gate guards, the market caravan); these neighbours join them in the places that had no one. They rest at night.
  They never touch the roster, the economy or a save.
- Place tappable bounds from the same projection and sprite anchor used to draw the subject. Fullscreen sprites sample their painted
  silhouette so empty corners do not intercept taps. **Alt-click** an overlapping subject to inspect it in place and repeat to cycle eligible
  subjects at the pointer. Large occluders fade locally where the selected silhouette and foreground pixels overlap. Press **Esc** to close inspection.

## Places and small discoveries

Three focus places belong to the vale ([town-places.js](../public/js/town-places.js), text in [town-text.js](../public/js/town-text.js), English and Thai):

| Place | Critters, and when they are out |
| --- | --- |
| The Front Lake | ducks (day), the shallows heron (dawn and early day) |
| The Orchard Slopes | bees (day, not winter), the orchard fox (night, dawn) |
| The Wilds Beyond the Rift | the shy deer (dawn, not winter), stone-circle fireflies (night, not winter), the wild-pond frog (day, not winter) |

Each critter keeps its own hours and is tapped like any other (`crit:<id>`); each is found once and pays a small gift once. These
places add new discovery IDs and never touch an existing one, so a save keeps what it had. Existing places (the pond, the pasture, the plaza,
the market, the rift) keep their critters and their times.

## Rendering technique: why it is still Canvas 2D

The fullscreen town is drawn by the existing Canvas 2D renderer from the shared world coordinates: each building, tower, mine, cart and prop is a cached
sprite painted once (`sprite()` in `art.js`, an LRU of canvases sized to the zoom), blitted at its projected base, depth-sorted by that base. The look comes from
the painters; a renderer only has to put the cached pictures in the right place. A rendering-library trial (PixiJS for sprite and layer batching,
Three.js for real volume or geometry shadows) was weighed against measurements of that scene rather than adopted on principle:

| Question | Measured answer (Stage scene, `tools/stage-audit.mjs`) |
| --- | --- |
| Are ground anchors, ordering and occlusion right with the real artwork? | Yes. Each sprite's drawn anchor and its hit box agree to within 0.5 px (mine, gate, cottage). The depth order reads correctly in the frame, and focusing the mine fades the covers in front of it (a prop, a sprite, a wall and the gate) and nothing else. |
| Do contact shadows and scene lighting hold? | Yes. A soft dark contact shadow sits under all four bases; the left face reads lighter than the right on the tower and the hill. |
| Do moving parts pivot correctly? | The cart's heading matches the rail (0°) and its four wheels sit on the rails on straights (0 off); in the track's bends the rigid wheelbase is up to 0.17 units off (accepted: the bends are short). |
| Is sprite rendering the bottleneck? | No. In a CPU profile of the scene, sprite painters and blits are **0.4–0.7 %** of the time, scene drawing 1 %, simulation 0.2 %, and the page is idle 81 %. The rest is the browser's own canvas raster and compositing (about 10 %). |
| Does Hearth cost more than the version before it? | Not measurably. Per-frame main-thread cost on the Stage scene: Townwright 15.6 ms, Lantern 15.1 ms, Hearth 15.3 ms (headless Chrome, software raster, 1440×900). With the whole kingdom on screen Hearth ran 1–3 ms above Lantern in each of three alternating runs (16.6 vs 20.1, 17.1 vs 19.0, and 25.9 vs 26.8 ms when the machine was busy). That is a small, real cost, most likely because Hearth's Overview is drawn larger (13.5 against 11.8 px per unit by the Overview formula), so each cached sprite is bigger; it was not chased further because a frame stays under its budget on a quiet machine. |

So **no PixiJS and no Three.js were added, and none was trialled**: nothing measured calls for a batching renderer, and no asset needs real volume. Re-open the
question only if a profile of the real scene shows sprite blits or painters as the largest share of a frame, or if an asset (a rotating tower, a
turning wheel with geometry-driven shadow) cannot be drawn as a few cached views. If that happens: try **PixiJS** first through its native sprite and
container APIs on the existing sprite canvases and world coordinates, verify any projection plugin's compatibility before depending on it, and compare
frame time in the same scene and resolution with `stage-audit`; reach for **Three.js** only for one asset that needs real volume or a new viewing angle,
rendered once to a cached sprite with an orthographic camera so the painted look is kept. Today's candidates for that: none.

One caveat on the artwork: this repository holds no separately authored bitmap art. The "approved" Cottage, Mine, Tower and cart are the game's own painters'
output, so the measurements above are of those sprites, not of imported paintings.

## Placement compatibility

The save format still stores the canonical world coordinates used by the docks and Arrange. Fullscreen projects those coordinates at draw time.
Houses, towers, buildings, props, animals and keepsakes can use the same stored placements in both cameras. Lantern Vale itself (the blueprint,
its land, its dressing and its folk) is **derived scenery and adds no save fields**; loading an older save needs no coordinate conversion or
rewrite, and Arrange on a copied save keeps a moved house and a placed prop across a reload. The vale keeps the road band and the player's
building footprints clear (`CANON`), so Arrange has the same room as before: the village band (x 4.2–90, z −6.2…6.4) holds no derived trees, cottages, fields or lakes
(`test/town.test.mjs`), only the scenery of landmarks already there (the court wall, the Rift's walls and stones, market crates), and those small props step aside from
a player's placement at draw time (`playerPlacements()` in `render.js`). Existing mine-yard recovery continues to resolve crowded legacy
mine placements at runtime.

## Visual Lab checks

The [Visual Lab](http://localhost:7788/lab.html) runs with a sealed fixture. Choose Classic to judge shapes and spacing before checking the watercolor wash.

- [Before and after](http://localhost:7788/lab.html#preset=townBefore) shows the earlier layout (`town=legacy`) and the vale at the same state, hour and viewport.
- [The blueprint over the scene](http://localhost:7788/lab.html#preset=townBlueprint) (`bp=1`) draws districts, routes, yards and bridges over the live frame.
- [Every district](http://localhost:7788/lab.html#preset=townViews) (castle, market, forge, farm, gate, mine, towers, rift, jetty, practice, orchard, wilds).
- [Classic, Watercolor, night and a second palette](http://localhost:7788/lab.html#preset=townModes), [the four docks](http://localhost:7788/lab.html#preset=townDocks) and [the four provinces](http://localhost:7788/lab.html#preset=townProvinces).
- The [busy market](http://localhost:7788/lab.html#preset=perspectiveMarket) shows the same workstations, stopped caravan and workers in widescreen, square and the previous fullscreen camera.
- The [Starlight Concert](http://localhost:7788/lab.html#preset=perspectiveEvent) holds the stage open in widescreen and square at normal zoom.
- The [Overview and end views](http://localhost:7788/lab.html#preset=perspectiveMap) show the whole kingdom, castle with duck pond, and Rift approach. The scene still accepts drag, wheel, arrow keys and **0**.
- The [Stage](http://localhost:7788/lab.html#preset=stage) puts the Cottage, Mine, Tower and Gate with a moving cart in one live Classic frame, in Townwright, Lantern and Hearth. `node tools/stage-audit.mjs` measures it (anchors, contact shadows, light, pivots, occlusion, frame cost): see the [Visual Lab guide](VISUAL_LAB.md).
- The [occlusion pair](http://localhost:7788/lab.html#preset=perspectiveInspect) shows a worker behind the forge before and after local fading. Alt-click over the worker in the first frame to reproduce the reveal.

See the [Art Bible](ART_BIBLE.md) for light and color, the [Model Bible](MODEL_BIBLE.md) for anatomy and material, and the [Visual Lab guide](VISUAL_LAB.md) for fixture controls.
