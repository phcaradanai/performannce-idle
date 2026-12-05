# CORE DEFENDER — Model Bible

How every model in the game is built: characters, foes, guardians, animals, pets, visitors, vehicles, buildings, props and
plants. [ART_BIBLE.md](ART_BIBLE.md) sets the world's look (palette, light, depth, scale, placement); this page sets the
craft of a single model. [PERSPECTIVE_BIBLE.md](PERSPECTIVE_BIBLE.md) gives the fullscreen camera and placement rules.
[INVENTORY.md](INVENTORY.md) records which models have been checked against it.

Check every model in the [Visual Lab](VISUAL_LAB.md) under *Contact sheets*. Use **View** to see Side and Top, and
**Game size** to see it at the pixels per unit players actually get. The strip and vertical dock have their own scale. Fullscreen at a 1440×900 window starts at about 31 px per unit.

## 1. The recipe

Build every model in this order. Each step is checked before the next.

1. **Real anatomy first.** Find the landmarks that make the real thing recognisable (table in §4). A sheep has legs and a
   long face; a crab is wider than tall and holds its claws up; a sphinx lies down. Get those right before any styling.
2. **Silhouette at game size.** At 8–16 px per unit, only the silhouette and two or three value groups survive. Turn on
   *Silhouette* in the Lab. The ink shape alone must say "cow", "beetle" or "knight". Legs, horns, ears, claws, tails and
   tools are silhouette features. Spots, rivets and feathers are not.
3. **Volume.** One warm key light from above and in front. Each main mass is filled with a gradient: a tint
   highlight toward the light, the base colour, then its own shade at the far edge (radial for round masses, a diagonal
   wash for a large drawn silhouette, as on the igloo). Undersides (belly, chin, the inside of a leg) fall into shade.
   Pieces on the far side of the body (far legs, far wing, far arm) are drawn first, a step darker. Where a surface
   needs texture (blocks, folds, muscle), draw **contour lines that curve with the form**, so they describe the volume
   instead of sitting flat on it.
4. **Joints and contact.** Limbs taper from the body, bend where real joints bend (a hind hock bends back, a knee forward,
   an insect leg goes up then down), and end in a foot, hoof, paw or talon. Every standing model sits on a soft, tinted
   contact shadow.
5. **Personality last.** Eyes, a prop, a colour accent, an expression, a gesture. This is where CORE DEFENDER's cosy
   storybook identity lives: friendly dot eyes, rounded masses, a slightly big head, chunky bodies. It is added to correct
   anatomy, never used in place of it.

### The igloo lesson

The Frostmere Igloo (`iglooModel` in `valley-art.js`) is the pattern for a
rounded building with a strong outline and quiet surface detail:

1. **One drawn silhouette** (`Path2D`) with a slightly uneven outline, not a stack of circles.
2. **A diagonal wash** from a tinted upper front to a cool, shaded lower back, so the whole form turns away from the light.
3. **Seam lines that curve with the dome**, clipped to it: block courses bow like latitude lines and the joints between
   them lean with the curve. The texture *is* the shading.
4. **A second mass with its own light** (the entry tunnel), overlapping the first, so depth reads from the overlap.
5. **A recess that goes in**: the doorway darkens from its top edge inward and glows only from a real source at night.

The Valley Ink variant gives the entry a separate inset collar, with the
darkest value at the back of the opening. The outer line is just stronger
than the blue course lines. Each lit lip follows the bow of its seam and
the entry sits on the same snow plane as the dome. The classic province
painter stays available through Crafted Ink.

### The Cozy Barn

Draw the gambrel's two pitches on the front and carry both breaks into the
return face. A narrow eave casts a shadow onto the wall. Recess the double
doors, keep the diagonal braces muted and let the stone footing carry the
building into its contact shadow. At the higher angle show more of the
roof with a deeper return. The three levels use the same entrance and
world anchor, with different roof materials and storage props. Paint and
bake the silhouette before placing the small night light at the loft.

