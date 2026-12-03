# CORE DEFENDER — Asset & Event Inventory

What exists, the standard each family is held to, what has been inspected, and what is still open. The standards
themselves live in [ART_BIBLE.md](ART_BIBLE.md); the tool that shows everything is the [Visual Lab](VISUAL_LAB.md).

The lists below come from the game's registries (`LAB.inventory()` in any Lab frame, or the Lab's *Inventory* tab). The Lab
catalog is built from the same registries, so new entries show up without changing this page. Update the counts and the
coverage matrix when you add a family or inspect something new.

*Last full pass: 2026-12-03.*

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

`LAB.measure(family)` gives the height in V from opaque pixels. These values were measured after this pass's rescale:

| Family | Height (V) |
| --- | --- |
| Villagers | farmer 1.08 · woodcutter 1.02 · miner 0.96 · smith 1.14 · lamplighter 1.04 · townsfolk 1.10–1.25 · guard 1.22 |
| Farm animals | piglet 0.33 · hen 0.35 · sheep 0.51 · goat 0.57 · cow 0.69 · alpaca 0.96 |
| Companions | ducklings 0.25 · paper crane 0.27 · turtle 0.35 · star owl 0.35 · **Biscuit 0.37** · cat 0.39 · raven 0.39 · cloud lamb 0.41 · fox kit 0.43 · lantern sprite 0.49 · mossling 0.51 · parrot (perch) 0.53 |
| Foes | spore/slime 0.45 · frostmoth/locust 0.49–0.51 · crab 0.59 · beetle 0.71 · scorpion 0.75 · mummy 0.88 · tinsoldier 0.92 · raider/yeti 0.94 · imp 1.08 · elites 1.55–2.25 |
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

## 5. Open issues

Observed but not changed:

- **Expedition camera, mid-move.** For one moment the desert boss shot framed Pip at the left edge before it settled with
  all three heroes in view. Check the other boss shots with the Storyboard (`expeditions`, stills at `0.5,1,2`).
- **Sphinx guardian** reads as a brown mound at strip height; its silhouette needs a clearer head and paws.
- **Name labels** can float over animals hidden behind the barn. This happened before this pass too: the label is not
  occluded with its animal.
- **Contact sheet framing.** The serpent's head breaks apart in its sheet cell, and the mecha is cropped there. The cause
  is the sheet's cell size, not the game.

Not yet inspected (see the matrix): Atelier items, grand-work styles, the coast, dune and tundra provinces, Rift packs,
Thai layout, and most event frames one by one.
