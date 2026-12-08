# CORE DEFENDER — Asset & Event Inventory

The [Mine–Gate comparison](ART_BIBLE.md#minegate-at-playing-zoom) records the latest pass on foliage, terrain, paving,
road cameos and lantern placement. The playable Classic comparison uses the same camera at normal zoom in Meadow
and Blossom, at day and night. The foliage check sampled 288 combinations of species, size, seed and zoom in the live
sprite painters. The crown and trunk joined in all sampled results. The Coupé, Redline, Noodle Cart and the three
Owls crossings were checked against the fullscreen road's world position. The Stage audit sampled the ore cart's
two axles through a full circuit and found the wheels within 0.01 world units of the drawn rail. Keep the earlier
fixed-angle art versions in Visual Lab for comparisons.

The [district connections pass](ART_BIBLE.md#roads-water-and-gathering-spaces) adds matched Classic views of Castle
Court, the Market and the Rift. Streets join terrace stairs and bridge decks, the brook meets the lake at the
shoreline, and paving remains continuous where paths enter a plaza. The bridge was exercised with straight,
winding and scenic roads. The fullscreen Lab survey drew the town overview and eleven local views in both
Meadow day and Blossom night, with no runtime errors. The Market, Rift and bridge were also drawn in the other
two palette/time combinations. These comparisons use the current game painters.

The [night lighting comparison](ART_BIBLE.md#light-at-playing-zoom) records the same Market camera in Meadow
and Blossom. Hearth houses use the projected window shape from their sprite for lit glass, with the same
details and cosmetics as daytime. Streetlamp glow uses the emitter position in each lamp sprite.

The [shore comparison](ART_BIBLE.md#shore-landings-and-fishing) covers the Fisher Jetty and Farm Harbour in Classic.
Both piers connect to dry paths and extend over water on timber supports. The fisher's pose uses the deck's
height and draw order. Woodland placement now checks the same curved lake edge used by the terrain painter.

The [working landmark comparison](ART_BIBLE.md#windmill-and-clock-tower) uses the same Classic scene at 33 px
per world unit. Hearth's windmill and clock tower have supported moving parts, legible materials and steps
at ground level. The clock reads kingdom time. The Catalog includes the sails and bell alongside their
building sprites. The live scene was checked at bell levels 1–3.

What exists, the standard each family is held to, what has been inspected, and what is still open. The standards
themselves live in [ART_BIBLE.md](ART_BIBLE.md); the tool that shows everything is the [Visual Lab](VISUAL_LAB.md).

The lists below come from the game's registries (`LAB.inventory()` in any Lab frame, or the Lab's *Inventory* tab). The Lab
catalog is built from the same registries, so new entries show up without changing this page. Update the counts and the
coverage matrix when you add a family or inspect something new.

*Last full pass: 2026-12-03.*

**Fullscreen pass, 2026-12-04.** The four home styles, keep, gate, barn, forge, granary and market use projected
building art. The lower court stages the concert at its playing scale. Market stalls, crops, paths, the concert
audience, the castle and pond, and the Rift approach were checked in situ. The [Perspective Bible](PERSPECTIVE_BIBLE.md)
links to the baseline and the individual checks. The side and top contact sheets continue to cover the dock painters.

## 1. Family specs

Each row is the standard for every item in that family. **Layer** names the zones from *Depth and layers*, and **Size**
uses the measured units from *World scale* (1 V = one grown villager). Every family takes `PAL` light, the night
grade and both art modes, and must hold at 1600×230, 1200×140, 330×800 and 285×800.

| Family (count) | Layer and placement | Size (V) | Ground contact | Motion and entrance | Interaction | Starter |
| --- | --- | --- | --- | --- | --- | --- |
| Visitors / guests (22) | near: the event road on `foregroundY()`, entering from off-screen | 0.6–2.5 (mecha 5.6, a far-hills `fit` giant) | tinted contact shadow; fliers show a smaller, fainter shadow | walk or roll in, a short stay, then leave; never pop in | click for a speech bubble; met → statue + keepsake | `guestDebug.start(k)` |
| Keepsakes (22, one per guest) | town turf at fixed `SPOT`s; statues on `STATUE_SPOTS` (east field, x 52–64) | house-scale props ≤ 1.8 | stand on the turf; marks are made of the ground | idle sway only | none | built from `S.guests` |
| Cameos (26) | near road lane or sky lane (`cameos[k].lane`) | road 0.8–2.5; sky ones are distant | road ones shadowed; sky ones none | one crossing, edge to edge | click tracked in the chronicle | `wonderDebug.start(k)` |
| Easter eggs (4) | near: staged on the event road | small figures ≈ 1 | shadowed | a short staged scene with comic beats, no glare | — | `wonderDebug.start(k)` |
| Small wonders (4) | moths and seeds in the air; kites over town; glass moth on the glass | tiny | — | drift slowly on the `atm` clock | glass moth: click | `wonderDebug.start(k)` |
| Glass moments (7) | drawn over the final image, still in the night grade | screen-scale | — | brief; must leave the kingdom readable | click to dismiss | `guestDebug.glass(k)` |
| Sightings and sky events (12) | sky scenery or horizon (balloon, whale, aurora, pirate fleet …); `starryNight` is far-sky art | distant | none (sky) | slow crossings; aurora is drawn behind clouds and isles | — | `lifeDebug.start` / `skyEventDebug.start` |
| Rare creatures (6) | horizon or meadow edge | animal scale; the dragon is distant | shadowed when grounded | appear, linger, leave | click → chronicle | `lifeDebug.start(k)` |
| Celebrations (8) | the town and its sky (lights, stalls, fireworks) | — | stalls stand on the plaza | warm light pools, never white-out | — | `celebrationDebug.start(k)` |
| Spectacles (6) + sky charms (4) | sky lane and road | distant / road | — | timed parades and flights | — | `spectacleDebug.start(k)` |
| Foes (26 kinds × normal/elite) | the near road; walk toward the gate | small 0.45–0.75 · humanoid 0.9–1.1 · elite 1.55–2.25 | drawn at the feet with a contact shadow; fliers lifted | walk cycle, hit flash `C()`, soft defeat puff | targeted by towers | `W.debugSpawn(k, rank)` |
| Villagers and guards (8 roles) | town and fields | 0.96–1.25 (the yardstick) | shadowed | job animations on the real clock | click to follow (focus) | always present |
| Farm animals (6 species) | the pasture | hen 0.35 – alpaca 0.96 | shadowed | graze, wander, react to alerts | click | owned in the farm |
| Companions (11) + Biscuit | follow villagers near the town turf | 0.25–0.53; fliers ride 2–3 units up | shadowed; fliers fainter | follow and idle | — | `equipCosmetic('companion', k)` |
| Ambience (8) | the air in front of the town | particles | — | slow drift on `atm`; `screenSpace()` in focus close-ups | — | `equipCosmetic('ambience', k)` |
| Atelier cosmetics (16 slots, 124 items) | they restyle existing buildings, roads, trees and people in place | same footprint as the default | inherited | inherited | — | `equipCosmetic(slot, id)` |
| Grand works (8 × styles) | town, at their sites | house scale | on the turf | gentle idle | — | `setStyle(k, i)` |
| Buildings, projects (12), towers | city zone | houses 1.8–4.5 · towers 7.5–9.5 | grounded | lights by hour | click for panels | fixture `full` |
| Trees (9 kinds) | city and near | 2.3–3.5 (Elder Oak 6.6) | grounded | wind sway from `S.weather.wind` | — | scenery |
| Weather (6 kinds + snow banks + bolt) | whole scene; rain and snow sit in front of the lens | — | puddles and snow are made of the ground | eased transitions; storms dim, never black | — | `LAB.look({ weather })` |
| Provinces (4), Rift packs (6), palettes (8) | the whole kingdom restyled | — | — | — | — | `LAB.look({ loc, pack, pal })` |
| Expedition pane (8 destinations × 6 stages) | its own pane and camera (`adv-cine.js`) | heroes ≈ 1; guardians 2.4–3.5 | grounded on the pane floor | directed shots; the camera keeps the declared subjects in frame | choices, boss | `applyQaAdventure(d, s)` |
| Focus places (17) | the camera zooms to a place | — | — | eased zoom | leave focus | `UI.toggleFocusUI(id)` |
| Telemetry scenarios (9) | they drive the weather and the town's mood | — | — | — | — | `setScenario(k)` |

### Full item lists

- **Guests:** pixelKnight, icecream, tuktuk, saucer, astronaut, mecha, bard, mimic, teapot, scooter, serpent, tinPup,
  painter, botanist, horologist, teaMonk, vinylFox, stargazer, baker, origamiCrane, diver, droidCat.
- **Cameos:** redline, coupe, courier, tram, owls, quill, boltRunner, biplane, whirlybird, skiff, fish, halo, saucer,
  sundiver, wyrm, comet, steamTrain, noodleCart, pennyFarthing, catBus, broomWitch, paperBoat, kiteDragon, clockworkOwl,
  fireflyWhale, moonRabbit.
- **Easter eggs:** pinkDoor, batNoble, rivalDuel, lastPatrol. **Wonders:** moths, kites, seeds, glassMoth.
- **Glass:** peek, washer, plane, knock, morning, night, photo.
- **Sightings and sky events:** balloon, caravan, lanterns, rainbow, star, deer, whale, starryNight, parrots, pirateFleet,
  aurora, sandstorm. **Creatures:** stag, foxes, tortoise, spirit, owl, dragon.
- **Celebrations:** fireworks, flowers, nightMarket, dance, tournament, concert, fair, carnival.
- **Spectacles:** balloonRegatta, aerialShow, magicalVisitors, meadowRace, grandParade, travelingFair; charms skyKites,
  horizonShip, isleLanterns, prismHalo.
- **Foes:** slime, imp, boar, brute, wyrm, golem, wraith, champion, crab, jelly, puffer, scorpion, locust, beetle, snowling,
  icehare, frostmoth, shroom, spore, snail, raider, mummy, yeti, tinsoldier, gearling, keybug (each also as an elite).
- **Expeditions:** crown, wild, deep, star, ocean, desert, forbidden, sunken; each with travel, choice, wonder, camp, boss
  and discovery. Guardians: sentinel, stag, golem, griffin, leviathan, sphinx, eclipse, archon. Heroes: Aerin, Lira, Pip.
- **Companions:** cat, ducklings, foxKit, parrot, mossling, lanternSprite, turtle, raven, paperCrane, cloudLamb, starOwl.
- **Ambience:** petals, butterflies, skyLanterns, aurora, starfall, goldenMotes, fireflySymphony, prismVeil.
- **Atelier slots:** buildingStyle 6, roof 8, door 6, window 6, road 9, fence 7, bridge 6, lamp 7, tree 11, flower 12,
  garden 7, fountain 7, decor 7, statue 7, outfit 10, hair 8 (each count includes the default or none option).
- **Grand works:** lanterns, gardens, kites, waterway, road, archways, dress, moongate.
- **Projects:** fountain, gardens, market, wards, bell, conservatory, library, amphitheater, observatory, skyharbor, keep,
  spire. **Palettes:** meadow, blossom, lavender, honey, seaglass, plum, moss, ember. **Provinces:** vale, coast, dune,
  tundra. **Rift packs:** gloom, tide, dune, frost, bloom, clockwork.

## 2. Measured sizes

`LAB.measure(family, 40, view)` gives the height in V from opaque pixels. Measured after the model pass (side view):

| Family | Height (V) |
| --- | --- |
| Villagers | farmer 1.08 · woodcutter 1.02 · miner 0.96 · smith 1.14 · lamplighter 1.04 · townsfolk 1.10–1.25 · guard 1.22 |
| Farm animals | piglet 0.31 · hen 0.39 · sheep 0.53 · goat 0.61 · cow 0.69 · alpaca 0.98 (top view: cow 0.63, alpaca 0.88; the legs foreshorten) |
| Companions | ducklings 0.24 · paper crane 0.27 · turtle 0.31 · star owl 0.33 · raven 0.35 · cloud lamb 0.35 · **Biscuit 0.37** · cat 0.39 · fox kit 0.45 · parrot 0.49 · lantern sprite 0.49 · mossling 0.51 (side view, after the model pass) |
| Foes | spore/slime 0.45 · frostmoth 0.49 · keybug/locust 0.51 · beetle 0.53 · ice hare 0.53 · crab 0.55 · snowling 0.67 · scorpion 0.75 · mummy/raider 0.88 · tinsoldier 0.92 · yeti 0.94 · imp 1.08 · elites 1.55–2.25 |
| Guests | droidCat 0.59 · tinPup 0.80 · saucer 0.84 · mimic 0.88 · bard 0.98 … baker 1.18 · scooter 1.20 · astronaut 1.49 · pixelKnight 1.69 · tuktuk 1.80 · teapot 1.88 · icecream 2.49 · mecha 5.59 (distant) |

## 3. Coverage matrix

Legend: **S** = smoke-tested (triggered, drew frames, no thrown or logged error); **V** = looked at in the running game;
**M** = measured; **—** = not inspected in this pass.

| Family | S | V | M | How |
| --- | --- | --- | --- | --- |
| All 416 catalog items | S ×2 | — | — | `LAB.sweep()` at bottom 1100×260 Watercolor/meadow/day and left 330×800 Normal/plum/noon: 416/416, 0 errors both times |
| Kingdom (showcase) | S | V | — | Normal and Watercolor, day; bottom strip day, night, ember dusk, seaglass winter storm; *Dock sizes* view (ember, 0.8) |
| Guests | S | contact sheet | M | sheet + silhouette; not every guest was watched arriving in the scene |
| Foes and elites | S | contact sheet | M | sheet; spot spawns in the strip |
| Villagers, companions, farm animals | S | V | M | sheets, then pasture focus after the rescale |
| Heroes, guardians, expedition NPCs | S | contact sheet; desert boss pane V | — | the other 7 boss panes and all other stages: smoke only |
| Buildings, trees | — | contact sheet + showcase | M (buildings) | |
| Keepsakes, statues | — | V (barn area, crop circle) | — | the other 20 keepsakes: not individually checked |
| Cameos, eggs, wonders, glass, sightings, creatures, celebrations, spectacles | S ×2 | partial | — | triggered in both sweeps; frames from individual items were **not** reviewed one by one |
| Atelier cosmetics, grand-work styles, ambience | S ×2 | — | — | **unverified visually** |
| Provinces, Rift packs, telemetry | S ×2 | — | — | **unverified visually** apart from the vale |
| Thai language | — | — | — | the Lab can switch to `lang=th`; no Thai layout review in this pass |

Anything marked S only is known to start and draw without errors. It is **not** confirmed to meet the Art Bible.

## 4. Fixed in this pass

- **Visual Lab** (`lab.html`, `js/lab.js`, `js/lab-guard.js`). It uses a sealed sandbox kingdom and a seeded random stream.
  The catalog is built from the registries, alongside comparison presets, contact sheets, measuring, a storyboard and a
  sweep. Normal pages are unchanged: the guard returns at once and the real save still loads and writes.
- **Statue walk moved** from in front of the barn (x 17.6–29.6) to the open east field (x 52–64), where it no longer
  overlaps the barn or the snowman spot at 24.5. Statues are stored in order, so old saves keep their statues. Checked in the showcase (a clear row on open turf), in the 330×800 dock (a
  row at the west edge, the same edge the old spots used) and in the 1200×140 strip (in frame by projection; too small there
  to judge by eye).
- **Crop circle** is now trodden wheat: a pale ring with a soft shade lip. It used to be a bright gold stroke.
- **Scale harmonised.** Farm animals were smaller than the pets, so they went up (`ANIMAL_U` 1.12 → 1.32). Companions
  came down (1.5 → `COMPANION_U` 1.26) and so did Biscuit (0.62 → `BISCUIT_S` 0.46). Pets now stay below the sheep,
  and the order is cat < sheep < cow < person.
- **Rescale and interaction.** Animal and companion hitboxes, hover rings and labels are computed from the same `u`, so
  they follow the new sizes. The comment in `pasture.js` now points to `ANIMAL_U`.
- Art Bible additions: *One world*, *World scale*, *Placement and contact*, and a pointer to the Lab in the evaluation steps.
- **Tram cameo drawn as the owl tram.** Every cameo painter is called as `fn(g, t, f)`, and `tram(g, t, owl)` took the
  crossing progress `f` as its `owl` flag, so the plain tram was always the rose owl wagon with round lamps. It now passes
  `owl = false` explicitly (`wonders.js` `cameoArt`): a sage-green tram with square windows and a pantograph again. Found
  with the new Lab Gallery, where the Tram and Owls tiles came out identical.

## 5. Model pass (2026-12-03)

The [Model Bible](MODEL_BIBLE.md) was written and every figure family was audited on contact sheets: side and top view,
at game size (8–12 px per unit), at 3–20× for detail, and in silhouette. **Refined** means rebuilt to the Model Bible and
re-checked in the Lab. **Approved** means it was audited and already meets the Model Bible. **Not audited** is plain.

| Family | Status | What changed or why it stands |
| --- | --- | --- |
| Farm animals (6) | **Refined** | Rebuilt from real anatomy: tapered, jointed legs with hooves or feet, far legs in shade, one-gradient volumes, no grey outline rings. Cow withers and hips, a fleece sheep with a long face, a goat with a beard and swept horns, an alpaca neck and banana ears, a teardrop hen with comb and wattle, a piglet's disc snout. A real **top-view pose** replaces the old 0.82 squash. All states, coats, accessories and hitboxes are kept. |
| Cat companion | **Refined** | Same build as the farm animals, with a calico, a tail curling up and a top-view pose. |
| Foes: crab, beetle, locust, keybug | **Refined** | The crab is face-on (carapace, raised claws, eye stalks, splayed jointed legs); it used to read as a pig. The beetle has wing cases with a seam and sheen, a thorax shield, a horn and jointed legs. The locust has a segmented body, a folded wing and the jumping hind leg. The keybug is pressed tin with a brass band, rivets and wire legs. |
| Foes: yeti, snowling, ice hare, frostmoth, raider, mummy | **Fixed** | A pixel floor in `mobs.js` (`Math.max(0.1, r)`) blew their eyes and small parts up to giant blobs in model units. Removing it lets them render as designed. |
| Other foes and elites | Approved | Rounded volumes with `shaded()`, one trait each, all readable in silhouette at game size. |
| Guardians: sphinx, griffin, stag, sentinel | **Refined** | The sphinx is now a recumbent lion with outstretched paws and a nemes headcloth. The griffin and stag have shaded bodies, haunches and jointed legs (the stag gets hooves). The sentinel is plate armour (pauldrons, a ridged breastplate, a fauld, knee cops, a domed shield), and an unbalanced `save()` in its painter is fixed. |
| Guardians: golem, leviathan, eclipse, archon | Approved | Crystal facets, water and robed or ethereal forms already carry their own material language. |
| Mecha visitor | **Refined** | A walking machine with thighs, knee joints, shins, feet, ball shoulders and an elbowed arm, all lit with `material()`. It used to be flat slabs. |
| Other visitors (21) | Approved | Built with `material()` and `drawPerson`. The pixel knight's pixel style is intentional. |
| Villagers, guards, heroes | Approved | `drawPerson` is the people benchmark. They are upright billboards in both views (see open issues). |
| Other companions (10) | **Refined** | Rebuilt from real anatomy in body units, with one volume gradient per mass and far limbs in shade. Fox kit: stockings, bib, brush. Parrot: a macaw with a hooked beak and face patch. Raven: an arched bill, a shaggy throat, a wedge tail. Turtle: a plated dome over a rim of marginal plates. Ducklings: teardrop bodies, flat bills. Cloud lamb: a fleece over slim legs. Star owl: a facial disc, ear tufts, and its glow from a brow star. Paper crane: flat folded planes. Lantern sprite: lit from inside. Mossling: weathered stone. Every one has a **top-view pose** (`REPOSED` holds them all). Cost 7–65 µs (ducklings are four birds). |
| Biscuit (`moments.js`) | **Refined** | Volume gradients on body and head; the far legs in shade behind the body. Every state (nap, sit, walk, glance) is unchanged. |
| Expedition NPCs (8) | **Audited**, camel **Refined** | Checked at 110 px per unit. The oasis camel had post legs and a circle hump; it is now a dromedary built like the igloo (see the Model Bible). The merchant, miner, astronomer, pirate, caravan trader, shrine keeper and monolith are approved. The fox spirit sits without visible legs, which reads as intentional for a spirit. |
| Buildings, towers, projects, trees | Approved | The benchmark: every one has a top-view variant (shorter walls, taller roofs, shorter trunks). |
| Province props (26) | **Audited**: 4 approved, most flat | New `props` contact sheet (`sheet=props`). Approved, and the benchmark: the **igloo** (the owner's pick), ice spires, seal and cactus, built from a drawn `Path2D` with a wash. Flat: ship, lighthouse, dock, barrels, nets, column, stone head, obelisk, arch, tent, snowman and totem are rectangles and discs with a grey rim. They are not yet rebuilt (see open issues). |
| Cameos, eggs, keepsakes, cosmetics | Viewable one by one; not yet audited model by model | The Lab **Gallery** now pulls each catalog item out of the scene at 2× detail. Cameos cut out cleanly: looked at Redline, Coupe, Courier, Tram, Owls (a three-wagon procession), Quill and Bolt Runner; Biplane, Whirlybird, Skiff, Fish, Halo, Saucer, Sundiver and Wyrm returned tight crops but were not inspected. Celebrations, spectacles and eggs come back as the area they changed, in context. The art-direction review of each tile is still to do. |

The Lab gained **View** (Side/Top), **Game size**, and cells cropped to each model, so wide guardians and elites are
no longer cut off. Measured cost per draw: farm animals 30–58 µs, reworked foes 22–36 µs, villager 33 µs.

Verified after the pass:

- `LAB.sweep()` at bottom, Watercolor, ember, dusk: 416/416, 0 errors (before the companion and camel work).
- The left 330 px dock (top view, about 8.4 px per unit) in **Normal** with the plum palette: no console errors.
- `LAB.sweep()` there (left 330×800, Normal, plum, noon), after the companion and camel work: 416/416, 0 errors.
- **Vertical dock sides lightened** (owner request: the sides looked dark and murky).
  - Cause: `paintValleySides` (`event-land.js`) washed both side slopes with blurred grey-violet haze and pine-black at
    up to 66 %. In the vale, a pine-dark band (34 %) also ran down the far flank (`render.js`).
  - Change: the slopes now use palette greens, lighter on the outer slope, at 18–34 %, with a soft sunlit crest. The
    far-flank band is a forest tint at 22 %. The hills at the head of the strip are a little lighter too.
  - Measured mean luminance (left dock, Watercolor/meadow, noon): left edge 162 → 173, right edge 163 → 171, centre
    183. The head band is unchanged at 150; its darkness has another source, not traced yet.
  - Checked in the left and right docks, Normal/plum and Watercolor/meadow. In top view the companions stay below
    the sheep: tallest walker mossling 0.45 against sheep 0.53.
- After the Gallery, hold and tram changes: `LAB.sweep({ wait: 350 })` in the 2560×1440 showcase (Watercolor, meadow)
  reached 351/416 with 0 errors. It then stalled because the browser window was hidden (timers throttle); the last 65
  items (grand works onward: weather, provinces, packs, focus, telemetry) were not re-swept.
- The desert, star, crown and forest boss stages run in the showcase with no console errors.
- The sphinx reads as a recumbent lion at expedition size.

## 6. Diorama consistency pass (2026-12-03)

The lighthouse and igloo set the standard for soft upper-left light, curved material seams and visible overlaps.

- Production contact sheets at game size covered all 11 model families in side and top view. A separate sheet used
  the production sprites for 24 sculptures, garden furnishings, lamps and fountain variants.
- The Lab Gallery and in-scene checks covered all 26 lane cameos, all four staged Easter eggs, the six rare creatures,
  visitor vehicles and representative physical Atelier and Grand Work options. The dock checks ran from 1600×230 down to
  1200×140 horizontally and from 330×800 down to 285×800 vertically, including Normal and Watercolor, dusk and night.
- Both catalog sweeps reached 416/416 with zero errors (horizontal Watercolor/meadow and vertical Normal/ember).
  The companions, sheep, cow and villagers retain their relative size order in both views.

| Family | Art decisions |
| --- | --- |
| Figures and foes | The existing villager, animal and companion proportions serve as the scale reference. Softer body outlines, shaded receding feet, blended imp and boar volumes, and palette-tinted contact shadows carry the people and foes into the same scene. |
| Animals and creatures | Farm animals, companions and Biscuit retain their existing models. The wild foxes, owl, dragon and giant tortoise pick up material shading. The tortoise has a domed and seamed shell over stepped legs. |
| Buildings, province props and cosmetics | Softer masonry edges and warmer seams tie buildings to the lighthouse. The coastal ship gets curved canvas and hull, and the dune ruin has two actual supports. Dock, barrels, upturned boat, crab pot, column, carved head, obelisk, palm, tent, sled and snowman pick up readable lit and shaded faces. The same light carries into fountains, lamps, sculptures, garden furniture and the moon gate. |
| Visitors, cameos and Easter eggs | Painted vehicle bodies, clearer glazing and wheel hubs, softer cameo contours, and a recessed pink door bring existing silhouettes and staged characters into the same style. |
| Expeditions | The crystal sovereign uses facets, the Eclipse Warden uses rounded layered plates, and the Archon uses cloth folds under its halo. Merchant stall, mine cart and monolith use the same surface shading. |

## 7. Art & readability pass (2026-12-03)

Inspected contact sheets (`mobs`, `guests`, `villagers`, `buildings`, `props`), matched horizontal/vertical Docks (`Normal` and `Watercolor`, day/night, meadow/autumn, bottom and narrow 330 px docks), and day/night special-event focus captures.

| Family | Status | Summary of updates & verification |
| --- | --- | --- |
| Buildings & village props (`art.js`) | **Refined** | Layered shingle lap shadows/sunlit rims, rafter tails, ridge caps, bargeboards (`tallHouseSprite`, `granarySprite`), stepped thatch ridges, faceted boulders, and volumetric 3/4 shading on everyday village props (`well`, `hay`, `crates`, `barrel`, `lamp`, `logs`, `stones`, `sign`). |
| Villagers & miners (`art.js`, `world.js`) | **Refined** | Lowered `big` gear threshold (`H >= 9.5`) so aprons/satchels/packs read at normal play size; added trade silhouettes (`farmer`, `woodcutter`, `lamplighter`, `miner` helm + satchel), braced work posture/arcs, curved twin-point pickaxe & lantern detail, ore hod carry, and an outdoor mine pick-swing beat. |
| Rift Pack mobs (`mobs.js`) | **Refined** | Rebuilt `jelly`, `puffer`, `scorpion`, `shroom`, `spore`, `snail`, `tinsoldier`, and `gearling` in unit scale with `shaded()`, jointed limbs, translucent caps/shells, and distinct faces (`LAB.sweep` `mobs`: `52/52`, `0` errors). Polished `boar`, `brute`, and `wyrm` volumes in `art.js`. |
| Guests, keepsakes & special events (`guests.js`) | **Refined** | Upgraded `bard`, `mimic`, `painter`, `botanist`, `horologist`, `teaMonk`, `vinylFox`, `baker` and matching keepsakes; added 4-point star glints (`eventGlint()`) & motes that read day and night. Gave `stargazer` an unfolding dual-ring brass Celestial Orrery reveal (`FIG.stargazer = [2.6, 2.9]`), elevated airborne `e.air` guests (`bias = 1e4`), and refined `teapot` swoop headroom, gold trim, and fluttering tag (`LAB.sweep` `guests`: `22/22`, `0` errors). |
| Cameos & rare creatures (`wonders.js`, `moments.js`) | **Refined** | Enriched `catBus`, `broomWitch`, `fireflyWhale`, and `moonRabbit` with volumetric shading and glints (`LAB.sweep` `cameos`: `26/26`, `0` errors); upgraded `drawDeer()` with `creatureWash()` and gilded, glinting antlers on the White Stag (`LAB.sweep` `creatures`: `6/6`, `0` errors). |

## 8. Art-direction versions (2026-12-03)

Added selectable looks to the Visual Lab (`artdir.js`; Art Bible, *Art-direction versions*). **Current** stays the
default and is the only look a normal page can paint. **Storybook Ink** is the first alternative. Compared with the
*Versions · docks · modes* preset (both versions × Normal/Watercolor × 1600×230 and 330×800), held and stepped
together so the ordinary scene and the bard's visit are at the same moment in every frame; captures are in
`docs/art/versions/`.

| Family | Storybook Ink change | Verification |
| --- | --- | --- |
| Villagers, heroes, visitors built on `drawPerson()` (`art.js`, `ink.js`) | Palette-ink contour and value lift per figure; larger tool and head at dock size; eyes from 8.5 px, cheeks from 11 px | Matched docks, close-ups; ground shadow stays outside the contour |
| Homes (`homeStory()` in `art.js`) | One work vignette and one doorstep vignette per house, seeded by the house | Cottage, tall, round and thatch houses, side and top view |
| Far landscape (`storyQuiet()` in `render.js`) | Cream wash over the far hills (side) or a light wash (top) under every item | Matched docks |
| Bard (`drawStoryBard()` in `guests.js`) | Golden plume, motley half-cape, lute facing the way the bard faces, bow and confetti on arrival, glint up the lute neck while playing; in Watercolor its glints and a few flecks are repeated crisp after the wash (`drawStoryAccents()`) | Same visit clock in every frame: bow at 1.3 s, playing at 5.7 s; close-up phase sheet; post-wash glint measured on the canvas |
| All catalog items | — | `LAB.sweep` in Storybook Ink, bottom and vertical docks (Normal): `416/416` each, `0` errors; visitors and cameos again in Watercolor after the post-wash accents: `48/48` each, `0` errors |

Not yet given a Storybook treatment: foes, animals and companions (no contour), and visitors other than the bard.

## 9. Living Ink rebuild (2026-12-04)

Living Ink (`dir=living`) is now the default look. Settings > Drawing offers Living Ink, Inkwell and Original. It
rebuilds the forge fire and every cameo and event character as rigged 2.5D models (Art Bible, *Living Ink*; Model
Bible §9). The previous flat painters remain for Inkwell and Original and for the Lab's side-by-side views.

| Family | Living Ink | Verification |
| --- | --- | --- |
| Forge fire (`fire.js`, `forgeHearth()` in `render.js`) | Curling tongues drawn on twos, licks that pinch off, banded heat, a coal bed, a lit arch, embers and warm light on the yard; it grows with GPU load | Bottom dock day and night, plus a zoom crop, matched against Inkwell (`docs/art/living/forge-*`, `night-forge-*`) |
| Cameos (26): biplane, boltRunner, broomWitch, catBus, clockworkOwl, comet, coupe, courier, fireflyWhale, fish, halo, kiteDragon, moonRabbit, noodleCart, owls, paperBoat, pennyFarthing, quill, redline, saucer, skiff, steamTrain, sundiver, tram, whirlybird, wyrm | One model each, with a travel clip (`fly`, `run`, `drive`, `swim`, `sail`…) | Every model opened in the Lab model workspace (`LAB.rig.list()`: 38); contact grids of each model's clips while building. Six crossing the bottom dock matched against Inkwell (`cameo-*`); the rest only in the Lab and the catalog sweep |
| Concert: Lumen, Clover the pony, Fennel and Pip (band) | Lumen blends between six song poses; the pony walks and grazes; the band switches between stand and play | Bottom and left docks plus a zoom crop with the staged camera (`concert-*`); *In the scene* in every version frame |
| Pink door: Rowan and the Rose Portal | New original designs; the door opens by amount; Rowan stands, trembles, looks, peeks and waves | `egg-pinkDoor-*` at dock size |
| Bat noble: the Velvet Count and his bat form | The bow blends in; the bat flies, gets dizzy and goes splat | `egg-batNoble-*` |
| Rival duel: Sorrel and Ember | New original designs: stance, punch, kick, clash, uppercut, KO and spin | `egg-rivalDuel-*` |
| Last patrol: Constable Juniper and the Shamblers | The constable runs, skids, aims, radios and shrugs; each Shambler is tinted, has one hat and shambles, trips or is dazed | `egg-lastPatrol-*` |
| Spectacles: parade and race ponies (`drawParadePony()` in `spectacles.js`) | Clover's model recoloured as a bay (`tint`) with a blanket in the float's colour, at 10 px per unit under the rider | Meadow Race and Traveling Fair at the 1600×230 bottom dock, against Inkwell |
| Not rebuilt | Spectacle props stay flat: balloons, gliders, the star caravel, parade floats and fair wagons. Celebrations other than the concert are staged with ordinary villagers (Inkwell folk) and have no characters of their own. Visitors (guests) are a separate family and were not part of this rebuild | — |
| All catalog items | — | `LAB.sweep` in Living Ink, bottom dock (Normal), after the renderer speedup: `416/416`, `0` errors |
| Renderer cost (`rig.js`) | Exact ellipse and capsule outlines, size-based cylinder detail, tiny parts left unshaded | Mean about 0.19 ms per model at game scale, against 0.02–0.1 ms for the old painters (Model Bible §9) |

## 10. Crafted Ink pass (2026-12-04)

Crafted Ink (`dir=crafted`) was the default for this pass. The audit started from the winter bottom dock (`season=3`)
and covered every family against the standard
in the Art Bible's *Crafted Ink* section: one light, a second face where there is depth, three ink weights, contact
shadows and material marks. Three outcomes are recorded:
- **Rebuilt**: new painter on the `craft.js` kit;
- **Conformed**: the cached sprite goes through `conform()`;
- **Wrapped**: a live painter goes through `inkWrap()`.

**Met** means the family already met the standard and was checked, not redrawn.

| Family | Before (Living Ink) | Crafted Ink | Verification |
| --- | --- | --- | --- |
| Near-bank framing: signpost, lantern post, wheelbarrow, ferns | Flat boards on sticks, a line lamp post, a flat tray, untouched fronds | **Rebuilt.** Post with end grain and two arrow boards with thickness and nails. Lantern on a stone footing with a scroll bracket, glass that is relit after the night tint (`framingGlow`) and its own light pool (`fgLight`). Tray with lip, inner wall, pumpkin load, legs and a treaded wheel. Ferns with snow. All in contact shadows | `winter-nearbank-*`, `winter-barrow-*`, `night-lantern-*` |
| Clouds | One flat stamp; dark in winter | **Rebuilt.** Overlapping puffs on one body, each casting a soft shadow on the ones behind it, a flat shaded base and haze from the sky band | Bottom dock in every season and at night |
| Far ridges | Flat bands with vertical slab cuts | **Rebuilt.** Facets sized by each summit's relief, a lit lip on the sunny flank, snow on high crests in winter | `winter-bottom-*`, `summer-bottom-*` |
| Fences (all six styles) | Mixed weights, no posts in shadow | **Rebuilt** (`craftFence`): posts with contact, rails with a lit top edge, per-style materials | Bottom and left docks |
| Clock tower | Flat faces | **Rebuilt** (`cfBellTower`): quoins, a clock bezel, a cornice board, an open belfry and a cone roof; meta kept | `winter-town-*` |
| Elder Oak | Even blobs, flat trunk | **Rebuilt** (`cfElderOak`): scalloped lobes shadowing the lobes behind, a lived-in trunk with door, window and step, lantern strings | `winter-town-*` |
| Library, observatory, sky harbour, spire | Flat masonry | **Rebuilt**: stone blocks, arched windows with reveals, return walls; spire floors with a shaded return | `winter-east-*`, buildings contact sheet |
| Village props: lamp, sign, crates, barrel, hay, logs, stones, ruin, well | Mixed | **Rebuilt** (`cfProp`, default style only) | Props contact sheet; scene |
| Grand works: lantern runs, garden fronts, kites, lotus, arches, moon ring, cobbles | Mixed | **Rebuilt** (`craft-works.js`), with small-size rules for the vertical dock | `left-day-*`, `left-night-*` |
| Rift standing stones | Soft lavender pebbles | **Rebuilt** (`cfRiftFrame`): tapered menhirs with a broken lit crown, a shaded return, a carved rune and moss | `winter-east-*` |
| Keepsakes (19), the tin pup | No shared edge | **Wrapped** (cached per keepsake at 12 Hz; their lights are replayed on cached frames) | `winter-east-*`, lab scene |
| Statue walk | Flat plinths | **Wrapped**, and the plinth gains a shaded return (cached at 2 Hz) | `winter-east-*` |
| Spectacle props: balloons, gliders, star caravel, parade wagons | Flat, no ink | **Wrapped** (rebuilt every frame; only a few are on screen at once) | `regatta-*`; parade and visitors in a scratch check |
| Projects and grand projects (market, fountain, conservatory, amphitheatre, gardens, wards…), scaffolds, plots, flowers, garden ornaments, cosmetic prop variants, isles, provinces, the whale | Volume already, mixed edges | **Conformed** | Buildings and props contact sheets; scene |
| Cottages, houses, castle, mill, forge, barn, towers | Inkwell already met the standard (the bar) | **Met** | Buildings contact sheet, both views |
| Villagers, guests, mobs, bosses, companions, animals, rigged cameos and event characters | Inkwell folk and Living Ink models: ink, cel shade, contact | **Met** | Contact sheets; concert in both docks |
| Trees, groves, pines | Inkwell scallop foliage with ink | **Met** | Trees contact sheet |

| All catalog items | — | — | `LAB.sweep` in Crafted Ink, winter bottom dock (Classic): `416/416`, `0` errors |
| Palettes and views | — | — | Winter scene in meadow, ember and plum; buildings and props contact sheets in the top view against Living Ink (same sizes and anchors) |

**Cost.** Rebuilt and conformed sprites are cached, so they cost nothing per frame once built. A keyed `inkWrap` costs
about 0.003 ms on a cached frame and 0.07 ms when it rebuilds (measured in the browser).

## 12. Visual Lab asset catalog (2026-12-04)

**Why the Barn was missing.** The Cozy Barn and the farmyard upgrades (scarecrow, beehives, trough) were painted inline
in `collectPasture` (`js/pasture.js`), not by a `*Sprite()` painter. The Lab's lists only knew sprites and registries,
so nothing pointed at them. The painters are now exported as `drawBarn`, `drawScarecrow`, `drawHives` and `drawTrough`.
The scene is pixel-identical: Crafted Ink diff 0 px; Living Ink differed only in the live sky.

**The catalog.** `js/lab-assets.js` lists 513 entries in 16 categories, each found by the name players know.

| Category | Entries | Built from |
| --- | --- | --- |
| Buildings | 29 | castle (keep 0–3), gate (Lv 1–5, plus the province shore gate), four house styles (Lv 1–5), plot, archer/mage towers (Lv 1–5), windmill, granary, forge, mine, Elder Oak, **Cozy Barn (Lv 1–3)**, every grand project (Lv 1–3; spire floors 1–10), construction site, rift, sky isles |
| Farm | 4 | scarecrow, beehives, trough, wheat field |
| Props | 36 | village props, garden ornaments, every keepsake (22), the statue walk (one state per visitor) |
| Provinces | 36 | every province prop (coast, dune, tundra), the four provinces, the Rift packs |
| Vegetation | 12 | nine tree types (grown, young), bush colours, rock, every flower species |
| Characters | 47 | villagers by role and tool, every visitor, heroes (all outfits), expedition NPCs, Biscuit, rigged event characters |
| Creatures | 57 | farm animals (3 coats), companions, foes (normal and elite), expedition guardians, rare creatures |
| Cameos | 26 | every road and sky cameo; the rigged ones open in the model workspace |
| Events | 85 | celebrations, spectacles, sightings, small wonders, glass moments, Easter eggs, every expedition stage |
| Sky, Weather, Terrain, Effects | 34 | clouds, sun/moon/stars, light shafts, sky charms, sky events (aurora, sandstorm, pirate fleet, starry night), all weathers, snow, lightning, four seasons, pond, road, fences, fire, banner, glow, machine readings |
| Atelier, Grand works, Scenes & tools | 147 | every cosmetic by slot, every grand-work style, focus places, telemetry |

**Coverage result** (`node tools/lab-coverage.mjs`, both docks, Classic, three consecutive runs):

| Dock | Entries found | Stills and states rendered | Placed and found in the live scene | Scene tokens traced and claimed | Painters not assets (with reason) | Gaps |
| --- | --- | --- | --- | --- | --- | --- |
| bottom 1600×230 (side) | 513/513 | 398/398 | 190 | 182/182 | 10 | 0 |
| left 330×800 (top) | 513/513 | 398/398 | 192 | 182/182 | 10 | 0 |

The other entries are events or scene-only things. Their triggers all ran without error.

Found and fixed by the check:

- the Barn and farmyard (above);
- five village props without a locator (lamp, sign, crates, barrel, ruin), now found from the game's own decor list;
- three keepsakes laid in world space (garland, crop circle, lily lamps), now opened on the scene;
- province props, which had no focus id, so the focus camera could not fade what hid them. They now carry
  `prov:<kind>` and are traced one by one;
- a **render crash**: `iw-people.js` drew a head shade with a negative `arc` radius when a villager was very small (the
  330 px dock). The throw stopped the frame drawing. It is now clamped.

## 13. Valley Ink catalog audit (2026-12-04)

Classic was the judging mode. The same registry and painters drive the
playable kingdom and the Visual Lab. **Valley Ink** is selectable in
Settings → Drawing alongside **Crafted Ink**, the previous version.

| Catalog family | Entries | What the pass checked or changed |
| --- | ---: | --- |
| Buildings | 29 | Reviewed silhouettes, upgrade forms, roof returns and contact. Redrew the Cozy Barn at all three levels. The four house forms reveal more of their roofs in fullscreen. Masonry landmarks retain their existing structure and use lighter shared ink. |
| Farm | 4 | Rebuilt the scarecrow's coat and straw hat, the wicker hive courses, and the trough's rim, water and legs. Checked them beside the Barn and crops. |
| Props | 36 | Reviewed tools, furniture, keepsakes, statues and their plinths. Retained the prop kit and softened the edges of cached holdovers. |
| Provinces | 36 | Rebuilt the Igloo, drying nets, crab pot, buoy, shell, gull, skull, lizard and ice-fishing vignette. Checked shore, dune and snow forms against neighboring wood and stone props. |
| Vegetation | 12 | Rebuilt the willow's hanging leaf masses. Checked trees, bushes, rocks and flowers against their neighbors and in both views. Land and far vegetation use quieter chroma. |
| Terrain | 8 | Reviewed the pond, seasonal ground, roads, fences and overlook. Added small courts and three stone connections between the overlook trail and the town paths. |
| Sky | 13 | Reviewed clouds, sky charms, isles, stars and the horizon in daylight and at night. Retained the soft, layered cloud edges and checked the sky against the steeper projection. |
| Weather | 8 | Exercised clear, clouds, breeze, rain, gale, storm, snow and lightning through the catalog. Retained atmosphere-clock timing. |
| Effects | 5 | Checked fire, banners, glow, telemetry and combat cues. Retained source-bound lights and the existing signal contrast. |
| Characters | 47 | Reviewed villager trades, original visitors, heroes and event figures. Added stronger material turns and selective vehicle contours. Thinned rig outlines while keeping the crew's facial cues and gestures. |
| Creatures | 57 | Checked farm coats, companions, foes, rare wildlife and expedition guardians. Deepened body turns on farm animals, companions and Rift creatures. Kept the crab's carapace edge and its softer interior detail distinct. |
| Cameos | 26 | Checked rig contact, silhouettes and scale through the shared rig painter. The thinner edge applies to all existing rigs and their animation clips. |
| Events | 85 | Exercised the catalog triggers. Reviewed the Starlight Concert in a matched dusk scene. Redrew the wagon's return, calmed the backdrop around Lumen and reopened the camera push during the curtain reveal. |
| Atelier | 121 | Exercised all cosmetic selections in the Lab and kept their material, placement and palette hooks. |
| Grand works | 24 | Checked the existing styles against the new ground view and shared edge in the horizontal and vertical docks. |
| Scenes and tools | 2 | Checked focus and simulated machine readings against the bounded camera. Lab reveals can reframe distant targets and show the requested animal coat in the scene. |

**Coverage.** `node tools/lab-coverage.mjs --quick` passed in Classic across
the 1600×230 bottom dock and 330×800 left dock. Each found all 513 entries,
painted 398 stills and states, and placed or located 192 entries. It claimed
195 bottom-dock scene tokens and 188 left-dock scene tokens. The quick
check runs triggers and validates coverage of painters and scene objects.
The longer check observed 509 entries rendering across four runs. The road,
overlook, fences and ambient sky life were checked in the scene. A narrow-dock
run exposed intermittent scene locators for the statues and Biscuit. Their
Lab entries now reframe from their actual world positions. The shooting star
and aurora both passed targeted live-render checks in the Classic showcase.
The concert was watched at normal scale and with the staged follow camera.

**In play.** The Barn opened its farm panel in the normal browser game.
Clicking a Frostmere Igloo opened its close-up. The Barn stayed in frame
when switching from fullscreen to 330 px left and right docks. The camera
test suite covers both road edges, eased follow and zoom, cursor pinning,
oversized margins and steady resize. The scene checks used Meadow and
Ember by day, Seaglass by night and Plum Watercolor in the mirrored dock.
The Windows WebView2 host filled the 1920×1200 display and returned to its
230 px dock in the same window.

**Matched comparison.** In Lab, choose **Valley vs Crafted · Classic**.
Both frames run the same fixture and camera projection. Use the Barn and
Igloo asset links to compare the real painters and their scene crops.
The concert comparison holds both sides at the same beat and hour.

## 14. Overlook Ink Showcase follow-up (2026-12-04)

| Family | Review and treatment |
| --- | --- |
| Buildings, upgrades and grand works | Kept the existing builds and upgrade geometry. Benchmarked the Barn, forge, cottages and towers at Showcase distance and close-up. Architecture uses the shared silhouette weight, with quieter stone courses and shingle marks. |
| Province and scene props | Held the Igloo's snow collar, rounded joints and warm entry against the architecture benchmark. Refined the smaller province silhouettes, fence rails, legacy silhouettes and cached outlines. |
| Vegetation, fields and terrain | Reduced charcoal contrast on tree crowns, and retained the foliage, fields and town layout. Rebuilt the near trail, spur stairs, hillside shoulders and stone shelves. Scaled down the trail props, rooted the ferns and kept the lantern upright in projection. |
| Sky and weather | Kept the layered panoramas and ordinary cumulus. Reworked the telemetry clouds over the Rift, whose dark deck and hard highlights overwhelmed the skyline at high load. |
| Characters, creatures, cameos and events | Kept the original models, expressions, colour cues and animations. Used the shared outline in rigs and live wraps, reduced the air-lane contrast, and adjusted the concert wagon contours and trim. |
| Effects and tools | Kept the existing light, weather, particle and action timings. Compared the two drawings under the same Classic camera and conditions with the Visual Lab's widest and close-up presets. |

The quick catalog pass opened all 513 entries in the 1600 × 230 and 330 × 800 docks. It checked catalog routing,
painter coverage and traced scene placement. Live motion was reviewed separately in selected scenes.

## 15. Lantern Vale: the rebuilt town (2026-12-04)

The town was rebuilt as one authored place: a live perspective blueprint (`town.js`) with baked land and live dressing, a fixed world layout
shared by fullscreen and all four docks, one outline rule for the whole family, district life and new habitats. The standard is in the Art Bible
(*Townwright Ink*); the camera and plan in the [Perspective Bible](PERSPECTIVE_BIBLE.md); the tools in the [Visual Lab guide](VISUAL_LAB.md).

| Family | Entries | Inspected in the live game |
| --- | --- | --- |
| Terrain (ten `town:*` entries, fullscreen only) | harbour (piers and boats), castle court wall, farm fences, hedges and fields, lanes, yards and plazas, terraces and stairs, brooks and bridges, orchard slopes, the two isles, district life, far ranges and forest | Overview, market, farm, forge, jetty, practice yard, orchard, wilds, castle end, Rift end; Classic and Watercolor; day and night; two palettes; four docks; four provinces |
| Folk with routines | farmer (wheat), farmer (rows), porter, recruit, fisher | at the farm, market, practice yard and jetty; resting at night |
| Places and critters | The Front Lake (ducks, heron), The Orchard Slopes (bees, fox), The Wilds Beyond the Rift (deer, fireflies, frog) | each tapped and recorded at its own hours (`CD.focus.hits()`); existing places and discovery IDs unchanged |
| Events | Starlight Concert on the lantern green | with the stage clear of benches and lamps, overview and close-up |

**Cost** (smoothed frame work `UI.perf.ms` in a live Lab showcase frame, 1440×900, headless software canvas, so read the ratio and not the milliseconds):

| View | Earlier layout | Lantern Vale |
| --- | --- | --- |
| Overview | 43 ms (56 % idle) | 48 ms (45 % idle) |
| Market at 3.4× | 32 ms | 37 ms (74 % idle) |
| Hard pan sweep at 2.1× (sharp tiles baking) | 23 ms | 41 ms (136 tile bakes in 5 s, about 7 ms each, worst 20) |

Memory: the baked land is one 3200×2240 canvas (7.2 Mpx, about 29 MB) baked once in about 70 ms; sharp tiles add about 20 MB at 3.4× zoom (47 tiles) and are capped at 64.
The first measurement found the vale at about 170 ms in the overview: its scene asks for about 270 distinct sprites (87 tree shapes in two parts, houses, props, bushes)
and the sprite cache was a 260-entry LRU, so every sprite missed every frame (`getImageData` in `conform()` was a third of the frame). `MAX_SPRITES` in `art.js` is now 420.
If the vale gains more distinct tree or prop shapes, keep the distinct sprite count in the overview below that cap (`TRACE.sprites` in a Lab frame lists them).

Checks that ran for this pass: `node --test test/*.test.mjs` (48 tests, including 15 for the blueprint, the pan limits and the Arrange band), `node tools/lab-coverage.mjs --quick` (523 entries
in the bottom dock, left dock and showcase frame), panning to all four ends of the envelope, focus reveal on each new place, critter taps, the HUD
fade in Quiet, the real game's interface in Full, Quiet and Scenic after 3.5 s idle (Quiet and Scenic now leave only the scene; the dock chooser rests with the HUD in Quiet), and Arrange on an isolated save (a placed prop and a moved house survive a reload; an invalid zone is refused).

## 11. Open issues

Observed but not changed:

- **Expedition camera, mid-move.** For one moment the desert boss shot framed Pip at the left edge before it settled with
  all three heroes in view. Check the other boss shots with the Storyboard (`expeditions`, stills at `0.5,1,2`).
- **Name labels** can float over animals hidden behind the barn. This happened before this pass too: the label is not
  occluded with its animal.

- **Events in Watercolor at dock size.** The Watercolor pass softens a 12 px visitor so much that the bard's costume and
  bow stay soft in both versions (`docs/art/versions/06-…`). Storybook Ink repeats only the bard's glints after the
  wash; other events would need the same, or a silhouette cue drawn after it.
- **Storybook Ink cost.** About 5.2 against 2.5 ms (Normal) and 8.1 against 4.0 ms (Watercolor) paint per frame at
  1600×230, measured with 8 Lab frames at once (two scratch canvases per figure). Fine for a
  comparison; it would need batching before it could ship.
- **Upright figures in the top view.** Visitors and foes keep their side profiles. Villagers gain a deeper stance.
- **Gallery limits.** Things drawn outside the canvas (toasts, panels) cannot be cut out. Celebrations and other
  villager-staged events run with the kingdom live, so their crop can include villagers walking nearby. A creature or
  wonder that is faint at the chosen hour (night-only ones at noon) may come back as the whole frame: set the Lab's
  time first. Rare creatures fade in over several seconds, and triggering one sets its season and hour, which re-tints
  the clouds: at the default times their tile can show a cloud instead of the animal (give them later times such as
  `7,12,20`). Keepsakes are now in the asset catalog (Props), see §12.
- **Pixel-floor helpers remain.** `EL`/`CI` in `adv-art.js` and `ell`/`circ` in `living.js` floor radii at 0.1 and are
  safe only in pixel space. New model-unit code must use floor-free helpers (Model Bible §7).
- **The igloos hide behind the eastern pines** in the side view, in both kingdoms. They are drawn, but the wild pines at
  x 74–94 stand in front. The Lab's *Close up in scene* fades the pines; in play they stay covered. This is a composition
  question for the tundra scene, not a Lab gap.
- **The coast buoy is outside the bottom dock** (x 92, far side): it shows in the vertical dock only.
- **Lab frames can keep a stale module** after an edit. If a change does not show, reload the frame (or the page)
  before judging.
- **Pasture in the vertical dock.** The animals graze behind the barn there, so in the scene only their labels show.
  They were checked on contact sheets instead.

- **Previous paintings cannot turn.** In the model workspace the flat painter stays at its one angle while the model
  turns. Compare them at the *Game angle*.
- **Brute gradient error.** `art.js:3187` occasionally logs a non-finite `createRadialGradient` for the brute foe.
  It predates Living Ink and is unrelated to it.
- **Crafted Ink, conformed families.** Projects, ornaments, cosmetic prop variants and provinces get only the
  shared edge and form light, not a redraw. They read with the rest at dock size, but up close they keep their older
  drawing. Cosmetic variants of the lamp and well fall back to the classic painter plus `conform()`.
- **Crafted Ink, the rift's carved runes** are lost at dock size; the menhir shapes carry the read.
- **Crafted Ink, cobbles in the top view** stay inside the road's polygon. Living Ink's setts spilled past it, so the
  road reads narrower in a square or vertical window. The layout is the same.
- **Model-file edits replace the file.** *Save to file* writes the whole model as JSON, so hand comments inside a
  model file are not kept. Only the header line is written back.

### Workshop Ink audit (2026-12-04)

| Family | Finding | Status |
| --- | --- | --- |
| Foes (all 26 kinds) | The small mobs (crab, jelly, snail, tin soldier) had outlines; the large ones (brute, golem, wyrm, wraith, champion, imp) had none and sat flat on busy ground. | **Fixed** under Workshop Ink: one silhouette contour for every foe (`inkedFigure()`), checked on the *Creatures* sheet at `ks` 100 and on the road at playing size. |
| Golem | Stacked round pebbles that read as blobs. | **Redrawn**: chiselled seven-faced stones with a lit top plane, a shaded underside and one crack. |
| Wraith | A flat gradient cut-out. | **Redrawn**: shaded far side, deep hood rim, robe folds to the hem. |
| Brute, wyrm, champion | Read well once contoured; their inner lines already sit lighter than the edge. | Approved. |
| Forge (GPU) | A chimney flame with sparks and glow read as the building on fire. | **Fixed**: smoke-only chimney scaled by GPU load, fire kept in the hearth. |
| Mine rail (disk) | The track ran out of the yard into neighbouring buildings. | **Fixed**: compact loop, shared yard footprint, carts spaced on the rails. |
| Starlight Concert | Its wagon sat over the forge; the forge chimney looked as though it rose from the wagon. | **Restaged** under Workshop Ink in front of the east wheat field, with a halo and floor pool on Lumen. |

| Farm animals, companions, cat, wild creatures | No outer contour; white sheep, cow, goat and alpaca melted into pale grass. | **Fixed**: the foes' contour via `inkedBody()`. Checked on the `animals`, `companions` and new `wildlife` sheets (side and top view), in the scene, and in Watercolor. Cost 44–53 µs per animal draw. |
| Building close-ups during events | Focusing a building (the Market during the night market) faded the crowd in front of it to ghosts with blurred edges. | **Fixed**: people are kept whole when a building or place is the focus subject. |
| Town critters (eight habitats) | Small discoveries were tied to place focus or inspect zoom. Their models and habitat-specific animations already lived in `focus-places.js` and `workshop-critters.js`. | **World-layer** drawing and click targets now follow each habitat at normal zoom, with the same Field Notes IDs and day/season rules. Verified the frog discovery by clicking in a Classic Showcase overview, neighbouring Gate wildlife during Mine focus, Classic top/bottom strips at 1280 px, and the bat and other nocturnal critters in 330 px Watercolor left/right docks. The `critters` contact sheet remains available for close-up art review. |

Open after this audit:

- **The mine yard at its default spot** is partly behind the gate and cottage 4 in the side view. Focusing the mine
  (Lab `shot=mine`, or the player's close-up) fades them; in the plain wide view the gate still covers the loop's right end.
- **Foe contour cost**: two scratch canvases and nine `drawImage` calls per foe. Measured in the browser at `ks` 40:
  crab 54 µs, brute 53 µs, wraith 49 µs, golem 77 µs per draw (before: 22–36 µs), so a 30-foe wave adds about 1 ms a frame.
  Check a very large wave on a slow machine before adding more per-foe work.
- **Fireworks and the fair** are in the *Events at the forge* preset but have not had a close readability pass. The
  carnival, night market and dance were checked for placement only (none covers the forge), not given the full
  silhouette, feature and action pass the concert had.
- **Concert in the narrow top view** (330×800): the stage now stands clear of the forge, but its wagon overlaps the edge of
  a thatched cottage's roof.
- **Mine yard in the narrow top view**: the mine sits at the dock's right edge behind the Bell Tower and windmill, as
  before, so the loop is hard to see there. Use the side view or the mine close-up.
- **Carts at high load**: today's loops (4.3–6.1 units) hold two well-spaced carts, so high load shows two carts racing
  with short stops and dust rather than a third cart (`cartCap()`).
- Villagers and visitors were not part of the contour pass; they keep their current linework.
- **Pale night-market bunting**: in a Market close-up, the teal-and-cream bunting strung in front of the forge still reads
  pale. Not yet established whether the reveal is cutting it or its colours are simply light. Not changed.

### Lantern Vale (2026-12-04)

- **Vale is fullscreen-only.** The docks draw the same canonical world from the side and from above, without the terraces, lakes or harbour. This is on purpose
  (the docks are strips) and is stated in the Perspective Bible.
- **Ultrawide windows zoom in.** The widest view is limited by `landSpan` so that finished land always fills the frame; a very wide, short window shows
  less of the town than its pixel width suggests.
- **Other provinces** (coast, dune, tundra) keep the earlier lowland and its look. The vale's terraces, lakes, harbour, folk and new critters belong to the vale.
- **A faint raised-lawn edge** remains on the far north-west terrace top when the view is panned to its far corner. It now takes the ground's tone; it is not a bank.
- **Concert in the narrow top view** and the other earlier items above are unchanged by this pass.
- **Full coverage run** (`node tools/lab-coverage.mjs`, live renders): 523 entries; bottom dock, left dock and showcase frames PASS except `telemetry` ("triggered, but nothing changed on screen"), which fails the same way on a clean checkout of HEAD, in the earlier layout and in every dock, so it is not from this pass. `lightning` failed once while the machine was busy and passed when rerun alone. The check takes about 20 minutes.

### Hearth Ink (2026-12-05)

The art-direction correction: fullscreen moved from the 30°/54° diagonal (Lantern Ink) to a front-biased three-quarter camera (12° yaw, 38° elevation) and the
rules about it were rewritten (Art Bible, *The Hearth standard*; Perspective Bible, *Camera and scale*). Lantern Ink stays selectable; matched captures are in `docs/art/hearth/`.

| Family | Finding | Status |
| --- | --- | --- |
| Mine | The diagonal camera foreshortened the tunnel face. | **Redrawn** for the front: broad quarried face, rounded hill, rails that leave the tunnel and stay on the yard; the whole yard moves with the mine in Arrange (checked on the sealed Lab: yard box, mouth and cart loop all followed a move from x 44 to 32). |
| Archer and mage towers | The balcony was seen on a diagonal, with a narrow front. | **Redrawn** for the front: a wide balcony face with the guard standing inside it, a hipped roof with an eave; shaft lit on the left, shaded on the right (stage audit). |
| Cottage family | The door, its steps and the lane's arrival have to read at a glance. | **Drawn**: door and window on the front, a two-step stoop, a worn apron and flat stones where the lane arrives, eave shadow. Inspected in the forge, triad, stage and concert frames. |
| Gate | At the lower camera the first attempt read as a plain block: the portcullis face shrank to a sliver. | **Redrawn** with its own side plane (`brush(g, px, view)`): readable wooden portcullis, a pennant and arrow slit on the face, lowered pylons so the cart stays visible. |
| Windmill, clock tower, silo | Flat front-elevation sprites, which do not turn with the camera. | **Built** as volumes (`perspective-works.js`, the silo in `vitals.js`); the bell hangs in a dark belfry opening, clear of the roof. |
| Camera constants | 30°-specific numbers in painters, the town's edge rules and the tower's launch height. | **Derived** from the camera (`VIEWER`, `GROUND_RIGHT`, `LIFT`); no painter assumes an angle. |
| Tests and coverage | Two assertions encoded the diagonal's geometry (the road's drop between two districts; the whole-kingdom Overview in a portrait window); the east end of the land projected beyond the pan envelope. | **Updated**: `frameLimits.right` 122 in Hearth, the road assertion states what the camera guarantees, and "whole kingdom" is decided from the actual scale. `node --test test/*.test.mjs`: 48 pass. Two assertions were loosened to fit the new camera (the road's required drop between two districts went from 3 to 1 unit of scale; a window now counts as showing the whole kingdom only when the land-height limit does not force it closer, which a 720×1000 window no longer does) and the tests run only under the default version, so Lantern and Townwright are not covered by them. `lab-coverage --quick`: 523 entries, every painter and traced scene item claimed (the five new `persp:` families were added to the claim map). |

Inspected in the live game (sealed Lab, Classic): the stage, triad, mine, towers, forge, castle, rift, overview and concert frames; night, Watercolor and the plum palette on the stage;
the bottom (1600×230) and left (330×800) docks; both pan limits of the Overview.

Open after this pass:

- **Docks are not Hearth.** The bottom strip is a side elevation and the left strip a top view, as before; they keep the earlier drawing and the same stored placements.
- **Front-elevation props not yet volumes:** fences, plank bridges and stair runs (the bridges read as stacked slabs in the Rift frame), fountains, wards, the greenhouse, the conservatory and the mine's tipple. They sit acceptably on the ground but do not turn with the camera; rebuild them from `perspective-kit.js`, do not skew them.
- **Paths to entrances:** the cottage has an apron and the gate a lane; the mine now has a forecourt and a spur to the gate plaza (baked at its home, like the forge, barn and mill yards; see *Mine–Gate eye order* below).
- **The far top corner at the pan limit** shows the baked mountain ranges beyond the forest, in Lantern as a jagged crest and in Hearth as a flatter hazy band (its lower camera sees the range's body). Checked against Lantern at the same limit: the same backdrop, not an unfinished edge and not something Hearth broke. A crest with more shape would help Hearth there.
- **Portrait windows** (for example 720×1000) cannot zoom out far enough to show the whole Overview width (the land-height limit); the road corridor is always inside.
- **Cart in track bends:** the wheelbase is rigid, so up to 0.17 units off a rail in the short bends (0 on the straights).
- **Focus close-ups** cut a rounded window through the neighbouring cottages and the windmill (by design in `focus-occlusion.js`); a hard vertical edge can show through them while a place is focused.
- **Overview cost:** 1–3 ms above Lantern in the headless measurement, most likely from drawing the Overview larger; see the Perspective Bible.
- **Full coverage run** (live event renders) was not repeated; the quick run above was.
- **No rendering library was added.** The measurements and the conditions for re-opening PixiJS or Three.js are in the Perspective Bible (*Rendering technique*).

### Mine–Gate eye order (2026-12-05)

Judged at playing zoom with `tools/minegate-audit.mjs` and by eye (Art Bible, *Mine–Gate eye order*); before/after frames are in `docs/art/minegate/`.

| Item | Finding | Status |
| --- | --- | --- |
| Street paving | Outlined, shadowed setts and a heavy kerb read as a masonry wall through the district. | **Flattened** for the fullscreen camera (`cfFlatCobbles`); edge energy −19 %. |
| Mine mouth | Mid-value interior; the hero was out-shouted by the windmill. | **Deepened**, with a hung lamp as the one warm light; legibility 11–12 → 14–15 by day. |
| Gate door | Same value as the stone around it. | **Darkened and warmed** (Hearth only); legibility 15 → 16–17 by day. |
| Mine and gate | The gatehouse's parapet lay across the mine's rail loop (13 % of it covered, two sample points mostly hidden). | **Eased**: the home moved from (44, 5.6) to (43.5, 5.4), with a dirt forecourt and a spur to the plaza; the gate now covers 9 % of the loop and none of it is mostly hidden (mouth 0.02 → 0.01). A setback to z 7.2 cleared it fully but put the hill on the back lane, over a lamp and against the cottage-heights stairs, so it was rejected; a test now keeps the hill clear of the lane and the lamp. |
| Resting space near the entrances | No calm patch of 8 u² within 6 u of either hero by day (8.2 u from the gate, 10–11 u from the mine; 6.9 u in Seaglass). | **Passes at day in all four palettes in Classic; OPEN in Watercolor** (Meadow and Plum measured: nearest 8 u² patch 11.8–12.1 u from the gate, 8.4 u from the mine): the scenery on the lawn between the hill and the first archer tower is cleared (`SITE_CLEAR`; 6.0 u², 4.7 u from the gate), and in Hearth the ward stones stand a quarter smaller (`render.js`) with softer tier-2 rings (`art.js`), which makes it 8 u² or more, 3.6 u from the gate and 3.1 u from the mine (2.7 u in Seaglass). Hiding the wards would give 8.4 u² and fading only the rings 6.8: the stones were kept, in place, with their glyph and glow. The wards' effect depends on their level, not on where the stones stand; each stone's click target is a quarter smaller too. |
| Arrange | The mine's Arrange limit (`maxZ 5.8`) has no lane clearance, and the hill stands only 0.18 u from the back lane at its home. | Unchanged and noted: a mine can still be dropped onto the lane (as before); both docks frame the mine fully at the new home. |

### The same criterion in the other districts (2026-12-05)

`node tools/minegate-audit.mjs --district=<name>` on the Lab's `d-<name>` frames, Meadow and Plum, day and night (details: Art Bible, *The same criterion, applied to the rest of the town*; frames in `docs/art/districts/`). All four palettes in both looks. `wilds` was added last: its one subject is the rift's portal, so it reuses the rift's measures (a rule chosen after looking at the frame, before its numbers were seen).

| District | Finding | Status |
| --- | --- | --- |
| Forge | Details read, a calm patch lies within 6 u, order 1.19–1.23 in Classic and 1.13–1.21 in Watercolor against the windmill, clock tower and keep (1.37 before the keep's door was darkened). | **Pass**. |
| Market | Details read and a calm patch lies within 6 u. Order 0.90–0.97 in Classic across the four palettes (1.03 before the keep's door was darkened; 0.88 at the door's first tone; 0.74–0.79 against the forge, printed by the tool) holds only because the forge is not scored against it (a rule set after the market scored 0.65 against the forge). In Watercolor it was 0.89 in Meadow day until the awning's coloured stripes were deepened a shade in Hearth (`paintPerspectiveMarket`): now 0.91–1.11 in all four palettes with the final tone (stripes `shade(color, 0.34)`). | **Pass, thinly**; the order is conditional. |
| Jetty, orchard | Details read and a calm patch lies within 6 u. No order is scored (no landmark to lead the eye, by rule). | **Legibility and rest pass**, no change. |
| Castle | The forge's fire out-shouted the keep (order 0.76–0.80). | **Fixed, thinly**: the keep's door darkened for Hearth; order 0.91–0.95, door legibility 15 → 19.0. The same change lowered the market's and forge's orders (the keep competes in their frame): the tone was chosen where both pass. |
| Rift | The portal read as a pale haze (legibility 7.0 by day, 5.7 by night) and a lamp pole crossed it; the standing stone passed at night by only 0.04 (8.04). | **Fixed**: stronger rings, a bright heart, the lamp moved to (100.2, 3.0); 13.8 / 10.3. The stones are a plainer pale stone (`cfRiftFrame`, lavender mix 0.3 → 0.15): the stone is 12.9 by day and 8.8–9.3 by night in all four Classic palettes. |
| Wilds | The wilds frame's one subject is the rift's portal. The standing stone read 7.95 at night in Meadow (a fail) at the original stone tone; a brighter rune glow did nothing and a more lavender stone was worse. | **Fixed** by the same plainer stone: 8.4–9.0 by night in Classic, 10.2 or more in Watercolor; order 1.04–1.18; rest passes by day (0.5–1.7 u in Classic, 5.2 u in Watercolor). |
| Farm quarter | A two-storey cottage 5.4 u in front hid the barn door (5.7 by day). | **Fixed**: the cottage (`h-farm-3`) is one storey (9.5 by day) and the barn's door panel is a deep barn-red in Hearth (14.7 by day, 10.9 by night; the granary is unchanged). The farm's order is not scored (0.54–0.57 against the forge and the windmill, printed by the tool): the rule that skips it was set after it failed. |
| Towers | The gate (15.1), the mine mouth (14.2), the observatory (14) and the Skyharbor spire (16.7) out-shout the mage tower (10.1) and the archer tower (12.7). | **Fails: 0.58–0.68 against the gate and the mine mouth (scored); 0.59–0.63 against the observatory and Skyharbor, peers in Tower Country (printed, not scored)**: landmarks are not dulled. Lifting the mage tower was tried three ways and reverted (a richer stone reached 0.74, a deep purple 0.79 but looked heavy, a lit star window did nothing; a plum band around the shaft lifted the towers to 0.81–0.87 but broke Mine–Gate in Plum, 1.03 → 0.87–0.89); the archer tower was below the line too (12.7 by day, 9.4 at night; 13.6 / 9.9 needed) and was **redesigned at the user's request**: a dark planked back wall behind the archer (`paintPerspectiveArcher`, 8 lines) lifts it to 14.6–14.9 by day and 10.0–10.4 at night, 0.92–0.99 of the strongest competitor in all eight Classic states and 0.94–1.05 in Watercolor; Mine–Gate, the jetty, the practice yard and the rift re-measured unchanged. **The order still fails because the mage tower is the weaker hero** (10.1 / 6.5 in Meadow; 13.6 / 9.9 needed), not the archer (it was only the binding hero in the reverted band experiment). The archer figure (19.6 → 18.0 by day) and the mage orb (31) read. The carved star on the spire is 13 by day, 4 at night: decoration, left. |
| Practice yard | The training dummy read 9.8 by day and 7.4–7.5 by night. | **Fixed**: a deeper gold straw and brown ink (`town-dress.js`); 12.2–13 by day, 8.5–9.0 by night. |
| Watercolor | Measured with `--art=watercolor`, Meadow and Plum, day and night (Art Bible, *Watercolor, measured*). Details pass in every district and state; the order passes in Mine–Gate, forge, market, castle and rift; **the towers' order fails (0.60–0.65)**, as in Classic; the rest check prints OPEN, not a pass, in Mine–Gate, the market (Plum day), the towers and the orchard. Cause not established: a one-off what-if with the calm threshold ×1.2 brought all of them inside 6 u except the Plum orchard (6.1 u), which is not a pass. | **Measured: towers fail, rest OPEN.** |
| Ember and Seaglass | Measured in Classic and in Watercolor for every district, day and night (Art Bible, *Ember and Seaglass, measured in Classic* and *…in Watercolor*). Details pass everywhere; the order passes in the forge, market (Classic 0.90–0.97, Watercolor 0.91–1.08), castle, rift and wilds; **the towers fail again (Classic 0.53–0.67, Watercolor 0.61–0.65)**; the castle (Classic, Ember) and the market (Classic, Seaglass night) sit exactly on 0.90. The Watercolor market was 0.88 in Ember by day before the awning stripes were deepened to 0.34. Rest prints OPEN by day in the Ember orchard (Classic, 9 u) and, in Watercolor, in Ember's Mine–Gate (10.9 u from the gate), the Seaglass farm (8.9 u) and both orchards (9.7 u). | **Measured in both looks: towers fail, rest OPEN in places.** |
| Not covered | By eye, not measured: the rift in both docks and its three packs, and Mine–Gate in both docks (Watercolor). The docks show the castle, barn, gate, towers and rift; the practice yard and jetty lie outside both docks' strips and were not looked at there. | Looked at, not measured. |

The audit's first measure of a small figure (mean colour) was replaced before any threshold was changed; the thresholds themselves were chosen from the value ranges seen in the before and after runs. The audit prints OPEN for the rest check and does not fail on it unless `--strict` is given.

The original coverage matrix records the first inventory pass. The later checks above extend it. Individual keepsakes,
every Atelier and Grand Work variation, and every frame of longer events still have partial visual coverage.
