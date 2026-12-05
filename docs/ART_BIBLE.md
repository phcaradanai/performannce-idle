# CORE DEFENDER — Master World & Art Bible

A short, living guide to the look of the game. It describes what the strongest existing art already does, so new work
can be different in personality and still be unmistakably CORE DEFENDER. It is guidance, not a rulebook: when a rule
gets in the way of a better picture, make the picture and then update this page.

> **The identity in one line.** A cozy storybook diorama on the edge of your screen: soft, hand-painted toys in warm,
> living light, where even the strangest visitor looks like it was painted with the same brushes.

## Primary visual reference

**Lost and Found Co. by Bit Egg** is the primary external reference for CORE DEFENDER's art direction.
Study how its illustrated places invite a second look through expressive characters, recognizable objects, and small stories
embedded in the environment. The kingdom remains a hand-painted fantasy diorama with its own characters, places,
composition, and artwork. [Official Steam page](https://store.steampowered.com/app/2101390/Lost_and_Found_Co/) ·
[Bit Egg launch trailer](https://www.youtube.com/watch?v=I6fk7ZJqnp4)

- **Read at a glance, reward a closer look.** Establish the scene's focal point, paths, and silhouettes at normal dock size.
  Add a few details that explain an object's function or a resident's personality, such as a miner's lamp and ore sack,
  a merchant's tied bundles, or a patched awning. Save finer drawing for close-ups. Give the subject calm space around it.
- **Make details feel used.** Cluster props around the work or story they belong to. Show sturdy materials, a clear pose,
  and a purposeful action before adding texture. Carry the kingdom's palette, world scale, lighting, and depth through
  scenery, characters, and special events. Use the same world anchors across dock orientations.
- **Stage rare events around the character.** Give each important visitor or event a recognizable silhouette, an expressive
  action, and a moment to read it. A small shimmer can travel along a moving prop or catch on a costume detail.
  Keep the face and gesture clear in daylight and at night. Let ordinary activity settle back into the scenery afterward.
- **Compare before promoting.** Keep the previous art selectable as the baseline and retain experiments as named, selectable
  Visual Lab variants. Compare the same scene and event moment with camera, lighting, and timing held constant.
  Check one ordinary scene and one event at playing size, in horizontal and vertical docks, in Normal and Watercolor.
  Let artists choose their tools and techniques based on what those comparisons show.
- **Let the picture choose the camera.** Use a slightly raised, front-biased three-quarter view and let each place decide how much roof and
  side it shows. A shared projection is a tool for placement, depth and contact, not a rule that every edge must line up. Judge
  the result at ordinary zoom: if the door, balcony, entrance or gate is not recognisable at a glance, change the drawing, not the zoom.

### Art-direction redesigns

**Current** is the working comparison baseline. The five pillars and the shared visual language below describe that
shipped look. For an experimental art direction, choose a new visual language if the scene calls for it. This includes
the drawing itself: silhouettes, proportions, facial expressions, architecture, material marks, color relationships,
and animation. Use Lost and Found Co. as a reference for readability, personality, and stories told through details.
Draw original assets for this kingdom.

Prove a new direction in one complete playable scene and one event before expanding it. Pick an area where the art can
show characters, structures, props, and the landscape working together. Match camera, weather, lighting, and timing
when comparing it with Current and earlier versions. A new direction should be distinguishable in the full scene at
normal zoom. Look for differences in the drawn forms, character expression, and scene composition. A contour or color
pass can support the result. A close-up can help explain the work after the normal-size comparison.

Keep earlier versions selectable. Preserve the shared world anchors, hit targets, and game state. Give each experiment
enough visual freedom to stand on its own in the Lab.

## The five pillars

1. **Painted, not drawn.** Forms are soft gradient volumes with a lit side and a shadow side, not flat fills with hard
   black lines. Texture comes from the Watercolor pass and gentle dabs, never from noise or glare.
2. **One light for everyone.** Warm key light from the upper left, shadows that lean toward the palette's own shadow
   hue (never grey or black), a soft contact shadow under everything that stands on the ground.
3. **Friendly silhouettes.** Round, slightly chunky, readable at 20 px. A distinctive profile, a simple face (dot eyes,
   one small mouth), one memorable prop or detail. Charm beats realism; menace is playful, never gory.
4. **Calm by default, special by staging.** Ambient life is quiet; extraordinary moments get attention from composition,
   motion, sound and a clear silhouette — not from brightness, saturation or harsh outlines.
5. **It belongs to the weather and the hour.** Everything dims at dusk, leans in a gale, gets wet in rain and wears snow
   in winter, in whichever palette and art mode is active.

## One world: what drives what

| Source | Reaches | Rule |
| --- | --- | --- |
| Real clock (`atm`, `atmos.js`) | clouds, smoke, mist, leaves, petals, aurora drift | never speeds up with game speed or frame rate |
| Kingdom day (`S.day`) and season (`season()`) | light grade, palette season tint, snow, shedding, who is out | everything dims at dusk; winter re-tints the palette, not each sprite |
| Weather (`S.weather`) | rain, wind lean (`fx.lean`), puddles, snow banks, storms | consequences live in `weathering.js`; characters react, they do not ignore it |
| Machine readings (`tele`) | the forge, Rift sky, silos, mine carts, doves, chimneys, elites | three clear states per reading; never changes rewards |
| Palette and province (`applyTheme`, `applyLook`) | `PAL`, `theme`, the land, sky tint, trees per province | fixed-hex art goes through `H()` so it still takes the key light and shadow hue |
| Encounters (guests, cameos, eggs, celebrations, spectacles, sightings) | their own lane: glass, sky lane, event road, plaza, horizon | one at a time per lane; calm by default, special by staging |
| Saves | what is built, met, owned, chosen | presentation never writes the kingdom save; new state is derived or saved with a default |

## Shared visual language

**Shapes and proportions.** Ovals, rounded rectangles and soft wedges. Heads are large for the body,
hands and feet small, buildings a little taller than real and leaning, with generous roofs. Vary size and posture
between individuals so a crowd looks like a crowd of people, not a stamp.

**Silhouette.** Test it filled black. Each type should be recognisable by outline alone: villagers by trade (hat, tool,
carried thing), mobs by body plan, guests by vehicle or prop. Extraordinary things are allowed to be larger and have a
bolder silhouette, but they stay inside the same family of curves.

**Colour.** Work from `PAL` (the active palette) and `theme` (`key` light, `shadeCol`, `chroma`) in `util.js`. Eight
palettes — meadow, blossom, lavender, honey, seaglass, plum, moss, ember — plus the biome looks (coast, dune, tundra)
each have their own personality; keep it. Prefer 3–4 hues per object: one dominant, one companion, one small accent.
Accents may be saturated; large areas should not be. Use `shade()` / `tint()` (OKLab, palette-aware) instead of
black/white mixes. If a piece is drawn from fixed hex values (visitors, mobs, companions, eggs, spectacles), wrap each
colour in `H('#rrggbb')` so it picks up the palette's key light and shadow hue while keeping its own values.

**Brushwork and edges.** Overlook Ink uses a slim, near-black charcoal derived from `PAL.ink` and the scene's shade.
Use `contourWidth()` for exterior edges on comparable models so a tree crown, roof or character in the same plane
carries similar weight. At typical Showcase scale the contour is about one screen pixel. It thickens gently up close.
Use about two-thirds of that weight for joints and half for grain, roof marks and other surface details. Tint those
details with the material, and keep the outer line continuous where the silhouette needs it. Soften foliage and far
models toward their local colour. Clouds and haze get painterly falloff and broad shadow shapes.

**Materials.** Cloth is matte with a seam or fold, wood has a grain dab, stone a few block edges, metal one highlight,
glass a pale gradient with one streak, water holds the sky colour. One rendering idea per material, applied lightly.

**Light.** Everything is drawn lit, then the scene is graded once (`gradeColor` in `render.js`) for night, dusk and
cloud; anything drawn after the grade (visitors at the glass) goes through `inLight()` so it is graded too. Decorative
lights use `light()` and respect the Glow Intensity setting; telemetry, combat and event signals use `lightSignal()` and
always stay readable. Lights are gathered into one soft map and never add up to white.

**Shadows.** An ellipse under the feet or wheels (a darker core inside a wider soft one), tinted, never solid.

**Animation.** Slow things stay slow: clouds, smoke, mist and leaves run on the real-time atmosphere clock (`atm` in
`atmos.js`), not on frame rate or game speed. Characters move with weight: ease in and out, anticipate before a strike,
settle after. Reactions should be connected — people lean into wind, leaves pile where trees shed them, puddles ripple
under rain. One idea per second of motion; stillness is part of the rhythm.

**VFX.** Soft puffs, petals, motes and rings; short lifetimes; low alpha; a single flash at most. Sparkle sparingly.
Comic effects (a *POP!* starburst) are hand-lettered and cream-coloured, never neon.

**Environment integration.** Things sit *in* the ground: shadow, a little overlap with grass, a wake or dust where they
move. Weather and season consequences live in `weathering.js`. Biome and palette change the scenery, never the logic of
the characters.

**UI.** Parchment and glass: cream panels, soft rims, serif headings, rounded corners, ink-brown text, one gold accent.
Transitions ease out over about 0.3–0.6 s (`polish.css`); nothing bounces or flashes. Thai and English both fit without
clipping, and text sits on opaque cream for readability over any scene.

## Depth and layers

### The Showcase composition

Fullscreen opens at a high three-quarter angle. The market, forge, farm and back lanes share a diagonal street and
their own courtyards. The roofs, ground contacts, roads and click targets project from one world. Follow the
[Perspective Bible](PERSPECTIVE_BIBLE.md) for the camera, scale, framing and placement rules.

Judge the scene in Classic. Read the silhouette first, the roof and front wall next, and the texture after that.
The west approach frames the castle with its duck pond. The lower court leaves room to watch the Starlight Concert.
The [market comparison](http://localhost:7788/lab.html#preset=perspectiveMarket) pairs the playable camera with the
earlier Showcase under matching light and activity. Earlier studies remain available. [Valley Showcase](art/valley/vale-day.jpg) ·
[Barn](art/valley/barn-matched.jpg) · [Igloo](art/valley/igloo-matched.jpg) · [Concert](art/valley/concert-matched.jpg)

Read the world as five zones, far to near, and keep each in its place:

| Zone | What lives there | Rules |
| --- | --- | --- |
| Sky art | night stars, moon, aurora, the painterly *Starry Night* | the farthest layer: drawn first (`drawFarSky` in `render.js`), behind clouds, isles, hills and every building. It is never a full-screen overlay; it is lifted to survive the scene grade, then occluded like real sky. |
| Sky scenery | clouds, the two sky isles, flying visitors | softer and hazier than the town, kept to the upper sky so the kingdom and the sky lane stay clear (`drawSkyIsles` in `moments.js`). |
| Horizon | hill ridges, distant buildings, haze | low contrast, tinted toward the horizon colour; nearer ridges carry more value contrast. |
| City | towers, houses, villagers, fields | the focus: full contrast, readable silhouettes, graded together. |
| Near | foreground trees, flowers, the event road and cameos | clearest and most saturated, large scale; special effects here may be bigger but never brighter than the scene. |

Anything painted after the scene grade must pass through `inLight()` or be pre-compensated, so it cannot sit in front of
the world it belongs behind. In the expedition pane, every shot declares what it must keep in frame (party, prop, speaker)
and the camera (`adv-cine.js`) never crops it, even mid-move.

### Aurora in the far sky

Frostmere's ambient veil and Northern Aurora event, the Atelier veil, and the GPU shimmer use the same painter in
`aurora.js`. The strongest active source sets the opacity. Separate layers carry a low luminous fold and
cooler rays that dissolve upward. The atmosphere clock drives their slow drift, and cloud cover and Glow Intensity
soften the display. The aurora takes the scene grade behind clouds, islands, ridges, and flying visitors.
Vertical docks look down on the landscape, so the curtains only appear in the side view.

### The mountainside overlook

The camera looks downhill from a grassy shoulder. The pond and fields open out below the town road, backed by
paler ridges. The vertical docks turn to look along the valley, with the castle nearest the viewer. The showcase
frames the whole kingdom, and point focus still gives close views of individual places.

Critters live in their town habitats at every zoom. Their world size starts at about 1.7 × the local `ks` and their
colors come from `PAL`. Use posing, motion and the pointer cue to invite discovery. Keep lights and glints native
to the creature. Frame a place by giving it `half` (world half-extent) and `rise` (height) so the zoom fits the free part of the pane; check it at
800×260, 360×800 and about 285 px wide.
In a close-up, anything that belongs to the air in front of the lens (rain, snow, drifting petals, wind streaks) is drawn
through `screenSpace()` so it keeps its normal size; small fixed-pixel dots in the scene divide by `zoomK()`. A flake must
never become a white blob at 3× zoom. A followed resident is framed by `subject` (their height in world units), and wears a
thin cream ring on the ground, nothing more.

Cameos, visitors, wonders and Easter eggs use the same projected trail through the nearby turf. Place travelers
on `foregroundY()`, including beyond the screen edges. The crest in `event-land.js` hides the foot of the slope and
occludes valley glow. The trail cuts into the rounded crest. Paving and steps connect it to the valley spurs.
Shape irregular faces below it with exposed shelves and grass at their feet. Keep the props at footpath scale
and pin their feet to the same crest and trail coordinates as the terrain.

### Focus occlusion

The focus view checks the painted subject against scenery that draws in front of it. Large trees, roofs and walls
fade locally, while small props can fade as a whole. Layers stay in the scene grade and regain opacity after the
subject is clear. Sampling uses bounded alpha patches, and clicks reach the interactive subject at points where
those silhouettes intersect. A celebration can reveal its performers for up to six seconds after the first overlap.
A selected focus takes priority. Quiet and Scenic close-ups use the full pane.
A subject can own ground painted in the ground pass: under Workshop Ink the mine's occlusion box covers its whole
yard, and its `mask` adds the loop and stockpile to the sampled silhouette (never to the picture), so focusing the
mine fades the gate and cottages standing in front of the track.

## World scale

One world unit is `cam.ks` pixels. A grown villager is the yardstick: **1 V** ≈ 1.25 world units tall, head included.
Sizes below are measured from the real painters with `LAB.measure()` (opaque pixels, so shadows and glows do not count).
Storybook proportions are allowed (big heads, chunky animals), but **the order of sizes must match the real world**: a cat
is smaller than a sheep, a sheep smaller than a cow, a cow smaller than a person on foot.

| Family | Measured height (V) | Rule of thumb |
| --- | --- | --- |
| Villagers, guards, heroes, human guests | 0.7 (child) – 1.27 (hats, spears, plumes) | the yardstick; props may rise above the head |
| Farm animals (`ANIMAL_U` in `pasture.js`) | piglet 0.31 · hen 0.39 · sheep 0.53 · goat 0.61 · cow 0.69 · alpaca 0.98 (neck) | real order, a little chunkier than life; built per the [Model Bible](MODEL_BIBLE.md) |
| Companions and Biscuit (`COMPANION_U`, `BISCUIT_S`) | 0.24 – 0.51 (cat 0.39, fox kit 0.45, parrot 0.49) | pets never outgrow the sheep; fliers ride 2–3 units up |
| Rift foes | small 0.45 – 0.75 · humanoid 0.9 – 1.1 | a foe is a pest, smaller than the people it bothers |
| Elites (brute, golem, wraith, wyrm, champion) | 1.55 – 2.25 | bigger by staging, same family of curves |
| Vehicles and big visitors | 1.2 (scooter) – 2.5 (ice-cream van) | a van is about two people tall; the mecha giant is far away (`fit`), never life-size in the town |
| Trees | 2.3 – 3.5 | three people tall; the Elder Oak (6.6) is the one exception |
| Houses and works | 1.8 – 4.5 | doors are one villager tall |
| Towers, castle, bell tower, spire | 7.5 – 9.5 | the skyline; never taller than the strip allows |
| Expedition guardians | 2.4 – 3.5 (drawn at `ks × 2.2`) | they fill the pane, not the kingdom |

When a new figure is added, add it to a Lab contact sheet and check it against its neighbours in this table.

## Placement and contact

- **Each thing has a home layer** (zones above): sky lane, horizon, town, near turf, event road. Do not move a family
  between layers to make it more visible; give it staging instead.
- **Footprints do not overlap.** Fixed homes (`SITE_CLEAR` in `world.js`, keepsake `SPOT`s and `STATUE_SPOTS` in
  `guests.js`, snowman `SPOTS` in `weathering.js`) clear random scenery at start-up. A new fixed object needs a footprint
  that is clear of the defaults *and* of the movable sites in their default places, in both the side and the top view
  (top view only shows `z` between `TOP_Z_MIN` and `TOP_Z_MAX`).
- **Everything that stands touches the ground**: a soft tinted contact shadow, and nothing hovers unless it flies. Fliers
  cast a fainter, smaller shadow the higher they are.
- **Marks on the ground are made of the ground.** A crop circle is trodden wheat, a path is worn grass, a puddle holds the
  sky: tint and shade of the surface they are on, never a bright stroke laid over it.
- **Docks change the camera, not the world.** Check a new placement at 1600×230, 1200×140, 330×800 and 285×800 in the
  Lab's *Dock sizes* view.

## Room to be different

Personality lives in *what* a thing is, not in *how it is painted*. A pixel knight from an eight-colour world, a robot
astronaut, a zombie constable with a radio, a floating teapot: all welcome, because each is built from the shared curves,
palette pull and shadow. Break a rule on purpose when the idea needs it (a chunky-pixel visitor, an unusually bold
silhouette for a guardian) — but keep the light, the shadow and the palette pull, and the piece will still belong.

## Visual hierarchy

| Tier | Examples | How it reads |
| --- | --- | --- |
| Ambient | clouds, smoke, leaves, petals, birds | low contrast, slow, never the focal point |
| Everyday | villagers at work, animals, weather | clear silhouettes, small readable acts |
| Encounter | guests, cameos, companions | a distinctive shape and a gentle entrance |
| Extraordinary | rare eggs, celebrations, boss reveals, storms | staging: framing, timing, a single accent |

An extraordinary moment may be bigger, better lit by the scene's own light, and given a letterbox or a pause — it should
not be louder than the scene it appears in.

## The game as the reference

All images are real screenshots from the running game (`docs/art/`).

| Image | What to look at |
| --- | --- |
| `kingdom-day-watercolor.jpg` | The baseline: soft volumes, warm key light, restrained greens with small accents, paper grain, no black lines. |
| `kingdom-overlook.jpg` | The hillside trail, open pond and fields, and lower-contrast ridges behind the kingdom. |
| `guests.jpg` | Visitors from other worlds sharing one grammar: flat-gradient bodies, dot eyes, a prop each, a ground shadow. The pixel knight is the one intentional departure and still wears the shadow. |
| `mobs.png` | Mobs as a family: round volumes, big friendly eyes, one trait each (claws, shell, hat). Colours pass through `H()`. |
| `cameo-dusk.jpg` | A visitor at dusk: it dims with the scene and its windows glow, outline softened and tinted. |
| `egg-juniper.jpg` | A rare Easter egg staged on the event road: small readable figures, comic *POOF!*, no glare. |
| `glass-moth-night.jpg` | Something drawn over the final image still wears the night grade. |
| `frostmere-aurora.png` | A winter sky in Seaglass Watercolor. The curtains fade into the sky behind the islands, pines and towers. |
| `storm-sakura.jpg` | Weather as mood: rain, wind-carried petals and a dimmed sky, all in the palette. |
| `wisteria-spring.jpg` | A cosmetic that belongs: draped lilac canopies share the foliage language of the oaks. |
| `palette-ember.jpg` | The same kingdom in the Ember palette: a visitor, a fox companion and the villagers all pick up its warm key light and plum shadows. |
| `expedition-boss.jpg` | The expedition pane, directed like a film, in the same pigments and soft edges as the kingdom. |
| `night-market.jpg` | Celebration light: warm pools, never white-out; the pane keeps its own sky. |

## Evaluating a new asset (in context, not in isolation)

Put it in the real scene before judging it. A piece that looks fine on a blank canvas often fails in the village.

1. **Run it in the Lab.** `http://localhost:7788/lab.html` ([docs/VISUAL_LAB.md](VISUAL_LAB.md)) triggers any asset or
   event in a sealed sandbox, side by side across modes, palettes, hours, seasons, provinces and dock sizes, with
   contact sheets at true relative size. The older handles still work on the dev page:
   - `?edge=showcase&embed=1&day=0.45&art=watercolor` — the showcase view; change `day` (0–1: night ≈ 0.95, dusk ≈ 0.8)
     and `art=classic|watercolor`; `?qa=exp:ocean,stage:boss` opens an expedition, `qa=loc:coast` a biome.
   - `CD.wonders.start('catBus')`, `CD.guests.start('mecha')`, `CD.celeb.start('carnival')`, `CD.pin(x)` to park the
     camera, `CD.W.S.t` (seasons: `dayLen * 6` per season) and `CD.W.S.weather.kind` (`rain`, `gale`, `storm`).
   - A contact sheet is the fastest way to compare a whole family: draw `portrait(k)` for every guest, or call each
     `MOBS[k]` into one canvas.
2. **Squint test.** Blur or shrink the screenshot. Is the silhouette still readable? Does it pull focus more than its tier
   deserves?
3. **Both modes.** Check Normal and Watercolor. Fine detail should survive the paint pass; colour should not go muddy.
4. **Two palettes, two hours.** Try meadow and a strongly different one (ember or seaglass), at noon and at night. Does
   it adopt the light, or does it glow like a sticker?
5. **Weather.** Rain, snow season and a gale: does it get wet, wear snow or lean where it should, or at least not look
   dry and static next to everything else?
6. **Sizes.** Docks from 330 px to full width; the pane, Thai text and long strings.
7. **Cost.** No per-frame allocation of canvases or gradients you could cache (`sprite()` in `art.js`), no work when the
   thing is off-screen.

If the answer to "does it look like the same game?" is yes even though it is surprising, ship it. If it is no, adjust
the light, shadow and palette pull before touching the design.

## Art-direction versions

A new direction is tried as a **named version** beside the earlier art, never in place of it. Versions live in
`public/js/artdir.js`. **Hearth Ink** is the default (`DEFAULT_DIR`) and the only drawing players see (`PLAYER_DIRS`); the Lab can paint
any earlier version per frame (*Version* select, or
`dir=` on a Lab frame). A version changes how things are painted, never where they
are, what they do or how long they last, so the same scene and the same event can be compared frame for frame (the
Lab's *Versions · docks · modes* preset, held and stepped together). Keep every version in the list once added.

| Version | What distinguishes it |
| --- | --- |
| **Hearth Ink** (default) | Lantern Ink's volumes in a front-biased, slightly elevated three-quarter view (12° yaw, 38° elevation): façades, doors, windows and characters have room to read, each silhouette takes the roof and side it needs, and depth comes from overlap, contact shadows, terrain layers and a quieter distance. See *Hearth Ink* below. |
| **Lantern Ink** | The 30°/54° pass, kept for comparison: every building as one volume in a shared diagonal view, doors meeting the lane, a rail out of the mine's tunnel. See *Lantern Ink* below. |
| **Townwright Ink** | Workshop Ink in a rebuilt town: Lantern Vale, one authored valley whose lanes, yards, terraces, fields, water and hedges connect (see the [Perspective Bible](PERSPECTIVE_BIBLE.md)), and one outline rule for everything that stands in it. See *Townwright Ink* below. |
| **Workshop Ink** | Overlook Ink with the five workshop fixes (see *Workshop Ink* below): a forge whose only flame is in the hearth and whose chimney smokes with GPU load, a compact mine yard with a loop of track, the castle end reachable in Showcase, events staged where their subject reads, and one ink contour on every foe. |
| **Overlook Ink** | Slim charcoal silhouettes shared across asset painters, soft distant edges and a narrow trail cut into a planted hillside. |
| **Valley Ink** | Lighter structure lines, material-led architecture, village courts and paths that meet the overlook. The Barn, Igloo and small province props are redrawn to share the surrounding buildings' line and volume. |
| **Crafted Ink** | Living Ink with a shared standard for light, faces, edges and contact. Props, clouds, ridges and landmarks rebuilt on a shared kit. |
| **Living Ink** | Inkwell plus the model rebuild: a living forge fire, and every cameo and event character as a jointed 2.5D model that turns, bends and acts. See *Living Ink* at the end of this page. |
| **Inkwell** | The first redesign: hand-inked contours, cel shadows, picture-book folk, a staged concert. See *Inkwell* below. |
| **Current** (shown to players as *Original*) | The first shipped look described in the pillars above: soft painted volumes, one warm light, no contour lines. |
| **Storybook Ink** | An illustrated-scene read, taking *principles* (not designs) from hand-drawn hidden-object picture books such as Bit Egg's *Lost and Found Co.*: every figure carries a thin contour in the palette's ink (a tint, partly transparent, wider up close, none below 5 px) and a slight value lift inside it, so people separate from busy ground at dock size; trade tools and heads are a little larger and eyes appear sooner; the far landscape is quietened with a cream wash so the town leads the eye; each home tells a small story from its own seed (washing on a line, split firewood with the axe left in, a letter in the post box with the flag up, a bee skep; a cat, potted herbs, a broom and swept pile, a watering can at the door); and visitors get a staged moment (the bard: a golden plume and a pennant-hemmed motley half-cape, a deep bow with a pop of paper confetti on arrival, then a glint running up the lute's neck while playing). |

Storybook Ink departs on purpose from the outline rule under *Shared visual language* (figures there need no outline):
judge it in the Lab against Current before adopting any part of it. Findings from the first comparison
(`docs/art/versions/`): the contour is the main readability gain in **Normal**. The **Watercolor** pass softens a
12 px figure so much that the bard's costume and bow stay soft in both versions; Storybook Ink therefore repeats only
the bard's localized shimmer (the star at the cap through the bow, a few confetti flecks, the glint on the lute neck)
crisp after the wash, each with a faint ink halo because gold alone vanishes on pale ground (`drawStoryAccents()`,
called beside the keepsake beacons). The moment registers; the costume itself does not, in either version.
Cost, measured with 8 Lab frames running at once (read as relative): about 5.2 ms paint per frame against 2.5 ms in
Normal at 1600×230, and 8.1 ms against 4.0 ms in Watercolor. A canvas `filter` per figure had tripled it and was removed.

The captures are crops of the real canvases at native pixels (event crops enlarged ×5 with no smoothing), saved from
the browser at about 85 % and as JPEG.

| Capture | Shows |
| --- | --- |
| `versions/01-ordinary-bottom-dock-overview.jpg` | Same ordinary moment, 1600×230 bottom dock, both versions in Normal and Watercolor (whole dock at half size). |
| `versions/02-ordinary-bottom-dock-town.jpg` | The town at native pixels: contoured villagers, quieter far hills. |
| `versions/03-ordinary-vertical-dock-overview.jpg`, `04-…-town.jpg` | The 330×800 vertical dock (top view): whole at 70 %, and the town at native pixels. |
| `versions/05-event-bard-bow-normal.jpg`, `06-…-watercolor.jpg` | The bard 1.3 s after stopping, both docks, native pixels ×5. |
| `versions/07-event-bard-playing-normal.jpg` | The bard playing, 5.7 s after stopping. |
| `versions/08-event-bard-closeup-phases.jpg` | The bard close up through walk, stop, bow, rise and play, on the same visit clock. |

## Where the tools live

| Need | Use |
| --- | --- |
| Palette, light and shadow hue | `PAL`, `theme`, `shade()`, `tint()`, `H()`, `mixHex()`, `alpha()` — `util.js` |
| Cached sprites, outlines, people, enemies | `sprite()`, `outline()`, `drawPerson()`, `drawEnemy()` — `art.js` |
| Mobs | `MOBS` — `mobs.js` (draw at the feet, `C()` is the hit flash) |
| Visitors, cameos, eggs | `guests.js`, `wonders.js`, `easter-eggs.js`, `egg-patrol.js` |
| Weather, seasons, snow, puddles, storms | `weathering.js`, `atmos.js`, `sky.js`, `moments.js` |
| Lights and glow | `light()`, `lightSignal()`, `lightpass.js`, `fx.glow` |
| Watercolor pass | `watercolor.js` (`isWatercolor()`, `setArtMode`) |
| Expedition look and camera | `adventure.js`, `adv-art.js`, `adv-cine.js` |
| Text (English and Thai together) | `addText(en, th, lines)` in a `*-text.js` file |
| How a single model is built (anatomy, volume, materials, views) | [MODEL_BIBLE.md](MODEL_BIBLE.md) |
| Art-direction versions, Storybook contour | `VERSIONS`, `SB`, `TOWN` — `artdir.js`; `inked()`, `inkWidth()` — `ink.js` |
| The camera, the kit and the projected buildings | `VIEW_DEG`, `VIEWER`, `GROUND_RIGHT` — `perspective.js`; `kit()` — `perspective-kit.js`; houses, gate — `perspective-buildings.js`; mine — `perspective-mine.js`; towers — `perspective-landmarks.js`; mill and clock tower — `perspective-works.js` |
| The town (blueprint, baked land, live dressing, district life, places) | `town.js`, `town-land.js`, `town-dress.js`, `town-life.js`, `town-places.js`, `town-text.js`; `town-mode.js` for `town=legacy` and `bp=1` |
| Living fire (forge, chimney, braziers) | `drawFire()`, `drawCoals()`, `fireCols()` — `fire.js`; the forge hearth is `forgeHearth()` in `render.js` |
| Rigged 2.5D models (cameos, event characters) | `drawRig()`, `pose()` — `rig.js`; model data in `js/models/*.js`, shared assemblies in `js/models/kit.js` ([MODEL_BIBLE.md](MODEL_BIBLE.md), *Rigged models*) |
| Seeing any asset or event on demand | the Visual Lab — `public/lab.html`, `js/lab.js`, `js/lab-guard.js` ([VISUAL_LAB.md](VISUAL_LAB.md)) |
| What exists, what was inspected, what is still open | [INVENTORY.md](INVENTORY.md) |

## Keeping this page alive

When you add something distinctive that works, add its screenshot to `docs/art/` and one line to the table above. When a
rule here is outgrown, change the rule and say why in the commit. Prefer examples from the game to more words.

## Hearth Ink (the front-biased town)

Hearth Ink answers one correction: the earlier pass pushed every building into one diagonal three-quarter view (30° yaw, 54°
elevation), and the town began to read as a grid of tilted boxes instead of an illustration. Hearth keeps that pass's
volumes, contact and lighting and changes the camera and the rules about it. It is the default (`DEFAULT_DIR`, `dir=hearth`).
The 30° pass stays selectable as **Lantern Ink** (`dir=lantern`) so the two can be compared frame for frame.

*Lost and Found Co.* is the reference for the read, not the geometry: a slightly raised, front-biased view where façades,
doors, windows and characters get room to read, roofs and one narrow side plane say what the building is, and every
silhouette decides for itself how much of each plane it shows. Every drawing here is the kingdom's own.

### The Hearth standard

- **The camera serves the picture.** Fullscreen looks from a low yaw and a gentle elevation: `VIEW_DEG = [12, 38]` in
  `perspective.js` (the Lab can try others with `?angle=yaw,elevation`). A building's **front** faces the viewer; its roof and
  one narrow side show. Nothing requires 30° axes, equal-width faces, a diamond ground grid or edges that line up across buildings.
  If a thing reads better with a wider side or a taller front, draw it that way. The gate does: it takes its own side plane
  through `brush(g, px, view)` while the town's ground stays put.
- **What is shared is the ground, not the angle.** Every sprite stands on one world coordinate (`pt(x, z, y)`, the same
  `Pc()` the renderer sorts and hit-tests with), so bases share a believable ground line, scale (a villager is 1.25 units) and
  depth order. Paths, rails, steps and attachments are laid in those coordinates, so a mine that moves in Arrange takes its yard,
  rails and cart with it. Only painters that need a direction ask for it: `VIEWER` (toward the viewer) and `GROUND_RIGHT`
  (pure screen-right) are derived from the camera, so no painter hard-codes an angle.
- **Depth is made, not assumed.** Overlap and draw order, a cast shadow plus a soft contact shadow under every base,
  terrain layers (terraces, banks, hedges) and a quieter, cooler distance. No fog wash across the foreground and no shading to fake height.
- **One light.** Warm key from the upper left. The left face and left half of a volume is lighter, the right shaded
  toward the palette's shadow hue; `tools/stage-audit.mjs` checks this on the tower and the hill.
- **Each silhouette is judged on its own read.** The four that anchor the town:

| Place | What must read at ordinary zoom | How Hearth draws it |
| --- | --- | --- |
| **Mine** | A broad tunnel face in a rounded hill, a rail that visibly leaves the tunnel and stays on its yard, a cart on that rail | Quarried face and timber portal toward the viewer, rounded hill volume behind, rails in the yard's own coordinates (`drawYardRails`), carts turn with the track and sit with all four wheels on it |
| **Tower** | The balcony, with the guard standing on its floor; a side plane and roof thickness | Square shaft with a lit front and shaded side, a wide timber balcony floor the guard stands on, a hipped roof with an eave |
| **Cottage** | A door that meets the lane: steps, an apron, a path to it | Door and window on the front, a stoop of two steps, a worn apron ellipse and flat stones where the lane arrives, eave shadow under a roof with real thickness |
| **Gate** | An entrance: a portcullis you can see through, walls with thickness, a path to it | Two pylons and a wooden portcullis on a wider side plane, a pennant and an arrow slit on the face, the lane running to the arch |

The same standard carries across the rest of the town: the windmill and the clock tower (`perspective-works.js`: a tapering
shaft with a front door and window, a belfry whose bell hangs in a dark opening), the silo, the castle, the barn, the forge and the
cottage family are built from the one kit (`perspective-kit.js`), so they follow the camera without per-painter angles.

### What is not rebuilt (and why)

Honest scope. These still use their earlier drawings and are listed in [INVENTORY.md](INVENTORY.md): the **docks** (the 1600×230
bottom strip is a side elevation and the 330×800 strip a top view; they do not use the fullscreen camera), and the front-elevation
props that read acceptably but are not volumes yet: fences, plank bridges and stair runs, fountains, wards, greenhouse, conservatory
and the mine's tipple. Do not "fix" them by skewing a flat sprite; rebuild them from the kit.

### Judging Hearth

1. Open the Lab's **Stage** preset (`lab.html#preset=stage`): Cottage, Mine, Tower and Gate with a moving cart, in one live
   Classic frame, Townwright / Lantern / Hearth side by side.
2. Run `node tools/stage-audit.mjs --dirs=town,lantern,hearth`: it measures ground anchors, contact shadows, light polarity, the cart's pivots
   on its rails, focus occlusion and frame cost on that same scene (see [VISUAL_LAB.md](VISUAL_LAB.md)).
3. Look at the frame, not the numbers: **are the mine entrance, the tower balcony, the cottage door and the gate recognisable at a glance?** Do the four
   bases sit on one ground? Does it read as an illustration with places to explore, or as a grid of boxes?
4. Then Normal and Watercolor, day and night, a second palette, and a narrow dock.

Captures are in `docs/art/hearth/`: `lantern-*.jpg` is the earlier 30° pass, `hearth-*.jpg` the revision, same viewport, hour, seed and held state
(`stage`, `triad`, `mine`, `towers`, `forge`, `castle`, `overview`, `stage-night`, `stage-water`, `stage-plum`, `dock-left`, `dock-bottom`,
`event-concert`). `docs/art/lantern/` holds the Townwright → Lantern captures.

## Lantern Ink (the 30°/54° pass, kept)

Lantern Ink rebuilt the town's buildings as projected volumes in one diagonal view and is kept as a comparison baseline
(`dir=lantern`).

### The Lantern standard

- Every building is one volume: a front, a shaded side and a roof that agree with the ground, drawn through the shared kit.
- Doors meet the lane through steps; the mine's rail runs out of its tunnel and carts sit on it; towers are one shaft with a balcony and a guard.
- One warm upper-left light, cool palette-tinted shade faces, contact shadows and softer colour in the distance.
- It assumed a 30° yaw and 54° elevation; that assumption is what Hearth replaced. Its code paths remain behind `LANTERN`
  (every Hearth path is a refinement of them, gated by `HEARTH`).

## Townwright Ink (the rebuilt town)

Townwright Ink is Workshop Ink with the town rebuilt as one place. The brief it answers: the castle-to-Rift road dominated, paving and
building pads sat apart from each other, large lawns did little, and buildings, trees and props used different outline weights,
materials and detail. *Lost and Found Co.* is a reference for elevated framing, layered composition, neighborhood density, readable
silhouettes and small discoveries; every drawing, character and layout here is the kingdom's own. It is judged in **Classic** against
the earlier layout (`town=legacy`), then checked in Watercolor, at night, in a second palette and in the docks.

### The standard (one rule for everything that stands in the vale)

- **Outline.** One soft **palette-tinted charcoal contour**, `contourWidth()` in `contours.js`, so it follows the zoom: thin at the
  overview, a little wider up close, never a hard black line. Houses (`perspective-buildings.js`), trees, hedges, fences, walls,
  boats, piers and props all use it (`ink()` and `edge()` in `town-dress.js`). A fence post and a keep read as drawn by one hand.
- **Seams are lighter than outlines.** Joints inside a form (planks, stone courses, tile edges, bank strata) are a quiet tint of the
  material, not the contour. Outline the silhouette; hint the seams.
- **Light and contact.** One warm upper-left key light. Every object stands on a palette-tinted contact shadow; cast shadows fall down and
  right. Terrace tops take the surrounding ground's tone, with a lit turf lip on the bank and a contact shadow where the bank meets the lane.
- **Scale.** A villager is the yardstick (1.25 units). Doors, benches, fences and hedges are sized against that figure, and the same prop is
  the same size everywhere.
- **Land is baked, crisp.** Paving, fields, water and banks are drawn once to a cached canvas and re-baked in sharp tiles as the camera comes
  closer, so they carry the same finish as roofs. Colours come from `PAL`/`theme`; anything fixed goes through `H()`.

### Districts read without labels

| District | What tells you where you are |
| --- | --- |
| Castle court and pond | the keep, a cobbled court, the duck pond and a flower arch |
| Market and forge (High Street) | striped awnings and stalls, a stopped caravan, the forge's lit hearth and its yard, a well square |
| Farm yards | wheat rows, vegetable beds, paddocks with fences and haystacks, a farmer hoeing and walking on |
| Cottage Row and the terraces | cottages with their doors on lanes, stone banks and stairs, kitchen gardens |
| Orchard slopes | blossom rows on an earth-banked terrace, a lane to the cider press, bees and a fox at the edges of the day |
| Gate, mine and towers | the gate plaza and its guards, the mine mouth and its yard, the tower country in a row |
| Rift and the wilds | the Rift plaza, a ring of standing stones with a rune ring, a wild pond, deer by day and fireflies by night |
| Lakes, jetty and shore | the front lake with a fisher on a jetty, a harbour with piers and boats, an isle with pines |

### Small things happen (district life and discoveries)

- **Folk with routines** (`town-life.js`): a farmer hoes a row and walks to the next, a porter carries sacks from the mill yard to the market
  stalls, a recruit drills at the practice dummy, a fisher dangles a line from the jetty (a float that bobs, a ripple when something bites).
  They run on the real-time clock, rest at night and never touch the roster, the economy or a save.
- **Critters in their habitats** (`town-places.js`): ducks and a heron at the front lake, bees and a fox in the orchard, a deer, fireflies
  and a frog in the wilds, each found only at its own time and season and tapped like any other critter. Existing places keep theirs.
- **Building Focus stays a camera action.** It eases to the place and hands the view back; it does not hide the scene around it.

### Judging the town

1. Open the Lab's **Rebuilt town · before and after** (`#preset=townBefore`) and the *blueprint* (`#preset=townBlueprint`, `bp=1`).
2. Check **every district** (`#preset=townViews`), then **Classic, Watercolor, night and a second palette** (`#preset=townModes`).
3. Check the **docks** (`#preset=townDocks`) and the **four provinces** (`#preset=townProvinces`): the vale is fullscreen-only scenery; the
   other provinces keep the earlier lowland.
4. Ask: does the eye travel along a lane to a door? Does any patch of grass do nothing? Does any object look drawn by someone else (line,
   material, scale, light)? Fix the thing, then add what works to this page.

Captures are in `docs/art/town/` (`before-*.png` is the earlier layout, `after-*.png` the vale, same save state, hour and viewport).

## Workshop Ink (the five fixes)

Workshop Ink keeps everything in Overlook Ink and fixes five things that read wrongly in the scene. Every fix is gated by
`WORKSHOP` in `artdir.js`, so Overlook Ink and the older versions still draw as before (Lab: *Forge at full GPU ·
Workshop vs Overlook*, *Starlight Concert · Workshop vs Overlook*).

- **Forge and GPU.** Flames stay inside the hearth. The opening keeps its warm glow, coal bed and a warm pool on the
  ground, and nothing burns over the lintel. The chimney gives **soft smoke only**. Each puff rises, spreads and fades,
  a lobed billow with a shaded underside, a lit body and a faint lavender-charcoal rim (`forgeSmoke()` in `vitals.js`,
  at most 16 puffs). GPU load sets how much there is: low gives an occasional thin wisp, medium a steady trail of
  billows, high a full, frequent column. The forge's sparks, chimney flame and glow are gone. Lab: *Forge · GPU low,
  medium, high*.
- **Mine yard and storage.** The rail is a compact loop around the mine instead of a line running into its
  neighbours. It is an ellipse from the mine mouth (loading) to a tipple over the stockpile (unloading), measured by arc
  length. `mineYard()` in `world.js` is the one footprint shared by rendering, the stockpile site, Arrange mode
  (`evaluatePlacement` refuses a drop whose yard would touch the road, gate, Bell Tower, fields, shore or pond:
  *mine_rail*), the dashed loop drawn while dragging, and focus occlusion. Rails, sleepers, ballast and the tipple
  are ground (`drawMineYard()`). An older save whose mine sits where no yard fits is drawn at the nearest spot that
  does; the save itself is never rewritten. Disk activity sets the traffic: one slow cart; two carts; then two carts
  racing with short stops and a plume of dust. A third cart joins only on a loop long enough to space it (`cartCap()`),
  and today's compact loops (4.3–6.1 units) all hold two.
  Each cart stops to load at the mouth and to unload (with dust) at the tipple, and keeps at least `CART_GAP` of track
  from the cart ahead (`updateCarts()`). Lab: *Mine yard · storage low, medium, high*.
- **Castle and pond.** In the Showcase side view the left pan limit is derived from the visible viewport and the
  castle's and pond's real extents (`LANDMARKS`, with the castle's measured from its sprite each frame). The relaxation
  phases in above the widest zoom, so the widest view keeps its framing and every closer zoom can pan until both
  landmarks are in frame (`test/castle-frame.test.mjs`). Lab: *Castle and pond · panned to the castle end*.
- **Events staged in buildings.** The close-up "event in the forge" was the **Starlight Concert**: Lumen, the Lantern
  Songstress, on her stage wagon (`iw-concert.js`). The wagon was parked right over the forge, so the chimney seemed to
  rise from its roof and the singer read as a smudge in the hearth. Under Workshop Ink the stage stands by
  the east wheat field (`SIDE_STAGE`, in the side and the top view), clear of the forge door, and a soft halo behind Lumen's head and a warm floor pool
  make the subject and her action (singing, lantern raised) readable at playing size. The carnival, night market and
  dance were checked at playing size and none covers the forge (fireworks and the fair are in the same preset but
  have not yet had a close readability pass). Lab:
  *Events at the forge · playing size*, or `play=<id>` on a Lab frame.
- **Foe linework.** Every foe is painted into a scratch canvas, and its outer silhouette is laid under it a hair wider in
  soft palette-tinted charcoal (`inkedFigure()` in `art.js`, using `contourWidth`). Seams and inner details keep their own
  lighter lines; shadows and elite auras stay outside the contour. The golem is now built from chiselled seven-faced
  stones (lit top plane, shaded underside, one hairline crack) instead of round pebbles. The wraith's robe has a shaded far
  side, a deep hood rim and folds falling to the hem, instead of a flat cut-out. Judge them on the Lab's *Creatures*
  contact sheet beside the crab, beetle and tin soldier, and in the scene on the road.
- **Animal linework.** Farm animals, companions, the village cat and the wild creatures (fox family, deer, white stag,
  giant tortoise, owl, dragonling) carry the same contour as the foes, in the same colour and weight
  (`inkedBody()` in `ink.js`). The contact shadow is painted first and stays outside the line. Light an animal casts
  (a lantern, the star owl's brow) goes to its own layer over the figure, so a glow is never traced as a ring. A
  creature whose box is under 15 px tall on screen stays an uninked dab of colour, so hens and ducklings never become
  ink blots. Lab sheets: `animals`, `companions`, and the new `wildlife`.
- **People in a building close-up.** When the focus camera is on a building or place, the villagers, guards and
  guests standing in front of it are what is happening there (a market crowd, a dance), so the focus reveal no longer
  fades them or blurs their edges. Trees, roofs, walls and props still clear as before, and people still clear for
  another person when a person is the one being followed (`keepFigures` in `focus-occlusion.js`).
- **Town critters are small models.** The things that live in each habitat (the plaza's sleeping
  cat, doves and dropped coin, the market macaw, chest and mouse, the keep's gargoyle, raven and wisp, the pond's moon
  lotus, frog, koi, lilies and dragonflies, the meadow's hare, owl and butterflies, the gate's sparrow, pup and firefly,
  the mine's mole, geode and bat, the Rift's moth, wisp and shard) were a few plain ovals each and read as coloured blobs.
  Each is now drawn with its own anatomy (a curled tabby with ears, wrapped tail and closed eyes; a macaw with a hooked
  beak, yellow shoulder, blue wing and long tail on a branch; a gargoyle with horns, bat wings and a toothy grin on its
  plinth), a lit volume and the shared contour, and shown about a quarter larger so it can be named at a glance
  (`workshop-critters.js`). Things made of light (wisps, the firefly) and things under water (koi) are not outlined.
  Lab sheet: `critters`.

## Inkwell (the first redesign)

Inkwell (`dir=inkwell`) was the default before Living Ink, which still draws everything below and adds to it. **Settings > Drawing** offers Living Ink, Inkwell and **Original**; Original keeps the first look unchanged. In the Lab, use `dir=living|inkwell|current` to compare them.

**Shared language.** Every Inkwell asset follows the same rules:
- one ink contour (`inkCol()`), with flat cel shadows instead of soft gradients;
- slightly crooked, hand-drawn forms (`scallop`, `wpoly`, `wellipse`);
- flat-disc cumulus clouds;
- picture-book folk (`iw-people.js`): big heads (radius 0.25H), dot eyes that blink, blush, brows on close-ups, and a double-stroked limb for every tool;
- props that tell a story, such as the laundry lines from `iwLaundry`, which swing in the `atm` wind.

**Camera.** The camera is part of the art direction:
- The side vanishing point sits on the golden division (`cam.vx = 0.382`) for a deeper perspective.
- Framing pieces (`iw-land.js`) hold the foreground, and the valley mist recedes along each crest.
- A focus target may pass `frameX`, so the camera places its subject at 38/62 instead of the centre (`focus.js`).
- The camera only moves when the player accepts a suggestion.

**Event staging: the Starlight Concert** (`iw-concert.js`). The concert's headliner is Lumen, the Lantern Songstress. The performance runs in beats:
1. A showman's wagon is drawn in by a pony across the front green (side view z −5.7).
2. The side wall hinges down into a stage.
3. The curtains part, and Lumen steps out with a glint.
4. Lanterns light in a wave on either side of her, and she sings through a cycle of poses, with shimmer on the high notes.

The focus suggestion frames the wagon at 0.382 and pushes in after the curtain.

**Captures.** `node tools/shoot.mjs tools/redesign-captures.json` and `tools/redesign-clips.json` write to `docs/art/redesign/`:
- matched `before-*` (Original) and `after-*` (Inkwell) stills for the bottom and left docks: day, night, plum Watercolor and the concert;
- `after-*-default` stills, taken with no `dir` while Inkwell was the default;
- `concert-{bottom,left}.webm` (the event and its staging) and `ordinary-{bottom,left}.webm`.

## Living Ink (rebuilt fire and models)

Living Ink (`dir=living`, the default before Crafted Ink) keeps all of Inkwell and rebuilds the two things that read as flat at dock
size: **fire**, and every **cameo and event character**. The flat painters stay in the code as the comparison
baseline (Inkwell and Original draw them; the Lab shows them beside the new models).

### Fire

The old forge fire was a stack of round glowing blobs. At dock size it read as a lamp, not a fire. `fire.js` replaces
it everywhere a real flame is wanted (the forge hearth, model `flame` parts, and in the older versions the forge chimney at full tilt; under Workshop Ink the chimney only smokes):

- **Tongues, not blobs.** Two to four asymmetric tongues grow from one bed. The middle one leads. Each tongue swells,
  leans with the draught, curls its tip and, at the top of its cycle, **pinches off a lick** that rises, shrinks and
  vanishes. The silhouette changes; it does not just scale.
- **Drawn on twos.** The shape updates 12 times a second, like hand-drawn animation, so each step is a new drawing.
  It runs on `atm.t`, so it never races with game speed.
- **Flat bands.** Deep red rim, orange, yellow, and a near-white core sitting low at the base. One ink outline goes
  around the union of the tongues only. Heat (the forge follows GPU load) makes the fire taller, quicker and whiter.
- **The fire lights its room.** `forgeHearth()` puts the fire in a dark firebox. Banded glow rises from a bed of
  breathing coals, the inner face of the stone arch catches the light, embers drift up the soot stain over the lintel,
  and three `light()`s throw warm light onto the forge front, the yard and the chimney. At night the whole forge corner
  glows. Judge it at the normal bottom dock first (`docs/art/living/forge-bottom-*.png`), then up close.
- **Cheap.** One fire costs about 17 µs a frame and its coal bed about 18 µs (forge size, measured in the Lab).

### Rigged models

Every cameo (26) and every event character (12) is a **jointed 2.5D model** (`rig.js`, data in `js/models/`). Each one
is a tree of simple solids hung on pivots, cel-shaded with named materials, inked as grouped silhouettes, and moved by
named clips. The same model object is drawn in gameplay and edited in the Lab. How to build one is in
[MODEL_BIBLE.md](MODEL_BIBLE.md), *Rigged models*. What the rebuild aims for:

- **A silhouette you can name at 20 px.** Each design has one big shape idea: the kettle-nosed train, the serpent's
  sine body, the witch's hat and broom, the whale's lamplit belly, the hedgehog postie's spikes.
- **Faces that act.** Eyes look along the part's facing and blink. Mouths, blush and (where a face needs them) brows are
  separate parts that clips can move. Event characters show intent through pose: Rowan peeks, waves and trembles; the Count bows with a
  flourish; the rivals punch, clash and spin; the constable skids, aims and shrugs.
- **Motion with weight.** Legs and wheels follow travel speed, bodies bob on `abs` channels, and secondary parts
  (plumes, tails, scarves, ribbons) lag behind on phase-shifted sines. Event clips **blend** (`from`/`mix`) rather than
  snap: the Count eases into his bow, the rose door opens by amount, and Lumen moves between song poses.
- **One kingdom.** Models use palette materials (`PAL` keys or hex through `H()`), the same ink colour and width rules
  as Inkwell, and their own lights (`lamp`, `flame`) feed the same light pass.

**Original redesigns.** Two events drifted toward existing characters in the old art, and their models are new
designs. *The pink door* is now **Rowan**, a shy kid in a pom-pom beanie with a satchel, at **the Rose Portal**, a garden door
with a swirled frame, a round window and two panels. *The rival duel* is now **Sorrel** (quilted white jacket, topknot) and **Ember** (fox hood with ears and a
brush tail). The rest keep their story and
role but get new drawings: **Lumen** with her lantern skirt, **Clover** the troupe pony, **Fennel** and **Pip** in the
band, **the Velvet Count** and his bat form, **Constable Juniper**, and the snack-hungry **Shambler**, whose hats and
shirt colours are per-instance `tint`/`hide`. The ponies in the Meadow Race and the Traveling Fair reuse Clover's model,
recoloured as bays, with each float's colour on the blanket.

### Comparison captures

`node tools/shoot.mjs tools/living-captures.json`, run from `core-defender/`, writes matched pairs to `docs/art/living/`:
`*-inkwell.png` is the previous art, and `*-living.png` is the rebuild, with the same seed, camera, light and time.

| Capture | Shows |
| --- | --- |
| `forge-bottom-*`, `forge-zoom-*`, `night-forge-*` | The forge under GPU load: the bottom dock at native size, a close crop, and night. |
| `concert-bottom-*`, `concert-left-*`, `concert-zoom-*` | The Starlight Concert in both docks: Lumen, Clover and the band. |
| `egg-pinkDoor-*`, `egg-batNoble-*`, `egg-rivalDuel-*`, `egg-lastPatrol-*` | The four staged Easter eggs at dock size (crops ×3, no smoothing). |
| `cameo-{steamTrain,wyrm,broomWitch,catBus,fireflyWhale,biplane}-*` | Six cameos crossing the bottom dock. |

For a live check, use the Lab's **Models** tab (`lab.html#preset=versions&model=lumen`, see
[VISUAL_LAB.md](VISUAL_LAB.md)). It shows the previous painting and the model side by side at the same scale, time and
light, a strip at true game size, and the event in every version.

## Crafted Ink (the previous drawing)

Crafted Ink (`dir=crafted`) keeps all of Living Ink and holds every asset family to one standard. The
audit started from the winter bottom dock. There the Inkwell cottages already had volume: a lit front, a shaded
return wall and a contact shadow. Their neighbours did not. The wheelbarrow was a flat tray, the signposts were
sticks with flat boards, and the lamp posts were lines. The cloud was a dark stamp. The fences, the clock tower and the
Elder Oak each used a different line weight and level of detail. Crafted Ink takes the cottage as the bar and brings
everything else up to it, so a wheelbarrow is built the way a landmark is. The standard is written once, in
`public/js/craft.js`, and every rebuilt painter uses it.

### The standard

- **One light.** The light is warm and comes from the upper left, a little in front (`LIGHT`). A face turned to it takes
  the palette's key light (`litC`, a `tint`). A face turned away takes the palette's own shadow hue (`sideC`, a `shade`
  toward `theme.shadeCol`), never grey or black. Cast and contact shadows fall right and down. Winter, night and every
  palette shift these colours with the theme, so nothing needs a seasonal copy.
- **Show thickness where it matters.** Anything with depth shows a second face. Examples: the return wall of a building,
  the edge of a signboard, the lip of a wheelbarrow tray, the tread of a wheel, the faces of the clock tower, the end
  grain of a cut post. Values, relative to the front: top +0.14 lit, side 0.34 to 0.4, underside or inside 0.5 (`FACE`).
- **Intentional edges.** There is one warm ink (`inkCol()`), in three weights. The silhouette is heaviest (`OUT`, 1.5 px).
  Structure inside a form is lighter (`IN`, 1.05 px). Material marks are lightest and broken (`FINE`, 0.8 px). Never use
  black, and never a hairline below one device pixel. Small things get lighter ink (see *Small at dock size*), so a
  row of lanterns reads as light, not as beads.
- **Grounded.** Everything that touches the ground sits in a contact shadow (`contact()`): a tight dark core where it
  touches, and a soft pool offset away from the light. Posts, wheels, trunks, plinths and standing stones always get one.
- **Material in a few marks.** Wood gets grain along its length and end grain on a cut. Iron gets one hard highlight.
  Stone gets courses and a lit chipped edge. Cloth gets a fold shadow, glass gets one glint, and moss sits at the foot.
  Marks, not texture: at dock size, three marks read and thirty become noise.
- **Consistent perspective.** Buildings and props use the same slight high three-quarter view. The return face always
  sits on the right, so nothing in the row seems to be viewed from a different spot.
- **Skies with depth.** Clouds are overlapping puffs on one body. Each puff casts a soft shadow onto the ones behind it.
  The base is flat and shaded, and the colour comes from the sky band (atmospheric haze), with darker cores in storms.
  The far ridges get facets sized by each summit's relief, a lit lip on the sunny flank, and snow on the high crests.

### The kit (`craft.js`)

| Call | Makes |
| --- | --- |
| `contact(g, x, y, rx, ry, a)` | Contact shadow: core plus offset pool, in the palette's shadow hue. |
| `post(g, x, yb, yt, r, col, px, {cap, lean})` | A turned post with a lit flank, a shaded flank, end grain or a knob, and its contact shadow. |
| `board(g, pts, th, col, px)` | A flat board (sign, plank) with its thickness face toward the lower right and grain. |
| `box3(g, x, yb, w, h, d, col, px)` | A box with front, return side and lid (crates, plinths, cases). |
| `wheel(g, cx, cy, r, col, px)` | A wheel with tread, hub, spokes and ground contact. |
| `rim(g, cx, cy, rx, ry, th, col, px)` | A rim with an inner wall (trays, wells, basins, bowls). |
| `mass(g, p, cx, cy, rx, ry, col, px)` | A rounded mass (foliage, hay, pumpkins) lit from the upper left with a reflected-light edge. |
| `snowCap`, `snowOn` | Pillowed snow with a shaded underside on boards and masses (winter only, from `PAL.snow`). |
| `conform(canvas, dpr)` | A pixel pass that gives an unrebuilt cached sprite the standard ink contour, lit upper-left edge and shaded lower-right edge. |
| `inkWrap(ctx, x, y, w, h, draw, weight, key, hz)` | The same edge and form light for things painted every frame (keepsakes, statues, spectacle props). With a `key`, the finished piece is reused for `1/hz` s while only its position changes, so it costs one `drawImage` on most frames. |

### How each family meets it

The audit table is in [INVENTORY.md](INVENTORY.md) §10. Families are met in one of three ways:

1. **Rebuilt on the kit.** The screenshot set and the landmarks around it are rebuilt:
   - the near-bank signpost, lantern post, wheelbarrow and ferns (`craft-props.js`, `craftFraming`);
   - every fence style (`craftFence`);
   - the village props: lamp, sign, crates, barrel, hay, logs, stones, ruin and well (`cfProp`);
   - the rift's standing stones (`cfRiftFrame`);
   - the clock tower, the Elder Oak, the library, the observatory, the sky harbour and the spire (`craft-landmarks.js`);
   - the grand works: lantern runs, garden fronts, kites, lotus, arches, the moon ring and cobbles (`craft-works.js`);
   - the clouds (`sky.js`, `drawCraftCloud`) and the far ridges (`iw-land.js`, `craftRidges`).
2. **Conformed.** Cached sprites that already had volume but not the shared edge go through `conform()` when their
   sprite is built (projects, spire floors, scaffolds, isles, plots, flowers, props, ornaments, provinces, the whale).
   This costs nothing per frame.
3. **Wrapped.** Live painters get `inkWrap()`, cached per piece: keepsakes, the tin pup, the statue walk (plinths now
   have a shaded return), balloons, gliders, the star caravel and parade wagons.

Cottages, houses, the castle, people, mobs and rigged models already met the standard through Inkwell and Living Ink.
They were checked against it in the Lab's contact sheets and in the full scene, not redrawn.

**Small at dock size.** Detail that helps up close turns to mud at 12 px. Below a size threshold the kit draws less:
- a lantern under 3.6 px radius is a two-tone bead with a soft edge;
- a post under 2.5 px wide gets 0.55-alpha ink;
- finials, arch beams and the moon ring lighten their ink in the vertical dock.

Judge every rebuilt asset beside its neighbours at the normal dock size before looking at it up close.

**Light at night.** The near-bank lantern sits in the cached overlook layer, which the night tint darkens with the rest
of the scene. `framingGlow()` repaints its glass as a warm pane with a hot core after the tint, and `fgLight` adds the
pool of light (the foreground is drawn after the main light pass). Anything that emits light must be lit after the
tint like this, or it reads as grey glass.

### Comparison captures

`node tools/shoot.mjs tools/crafted-captures.json`, run from `core-defender/`, writes matched pairs to
`docs/art/crafted/`. `*-living.png` is the previous default and `*-crafted.png` is the rebuild. Each pair has the
same seed, camera, light, season and time, in Classic.

| Capture | Shows |
| --- | --- |
| `winter-bottom-*` | The audit scene: the winter bottom dock at native size. |
| `winter-nearbank-*`, `winter-barrow-*` | The signpost, lantern post, ferns and wheelbarrow (crops ×3). |
| `winter-town-*`, `winter-east-*` | The town with the clock tower and Elder Oak, and the east side with the library, observatory, statues and rift (crops ×2 and ×1.5). |
| `night-bottom-*`, `night-nearbank-*`, `night-town-*`, `night-lantern-*` | The same scene at night; the last is the lit lantern post (×4). |
| `summer-bottom-*` | The same dock in summer. |
| `left-day-*`, `left-night-*` | The 330×800 vertical dock (top view), day and night. |
| `concert-bottom-*`, `concert-left-*` | The Starlight Concert in motion, in both docks. |
| `regatta-bottom-*`, `regatta-zoom-*` | The balloon regatta (spectacle) crossing the bottom dock. |
| `watercolor-bottom-*` | Watercolor, to check that the wash still works over the new art. |

For a live check, open `lab.html#preset=craft&season=3` ([VISUAL_LAB.md](VISUAL_LAB.md)). It shows Living and Crafted
side by side in Classic:
- the bottom dock, day and night;
- the left dock, day and night;
- the Starlight Concert, staged in both frames together.

▶ Run all starts them together. With *Version* set to Crafted Ink, the Lab's contact sheets (buildings, props, trees) show the rebuilt pieces at game size.