The lighthouse uses the same approach on a taller form. Its tapered tower carries the painted bands, the dark gallery
frames the lamp, and the curved cap sits over the glass as a separate mass. The sailboat follows this logic in cloth and
wood: the sails billow along curved seams and the rail follows the sheer of the hull. The giant tortoise's shell uses
bowed seams, following the igloo's block courses.

## 2. Shape and surface language

| Rule | Do | Don't |
| --- | --- | --- |
| Masses | Rounded volumes that overlap (barrel body plus withers plus haunch). Tapered limbs. | Flat ovals on stick legs. Rectangles standing in for bodies. |
| Edges | A slim, softly tinted charcoal silhouette and lighter interior drawing. Foliage, mist and distant models can carry softer edges. | A heavy continuous ring with equally dark seams and material marks. |
| Light | Highlight on the upper front, shade on the lower back. It flips with `face`, and that is fine. | Uniform flat fills. Gradients lit from below. |
| Detail | Detail that stays readable at game size: the crab's eye stalks, the cow's spots, the goat's beard. | Detail smaller than one pixel at game size (it only adds noise and cost). |
| Proportion | Storybook: heads 1.2–1.5× real, bodies chunky. Landmarks stay in their real places. | Changing what an animal *is* (a crab with a pig's body, a sphinx with no lion). |
| Colour | Through `PAL` and `H()`, so palettes and seasons apply. In foes every colour goes through `C()` (the hit flash). | Raw hex strings. |

### Materials

For Overlook Ink, use `contourWidth(px)` from `public/js/contours.js` for outer edges and fractions of that
weight for interior edges. Here `px` is one screen or bake pixel in the painter's coordinates. For crafted
parts, `lw(px, 'in')` is about two-thirds of the silhouette and `lw(px, 'fine')` about half. Use the roof
return and timber of the Cozy Barn, the beveled Igloo entrance, and the close-set orchard trees next to
the forge as benchmarks. Keep the model's colour in its seams and bent faces. Draw the brighter material
face inside the contour and avoid doubling the line where two solids join. For rigged sky cameos, the
`edgeDepth` option reduces both weight and contrast while preserving the character's shape and gesture.

**Foes (Workshop Ink).** A foe's painter draws only its fills, seams and details. The outer contour is added once for the
whole figure by `inkedFigure()` in `art.js`, a silhouette pass in `mixHex(PAL.ink, theme.shadeCol, 0.3)` about
`contourWidth(1.05)` wide, so a new foe needs no outline of its own and should not stroke its outer edge dark. Keep seams
lighter than that edge (`shade(colour, 0.35)` at partial alpha) and show volume with a lit top plane and a shaded
underside rather than a flat fill. The golem (chiselled stones) and the wraith (robe folds, shaded far side, hood rim)
are the worked examples. Compare a new foe on the *Creatures* contact sheet beside the crab, beetle, tin soldier and brute at
the same `ks`, then on the road.

**Animals (Workshop Ink).** Animal painters take an optional `part`: `'shadow'` draws only the contact shadow,
`'body'` everything else, and none draws both. `inkedBody(ctx, x0, y0, x1, y1, paint)` in `ink.js` lays the shadow, then
the body over the shared contour. The box must hold the whole body, with tails, antlers, necks and anything growing
on a shell, or it will be clipped. Check the `wildlife` sheet for that. Draw a glow with `drawGlow()`: inside an inked
figure it goes to a light layer above the figure, outside the contour. A new animal painter needs only the `part`
split and one `inkedBody` call.

**Town critters (Workshop Ink).** A habitat's critters (`registerCritters` in `focus-places.js`) keep their data and
behaviour there; their Workshop drawing lives in `workshop-critters.js` as `CRITTER_ART[id] = { k, box, draw, after, ink }`.
`draw(g, u, t, st, env, part)` works in units of `u` with the origin where the critter touches its ground, perch or
water, facing right; `box` is the body's box in `u` for the contour; `k` is how much larger than the old drawing it is
shown; `after` is laid on top (a sleeper's z's, a glint); `ink: false` for light. The pond's frog, koi, lilies and
dragonflies, the plaza doves and the meadow butterflies are drawn by their ecosystems in `focus.js` and use the
painters exported from the same file. Judge them on the `critters` sheet at `ks` 38, at the normal world zoom and in a close-up.

| Material | How to paint it | Approved example |
| --- | --- | --- |
| Fur and hide | Radial volume, the belly in shade, markings clipped to the body | cow, fox kit, cat |
| Wool and fleece | Several overlapping curls in *one* path under one gradient, a few shade arcs for texture | sheep, alpaca |
| Feathers | Teardrop body, a folded wing in a darker value with one feather line, a raised tail | hen, griffin breast |
| Shell and chitin | A dome with a seam, a sharp sheen highlight and a darker rim where it turns under | beetle, crab, turtle |
| Plate metal and tin | Cylinder gradients (light band left, dark edge right), domes for helms and pauldrons, rivets as dark dots | sentinel, keybug, mecha |
| Stone | Blocks with seams, a moss accent, cool shade | buildings, sentinel's mossy seams, mossling |
| Snow and ice | A diagonal wash from bright upper front to cool blue lower back; block seams that curve with the surface | **igloo**, ice spires |
| Folded paper | Each plane one flat value (lit, mid, shaded) with a crisp fold line; no gradients | paper crane |
| Cloth | Folds as one or two shade strokes; the torso lit like a cylinder | villagers (`drawPerson`) |
| Crystal | Flat facets in three values (light, base, dark) and a sparkle | golem, mage tower gem |
| Glow | Only from a real source (lantern, core, eye); never a halo on the whole body | fox kit lantern, mecha core |

## 3. Supported views

| View | Where | What changes |
| --- | --- | --- |
| **Side** | Horizontal docks (top and bottom); the expedition pane; Lab sheets by default | The designed pose: a three-quarter elevation, camera a little above eye level, facing ±x |
| **Showcase** | Fullscreen | A front-biased three-quarter view (`VIEW_DEG` in `perspective.js`: 12° yaw, 38° elevation under Hearth Ink; the earlier Lantern Ink pass used 30° and 54°). Project the footprint, roof, door, shadow and hit region from the same world anchor through `pt()` and the kit (`perspective-kit.js`), and take the ground directions you need from `VIEWER` and `GROUND_RIGHT`, never a hard-coded angle. Face the front toward the viewer so doors, windows and figures have room to read; show the roof and one narrow side, and let the model decide how much. Preserve upright silhouettes at playing size. |
| **Top** | Vertical docks (left, right) | The camera is high. Show *more top and less side*: shorter walls and taller roofs on buildings, shorter trunks on trees. Animals and the cat get shorter legs (×0.55), a deeper back (×1.22) and a rounder contact shadow. |
| Screen | Glass moments, the HUD | Drawn on the glass, not in the world |

**Re-pose, never squash.** A top-view model changes its parts (leg length, back depth, roof height, wings opened out).
It is never the side-view model scaled or stretched as a whole. Painters receive the view:
`drawAnimal(g, a, u, t, { top })`, `drawCompanion(g, kind, u, t, { top })`, and sprites read `cam.view` (the cache key
includes the view).

View-aware today: every building, tower, wall and project; trees; the farm animals; every companion (walkers get
shorter legs and a deeper back; the crane and the star owl open their wings toward and away from the camera; the
lantern shows its open cap).
Upright world figures preserve their profiles in high view. Villagers show a deeper footprint and the back foot sits
slightly behind the front foot. Heroes and their companions in the expedition pane follow the pane's own perspective.
The high view also exposes more of the gazebo roof, dock deck, table and sculpture plinths.

## 4. Real-world references

These are the anatomical landmarks each model is built from.

| Model | Real landmarks it must keep | In-game translation |
| --- | --- | --- |
| Villager | Head about 1/5 of height in storybook proportion; shoulders wider than hips; elbows and knees | `drawPerson`: big head, cylinder-lit torso, tools in hand |
| Cow | Deep barrel body; withers bump at the shoulder, hip bones at the rump; straight forelegs, hind hock bending back; long head with a broad muzzle; ears out to the side; tail with a tuft | Three overlapping body masses, spots clipped to the body, a tapered head |
| Sheep | Wool barrel on slim dark legs; long dark face; ears sideways | A curl-edged fleece and a woolly cap over the face |
| Goat | Lean, narrow body on long legs; upright short tail; wedge head with a beard; horns swept back | A narrow body, a head angled down, horns curving back |
| Alpaca | Upright neck about as long as the body; banana ears; a pom-pom topknot; fluffy upper legs | A neck column, a fleece body, two curved ears |
| Hen | Teardrop body, raised tail; comb on top and wattle below the beak; scaly legs with three toes | A breast-forward teardrop and a red comb |
| Piglet | Round barrel; flat disc snout; floppy ears forward; curly tail; short trotters | A barrel and a disc snout with nostrils |
| House cat | Supple body; deep chest; thin legs with neat paws; tail up; round skull; tall triangular ears | Calico patches, a tail curling at the tip |
| Shore crab | Carapace wider than tall; two raised claws (one finger moves); eye stalks; legs splayed to both sides, jointed | Face-on, so the silhouette says "crab" |
| Ground beetle | Domed wing cases with a centre seam; a thorax shield; small head; six jointed legs | A sheen highlight; the far legs in shade |
| Locust | Long tapering abdomen; folded wings; huge jumping hind leg (thick thigh, thin shin); short feelers | A segmented body; the hind leg reads first |
| Red deer | Slender legs; knees forward, hocks back; small hooves; deep chest | Stag guardian |
| Sphinx (Giza) | A lion lying down: haunches tucked, forelegs stretched forward; human face; striped nemes headcloth with lappets over the chest | Desert guardian (its wings are its own fantasy touch) |
| Griffin | Eagle head, breast and forelegs with talons; lion hindquarters with a haunch | Star guardian |
| Plate armour | Great helm; pauldrons; breastplate broad at the shoulders and narrow at the waist with a centre ridge; fauld; greaves with knee cops | Crown sentinel |
| Walking machine | Hip, thigh, knee joint, shin, broad foot; ball shoulders; an elbowed arm | The mecha visitor |
| Obelisk | A shaft that tapers to a pyramidal cap | Two shaded faces on the dune and plaza obelisks, with a warm cap in the dunes. [National Park Service](https://home.nps.gov/articles/the-washington-monument-tribute-in-stone-teaching-with-historic-places.htm) |
| Stone lintel | A horizontal cap supported by two uprights | The dune ruin keeps the supports readable under a chipped, offset cap. [English Heritage](https://www.english-heritage.org.uk/visit/places/stonehenge/history-and-stories/history/stonehenge-glossary/) |
| Dromedary | One hump; long legs with knee calluses and broad padded feet; an S-shaped neck dipping then rising; a level head with a drooping upper lip and small ears; a tufted tail | Oasis camel, built like the igloo |
| Red fox | Black "stockings" on the legs; a white bib and tail tip; a bushy brush; a narrow muzzle; big ears with dark backs | Fox kit (it carries its own lantern) |
| Macaw | Upright stance; a long graduated tail; a deep hooked beak; a bare white face patch; coloured wing coverts | Parrot |
| Raven | A heavy arched bill; shaggy throat feathers; a wedge-shaped tail; blue gloss on black | Raven with its letter |
| Box turtle | A high domed shell of plates over a rim of marginal plates; a wrinkled neck; stout legs | Turtle |
| Duck | A teardrop body with a raised tail; a broad flat bill; a folded wing; webbed feet | Ducklings and their mother |
| Owl | A round body; a flat facial disc; broad rounded wings with darker flight feathers; ear tufts | Star owl (its brow star is the only glow) |
| Lamb | Slim dark legs below a fleece barrel; a soft face; ears out to the side | Cloud lamb |

## 5. Scale

Model heights follow the *World scale* table in the Art Bible (1 V = one grown villager), measured with
`LAB.measure(family, 40, 'side' | 'top')`. After this pass:

- **Farm animals:** piglet 0.31, hen 0.39, sheep 0.53, goat 0.61, cow 0.69, alpaca 0.98.
- **Companions** (side): ducklings 0.24, paper crane 0.27, turtle 0.31, star owl 0.33, raven 0.35, cloud lamb 0.35,
  Biscuit 0.37, cat 0.39, fox kit 0.45, parrot 0.49, lantern sprite 0.49, mossling 0.51. All stay below the sheep.
- **Reworked foes:** crab 0.55, beetle 0.53, locust 0.51, keybug 0.51. These compact bodies are drawn 1.15–1.35×
  larger so they stay readable at game size, inside the foe range of 0.45–0.75.

The order must match the real world: cat < sheep < cow < person. A foe is smaller than a person, and an elite is bigger
by staging.

## 6. Approved examples (the benchmark)

Compare against these in the Lab, at game size and at 3× game size:

| Family | Benchmark | Lab link (inside `lab.html#…`) |
| --- | --- | --- |
| Buildings | castle, cottages, towers: each has its own top-view variant | `sheet=buildings&view=top&ks=16` |
| People | villagers (`drawPerson`) | `sheet=villagers&ks=40` |
| Farm animals | all six (reworked in this pass) | `sheet=animals&ks=90` and `&view=top` |
| Companions | all eleven and Biscuit (reworked in this pass) | `sheet=companions&ks=90` and `&view=top` |
| Props and landmarks | **the lighthouse and igloo** (see *The igloo lesson*), ice spires, seal, cactus; the oasis camel | `sheet=props&ks=40`; `sheet=npcs&ks=90` |
| Foes | raider, ice hare, crab, beetle | `sheet=mobs&ks=60` |
| Visitors | astronaut, teapot, ice-cream van, mecha (lit with `material()`) | `sheet=guests&ks=44` |
| Guardians | sentinel, sphinx, griffin, stag | `sheet=bosses&ks=40` |

## 7. Code rules

- **Draw in model units.** Call `g.scale(u, u)` (or `sz`) once, then use small numbers. Keep helpers free of pixel floors.
  A `Math.max(0.1, r)` floor written for pixels turns a radius of 0.04 into 0.1 of the whole model. That bug gave
  six foes giant blob eyes until this pass. Line widths in model units are `1 / u` per pixel. The old helpers
  `EL`/`CI` (`adv-art.js`) and `ell`/`circ` (`living.js`) still carry such floors and are meant for
  pixel space only; in model units use floor-free ones (`E`, `pe`, or a local helper, as `drawCamel` does). A floor
  is fine when it is stated in pixels and converted: `Math.max(r, 0.8 / u)` keeps an eye at least 0.8 px.
- **One path, one gradient.** Several shapes that share a material go into one path; add each ellipse as its own
  sub-path (`moveTo` first) so no joining line cuts a hole in it.
- **Budget.** Animals and foes are painted every frame. Keep to about three gradients per figure and no shadows or
  filters. Measured cost per figure: farm animals 30–58 µs, reworked foes 22–36 µs, against 33 µs for a villager. Most
  scenery (buildings, trees) is cached with `sprite()`.
- **Keep the contract.** A rework keeps every state (walk, hop, sleep, graze, alert, hit flash, defeated) and every
  accessory anchor (`drawAccessory(g, a, u, hx, hy)` at the new head). It also keeps hitboxes, coats and palette hooks.

## 8. Checklist for a new or reworked model

1. List the real landmarks (§4) and sketch the silhouette.
2. Build it with the recipe (§1). Draw the far pieces first. Use model units and no pixel floors.
3. In the Lab, compare it with its family and the reference villager at game size, at 3×, with Silhouette, and in both
   views.
4. Run `LAB.measure()`. It must fit the scale order, and the Art Bible table must be updated if a number moved.
5. Look at it in the scene: Normal and Watercolor, day and night, two palettes, a narrow dock.
6. Run `LAB.sweep()`. Then update [INVENTORY.md](INVENTORY.md).

## 9. Rigged models (Living Ink)

Cameos and event characters are **rigged 2.5D models**, not painters. A model is a data file
(`public/js/models/<id>.js`, listed in `models/index.js`) that `rig.js` poses, projects through a yaw/pitch camera,
depth-sorts and draws as cel-shaded, ink-outlined solids every frame. The game draws the file's object, and the Lab
edits that same object live, so what an artist adjusts is what plays. The model file is the source of truth: change it
in the Lab and save, or edit the JSON by hand.

### Space and scale

- Model units, **x forward** (direction of travel), **y down**, **z toward the viewer**. Mirrored travel is a
  negative x-scale applied by the caller. The key light stays where the world has it.
- **Cameos** follow the cameo contract: the ground line is at `y = 0.6`, and the body sits about within x −2..2.
  `wonders.js` scales by the cameo's size and calls `drawRig(g, model, { t, pitch })`; the vertical dock passes a
  higher pitch (`rigPitchTop`).
- **Event characters** stand on `y = 0` (`"ground": 0`). The event's painter places the feet and scales one unit to
  its own figure unit. `gameScale` (px per unit = `cam.ks × gameScale`) tells the Lab what that is,
  `viewScale` sizes the Lab viewport, `event` names the catalog event, and `sceneAt` is how many seconds into the event
  the Lab's scene preview starts.
- `cam` `{ yaw, pitch }` is the model's game angle. Most face three-quarters (`yaw ≈ 0.3`), so the far side shows.

### Parts

A part is one primitive on a pivot: `id`, `parent`, `at` (pivot in the parent's space), `rot`, `s`, `off`, `mat`.
Kinds: `ball`, `capsule` (a tapered limb from the pivot to `to`), `cyl` (with `spokes` for wheels), `cone`, `box`,
`plate` (a smooth closed shape in the local xy plane: sails, wings, manes, capes), `mark` (an open stroke: mouths,
trim, ribs), `eye` (pupil, catch-light, blink, looks along its facing), `lamp`, `flame` (the `fire.js` flame), `puffs`
(steam and smoke), `sparkle`, and `node` (a bare pivot for animation).

- **Pivot where the joint is.** A leg's pivot is the hip, and an arm's is the shoulder. An empty `node` above a
  group of parts lets one channel swing them all: a neck and head, a whole tail, a door leaf.
- **Group the body.** Parts that share `"group"` are outlined together, then filled, so a body built of several solids
  reads as one silhouette with no seams. A group draws at the depth of its **back-most** part. If another part
  (a face, a chin) must stay in front of it, give the group's parts a negative `z` bias, as on Lumen's bodice (`z: -3`)
  and neck (`z: -4`).
- **Depth.** Parts sort by projected centre, plus `z × 0.05`. Use `z` only to settle real ties: an arm that should
  cross the chest (`z: 2`), blush on the cheek (`z: 1`).
- **Thin shapes face the viewer.** A `cyl` seen end-on is a disc; draw ribs and seams as `mark`s on the surface
  instead. Plates are flat, so put them where the camera sees their face.

### Kits

`models/kit.js` holds reusable assemblies. `folk` is the picture-book person: big head, bean body, tube limbs, ~1.34
units tall, pivot at the hips, with the clips stand, walk, run, sit, ride, pedal, wave, cheer and sing. A model
instances it with `{ "id": "k", "kit": "folk", "at": [0, -0.46 * k, 0], "s": k, "mats": { "coat": "jumper", … },
"clip": "walk" }`, where `at` y of `−0.46 × s` puts the feet on y = 0. `"clips": { modelClip: kitClip }` maps the
model's clips onto the kit's, and `"over": { "head": { … } }` changes one kit part for this model only. Kit parts are
addressed as `k.head`, `k.armF` (as parents, in clips and in the Lab). Hats, hair, props and faces hang off them.

### Materials

`"mats": { id: { base, shade?, gloss?, ink?, back?, alpha?, glow? } }`. `base` is a `PAL` key (follows the palette) or
a hex that goes through `H()`. Shade and lite come from it unless they are given. `glow: true` makes a material
self-lit, with no shadow (lanterns, windows, the whale's belly). `ink: false` drops the outline for soft additions
(blush, steam). Keep to the palette. A model should read in ember, plum and night as well as in the default.

### Clips

`"clips": { name: { ch: { partId: { channel: value } } } }`. Channels move the pivot (`x y z`), rotate (`rx ry rz`),
scale (`s sx sy sz`) or show and hide (`vis`). A value is a constant or one of:

- `["sin", amp, hz, phase, bias]` for swings, sways and bobs. Offset the phase down a chain (tail, scarf, plume),
  so the tip lags behind the root;
- `["abs", amp, hz, phase, bias]` for the bounce of a step (one bump per footfall);
- `["spin", radPerSec]` for wheels, propellers and rotors;
- `["keys", period, [[u, v], …]]` for a timed beat: a graze, a bow, a door swing.

`drawRig(g, model, { t, clip, from, mix, yaw, pitch, tint, hide, glow, flat })`:

- `from` with `mix` 0..1 eases from one clip's pose to another. Events use it for bows, openings and pose
  changes, so nothing snaps.
- `tint` `{ matId: '#hex' }` recolours materials for one draw (cached per model). The Shambler's shirts use it.
- `hide` `[partId]` leaves out parts and their children. The Shambler picks one hat this way.
- `flat` fills every part with one colour, for the squint test.

### Building and checking a rigged model

1. Start from the old painter's story and the real anatomy (§4). Pick one silhouette idea that names it at 20 px.
2. Write the model file: parts from the ground up, pivots at joints, grouped body, palette materials, one or more
   clips. Register it in `models/index.js`.
3. In the painter's module, draw the model under `RIG` and keep the old painter for the other versions:
   `if (RIG && MODELS.id) drawRig(…) else oldPainter(…)`. Export the old painter in the module's `*Painters` map, so
   the Lab can draw it beside the model.
4. Open it in the Lab's **Models** tab (`lab.html#preset=versions&model=<id>`). Turn it, check the game angle, side
   and top. Watch every clip, check *Silhouette*, then the game-size strip (it must read at the strip's 1×), then
   *▶ In the scene* in every version frame.
5. Check it in gameplay: the bottom and left docks, day and night, Normal and Watercolor. Recapture its pair with
   `tools/living-captures.json`. Update [INVENTORY.md](INVENTORY.md).

**Cost.** A posed model is redrawn every frame, so geometry is kept analytic. A ball's outline is the exact projected
ellipse (`ellipseOf`), and a capsule's is two arcs and their tangents (`capsulePath`). Cylinders use 8, 12 or 18 ring
points depending on their size on screen, and a part under ~3 px skips the clipped shadow pass. Measured at game
scale (one model per draw, best of five): a mean of about 0.19 ms per model, 0.1 ms for a folk-kit character, and
0.3–0.6 ms for the busiest cameos (trains, carts and others with steam puffs). The old flat painters cost 0.02–0.1 ms.
Cameos are brief crossings, and event characters appear only during their event. Keep a cameo under about 50
parts. Hide what the camera never sees rather than adding detail there, and measure a new model with the snippet in
[VISUAL_LAB.md](VISUAL_LAB.md).

## 10. Crafted models (Crafted Ink)

Crafted Ink holds props, buildings and landmarks to the standard in the Art Bible's *Crafted Ink* section. A crafted
model is a cached `sprite()` painter built from the kit in `public/js/craft.js`. It keeps the classic painter's sprite
box, anchors and `meta` (light points, the clock face, lantern hooks, the bell), so the scene, hit targets and saved
layouts do not notice the swap. The classic painter stays in the code, and Living Ink, Inkwell and Original still draw it.

### Building one

1. **Name its parts as solids.** Say what the thing is made of and where it has depth. A wheelbarrow is a tray with a
   lip, a load, two handles, two legs and a wheel. A signpost is a post and two boards. A clock tower is a stone shaft
   with quoins, a clock bezel, a cornice board, an open belfry and a cone roof.
2. **Draw back to front, each solid with two faces.** First the return face: `sideC()`, toward the lower right. Then the
   front face. Then a lit top or lip, `litC()`, wherever the solid has a top. Use `box3`, `board`, `post`, `wheel`,
   `rim` and `mass` rather than writing faces by hand; they already agree on light and offsets.
3. **Ink by tier.** Use `lw(px,'out')` for the outline of each solid, `'in'` for joins inside it, and `'fine'` for
   material marks (grain, seams, nails). Every width is a multiple of `px`, so the same code works in a sprite or on
   screen.
4. **Ground it.** Call `contact()` under every foot, post, wheel and trunk before drawing the solid.
5. **Say the material** with two or three marks: grain along a board, end grain on a cut, coursed stone, one glint on
   glass or iron, and moss at the foot of old stone.
6. **Winter.** Add `snowCap` on boards and ledges and `snowOn` on rounded masses, both guarded by `PAL.snow`. Run
   `snowOn` right after the mass it sits on, so it never paints over a nearer solid.
7. **Small sizes.** Below about 3 px, drop the inner detail and lighten the ink (the lantern-bead and post rules in
   `craft-works.js`). Something that is mostly ink at dock size reads as a dark blot.
8. **Wire it in** behind `if (CRAFT)` at the top of the classic painter (`projectSprite`, `propSprite`,
   `elderOakSprite`, `spireSprite`, `riftFrameSprite`), returning a sprite under a new key (`cf…`), so both versions
   can be cached side by side.

**Editing.** Crafted models are code (`craft-*.js`), not rig data. The Lab shows them in contact sheets and in the
scene in every version, but its Models workspace edits only rigged models. To change one, edit its painter and reload
the Lab frame. The sprite cache is keyed by view, scale and art mode, so a reload is enough.

### When not to rebuild

If a family already has volume and only its edge is off, add its sprite key to `CONFORM` in `art.js` instead. The edge
pass costs nothing per frame. For a live painter, wrap the call in `inkWrap(ctx, box, draw, 1, key, hz)`. Give it a
`key`, so it is rebuilt at `hz` rather than every frame. Record and replay any `light()` calls it makes, as the
keepsakes do.

### Checking one

In the Lab, set *Version* to Crafted Ink:
1. Open the family's contact sheet at game size and at 3×, in both views.
2. Open `lab.html#preset=craft&season=3` and judge the asset in the full scene beside its neighbours: bottom and left
   docks, day and night.
3. Check it once in Watercolor.
4. Add a matched shot to `tools/crafted-captures.json` if it is a family's benchmark.

## 11. Town models (Townwright Ink)

The vale's houses, trees, hedges, fences, walls, boats, piers, benches and practice gear are held to the same recipe as a building: real anatomy first,
then volume, then material, then a side and a top read where the dock needs one. What is specific to them:

- **Where they live.** Fullscreen painters are in `town-dress.js` (live, depth-sorted) and `town-land.js` (baked ground). A painter takes the projected
  anchor and the zoom scale `k = cam.ks`, never a pixel size, so one model serves the overview and a close-up.
- **Outline.** Every silhouette uses `ink()` (`contourWidth()` scaled by `k`) in an `edge(colour)` tint: the material's own colour, darkened toward
  the palette ink. Seams and grain use a quieter tint at 0.6 of the weight, never the contour.
- **Materials.** Plank (benches, jetty boards, fences), turf and leaf (hedges, trees), stone (walls, parapets, paving), earth (banks), cloth (sails,
  awnings): each has a lit face, a shaded return and a contact shadow in `PAL` tints. Do not invent a new colour for a new thing: mix two from the palette.
- **Scale.** Size against the 1.25 unit villager, as for buildings; check each model beside a villager in the Lab's contact sheets.
- **Cost.** Anything repeated (a tree, a hedge segment, a fence post) is cached or drawn from few primitives and culled to the view. Per-frame work is
  only what moves (a float, a flag, an actor).
- **Check.** Open the Lab's *Rebuilt town · every district* at game size and at 2×, then Watercolor and night. The model should read in the first, and
  hold its silhouette in the others.

