# CORE DEFENDER

A tiny painterly kingdom that lives on the edge of your screen and turns your
PC's real activity into a cozy idle tower-defense diorama.

## Launch

Double-click **`Core Defender.vbs`**. Requires Node.js 18+ and Windows 10/11
(it uses the WebView2 runtime that ships with Windows 11).

The kingdom opens as a borderless strip docked to the bottom of your screen,
reserving that space like the taskbar, so maximised windows fit beside it.
Click the launcher again while it's running to bring the strip forward.

Hover the strip to show the HUD: two small frosted pills (resources; rank and season), the Lens and
the Almanac button, whose corner dot shows live (teal) or simulated (peach) telemetry. A Smite button appears
only while foes are on the road. The HUD fades away while you work.

Press **V** or use the fullscreen button to explore the kingdom at a higher
three-quarter angle. Drag the canvas to pan, scroll to zoom and press **0**
for the kingdom overview. Alt-click an overlapping subject to inspect it. **H** cycles the display modes. In fullscreen
Scenic, move the pointer to the top edge to bring the controls back. Press
**V** again to return to the dock. The Barn opens its farm page when clicked,
and clicking an Igloo in Frostmere brings it into close view.

The **Almanac** (book button, or the `A` key) slides out of the strip as a paper drawer with tabs for
**Kingdom** (season, festivals, Steward), **Projects**, **Realms** (locations and Rift Packs), **Guestbook** (visitors, keepsakes, heraldry,
statues, album, letters), **Journal** (expeditions, relics, sightings),
**Chronicle** (your machine's day), **Signals** (what each reading does) and **Settings** (language,
palette, heralds, window), where you can:

- move it to the **top, bottom, left or right** edge (top/bottom = side view,
  left/right = bird's-eye view of the same kingdom),
- change its **size** (or drag the strip's inner edge),
- choose **Reserve space / Float on top / Normal window**,
- toggle **Hide for fullscreen apps**, **Quiet HUD**, **Taskbar icon**,
  **Start with Windows**, add a **Desktop shortcut**, choose **15/24/30 FPS** and a performance mode,
- **Quit Core Defender**.

## Reading your machine

The kingdom is a monitor you can actually read, and it remembers.

- **The Warden's Lens** (magnifier button, or `L`): live readings pinned to the scenery each one drives:
  CPU on the Rift, GPU on the forge, RAM on the granary, disk on the mine (with free space),
  network on the castle flags, processes at the well. Each has a half-hour sparkline and names the
  busiest real process. Hover the button to peek, click to keep it open.
- **Named causes:** when sustained load raises an elite, it carries the process behind it
  ("Ember Brute II · MSBuild"). Information only: rewards never change, and nothing is collected.
- **The Chronicle** (Almanac → Chronicle): one page per day for the last week. It has a timeline of
  CPU, GPU and RAM, dots for the kingdom's events, and a short storybook account of the day: when the
  machine was busiest and why, what was built, what was found, what was seen.
- **Heralds:** rare, gentle notices for two minutes of heavy CPU, memory over 90%, or a nearly full
  system drive, naming the likely cause. They can be turned off in Settings.

Only live readings are recorded; time the app was closed or simulating stays a gap. The history
lives in `server/ledger.json`, apart from the kingdom, so starting a new kingdom keeps it. Core
Defender never names itself: its own process tree is excluded.

## Seeing your machine in the world

No numbers needed, even on the slimmest strip. Each reading has its own place, its own kind of
motion and three clear states (quiet / busy / straining) that change what happens, not just how much:

- **GPU**: the forge chimney. A thin wisp of smoke when quiet, steady billows when busy, a full
  rolling column when straining. The fire stays in the hearth. (Older art versions keep the chimney flame.)
- **CPU**: the sky over the Rift. A few white clouds, then grey clouds and wind streaks across
  the strip, then one dark thunderhead with rain and lightning.
- **RAM**: four silos beside the granary, a quarter each. All four full, glowing coral, with
  sacks piling up means memory is nearly out.
- **Disk**: the mine yard's loop of track. One cart ambling between the mine mouth and the stockpile,
  then two, then carts racing round with hardly a stop and a plume of ochre dust. Carts load at the
  mouth, tip at the stockpile and never bunch up.
- **Network**: carrier doves at the keep. One circling, then a stream, then a flurry and a
  flashing signal lamp.
- **Processes**: the village hearths. One smoking chimney for each share of running programs;
  every chimney, thick smoke, when very many run.

Hover any of them for its state in words; click for the key to all three states. The first time
a reading strains, a note says what it means (once).

## The working villagers and the HR Center

The village's population is read from the machine. When Core Defender is reading this PC, the
busiest apps (and the Windows services and security tools, which always keep a post) each become one
working villager. Their **profession is a storybook role** chosen by what kind of app it is, never by
what it earns:

- **Wayfarer** (browsers, sync) carries letters along the road · **Smith** (code editors, compilers)
  hammers at the forge · **Scribe** (documents, notes, assistants) writes under the Elder Oak ·
  **Bard** (music and video) plays by the well · **Herald** (chat, mail, meetings) calls from the
  castle steps · **Artisan** (design, video, 3D) paints at an easel by the windmill · **Champion**
  (games) trains at the gate · **Warden** (security tools) keeps watch · **Steward** (Windows itself)
  makes the rounds · **Archivist** (backup, archives) hauls crates · **Keeper** (virtual machines,
  databases) tends the granary · **Gardener** (terminals) tends the cottage gardens ·
  **Odd-jobber** (everything else).

They commute in the morning, work at a pace that follows their app's CPU use, sweat when it strains,
rest when it is quiet, take breaks at the well and go home at night, unless their app is still busy,
in which case they keep a night shift with a lantern. An app always has the same face, name and
temperament (they come from the app's name, so nothing is saved). Villagers still run indoors when
the gate falls. None of it changes gold, wood, stone or any save.

**The HR Center** (Almanac → HR Center, or click a citizen → *Open citizen file*) is a living Task
Manager: browse and search the apps and their processes, see CPU, memory, age and location, read each
citizen's file, and *Find in village* to ring them in gold.

- **Live vs simulated** are always labelled. *Live · this PC* shows real processes. *Simulated*
  (the readings are switched to the simulator, or the process helper is unavailable) shows stand-in
  villagers with no processes and nothing that can be ended.
- **Ending a task is always deliberate.** *End…* opens an in-page confirmation showing the verified
  name, PID, start time and location. *Ask to close* first sends the same polite close as pressing the
  app's close button; apps usually offer to save. Only if it stays open (or has no window) can you
  choose *Force end…*, which is a second, separately confirmed step. Nothing is ever ended
  automatically, the buttons stay disabled for a moment, Enter never confirms and Esc cancels.
- **Protection.** The server decides, on every request, what may be ended: never Windows system
  processes, the Windows desktop shell, security tools, anything owned by another account or running
  elevated (Core Defender never asks for elevation), and never Core Defender itself, what launched
  it, or another Core Defender copy. The process is identified by PID **and** start time **and**
  image name on the very handle that is then closed, so a recycled PID can never be hit.
- **Local-only and private.** `/api/hr/*` answers only exact `localhost`/`127.0.0.1` hosts, never
  cross-site requests, and needs a per-run token in a custom header. Process details live in memory
  while you look at them; names and paths are never written to the save, the ledger, the album or the
  log, and command lines and window titles are never read for display.

## Grand works and earned palettes

Under **Projects**, six grand works dress the whole kingdom: the **Lantern Road** (lanterns down
the road, glowing at night), **Cottage Gardens**, the **Kite Meadow**, the **Sunstone Road**
(cobbles end to end), **Castle Finery** and **The Moon Gate**. Each opens with a milestone
(kingdom rank, visitors greeted, works finished), costs resources and is built one at a time on
the real clock, so it keeps building while the app is closed. Scaffolding and a builder stand at
the site while it goes up; it is unveiled with fireworks. Once built, choose one of three styles,
or put it away and bring it back.

Five more palette families (Honey Hearth, Seaglass, Plum Twilight, Mossgrove, Apricot Ember) are
earned the same way; the first three palettes are always open.

## Realms: locations and Rift Packs

The **Realms** tab in the Almanac holds two things.

- **Kingdom locations.** Move the kingdom's seat to another province. Buildings and treasury come
  along; the land, its people and the Rift's home world change.
  - *Sage Vale* (home): green hills, the duck pond and the Elder Oak.
  - *Saltwind Coast*: docks and a moored tall ship, a lighthouse, sails and a raider ship on the
    horizon, fishing nets, villagers in sailor kerchiefs; the Tide rift with crabs, jellyfish,
    pufferfish and sea raiders.
  - *Amber Dunes*: half-buried ruins, a great stepped tomb, camel caravans on the dunes, an oasis with
    palms, cacti and lizards, villagers in headwraps; the Dune rift with scorpions, locusts, mummies
    and scarab beetles.
  - *Frostmere*: igloos, ice-fishing, a reindeer sled, a totem, seals and an aurora, villagers in hoods;
    the Frost rift with snowlings, ice hares, frost moths and yeti cubs.
- **Rift Packs.** Six worlds the Rift can open onto, each with its own colours, weather around the
  portal and foes (the Gloom, the Tide, the Dune, the Frost, the Bloom, the Toybox). Open a pack once
  with resources; then summon it any time (a small fee and a short attunement). The *wandering rift*
  option drifts to another open world each season. Defeated foes fill the bestiary on each pack card.

Bounties are a fixed pool per wave, so no world or province pays more than another.

## Following an expedition

While an expedition is away, a badge in the corner shows its time left. Click it (or the party on the
road, or "Watch the expedition" in the Journal) and the strip divides: the kingdom is re-fitted to
its share and the journey gets a pane of its own beside it (at the end of a top or bottom strip, at
the foot of a side strip), so neither covers the other. The × in the pane's corner gives the whole
strip back; it also returns on its own when the party comes home.

The pane is staged like a page of a storybook. Each beat of the journey has its own framing (a slow
push-in on a roadside encounter, a wide shot for a fight, a close, warm frame at the campfire, a
dramatic zoom on a guardian's entrance, rays of light on a discovery), an inked panel border, a
chapter ribbon when a new act begins, narration in a caption box, and speech and thought balloons
with tails. Empowered skills cut in with a close-up of the hero on a slanted inset panel; hits land
as inked starbursts with lettered sound effects (WHAM! ZAP! TWANG! BOOM!, or their Thai
counterparts), and a guardian telegraphs its strike with a red "!" and a trembling frame. Aerin,
Lira and Pip each have a build, a weapon and a colour ring so they stay distinct even in a small
dock; every road encounter has its own figure (a stall-keeper, a pirate with a parrot, a nine-tailed
fox spirit, a camel trader, a miner with a crystal cart, a stargazer, a masked shrine keeper, a runed
monolith), and each of the eight guardians has its own silhouette, kept readable against its realm.

Side docks are drawn as their own map rather than a squeezed strip: a warm village below the wall,
cooler wilds beyond it, a crisp road, and the province along the far margin (shore and sea, dunes,
snowfield). Frost and province tints are lighter from above so the map keeps its contrast.

## Visitors and the glass

Now and then (roughly every ten minutes) someone passes through from another world or another time.
There are twelve of them across four eras: a Pixel Knight that builds itself out of pixels in the
square, an ice-cream van, a tuk-tuk with a sightseer, a saucer that borrows a pumpkin, a lost
astronaut, a gardener giant on the far hills, a wandering bard, a shy mimic, a teapot wizard, a
scooter courier, a little naga in the duck pond and a wind-up tin pup. Each keeps its own hours
(the saucer only at night, the bard in the evening, the ice-cream van never in winter). Visitors you
have not met yet are far likelier to come, and each day of the week favours one era.

- **Greet** a visitor by clicking it. The first time, it leaves a **keepsake** that stays in the kingdom:
  a pixel pennant on the hill, a crop circle in the wheat, lily lanterns on the pond, a mimic that
  naps by the woodpile. You can hide any of them in the Guestbook.
- **Heraldry:** name your kingdom, pick the castle banners' colour, and choose an emblem. Each new
  friend teaches the heralds one more emblem.
- **Statue walk:** commission a stone statue of a visitor you have greeted, for gold and a little stone.
  Six plinths line the front road, and each statue costs more than the last.
- **Album:** the tuk-tuk sightseer takes your picture (with a flash), and you can take one yourself.
  Photos are kept in `server/album.json`, apart from the kingdom; star a photo so it is never pushed out.

Some moments happen on the glass itself, at most about once every half hour:

- an adult villager may wander down to the foreground and wave or nod. Biscuit sometimes takes
  the same path, sits at the edge and watches the pointer;
- a window-washer on a plank soaps and squeegees the screen;
- a paper plane flies at the glass and unfolds into a letter, which is kept in the Guestbook;
- when you come back after a long while someone knocks ("You were gone 2 h 10 min"), there is
  a good-morning visit once a day, and a night watchman looks in once a night if you are up very late;
- villagers near your pointer turn to look at it, and now and then one remarks on it.

None of this costs or earns anything except the statues, and none of it depends on the machine's load.

## Look and life

Three palettes, each a small set of muted colours shared by the land, roofs, trees, sky and the HUD:
**Sage Meadow** (default), **Peach Blossom** and **Lavender Dusk** (Almanac → Look). Days turn through
peach dawns, lavender dusks and soft violet nights.

The kingdom has its own landmarks: a timber cottage, a tall jettied townhouse, a round stone tower-hut
and two thatched longhouses; the **Elder Oak** with lanterns in its branches and a swing; willows and
cypresses among the oaks and pines; and two **sky isles** drifting above the hills, their shards
glowing at night. **Biscuit the cat** naps in sunny spots and sleeps by the forge after dark. Villagers
blink, glance about and wave; elders walk with canes, children dash about.

Now and then something rare happens: a patchwork balloon, a merchant caravan that stops in the
village, lantern night, a rainbow after rain, shooting stars, deer at the forest edge at dawn or
dusk, a cloud shaped like a whale. Each one is recorded under **Almanac → Kingdom → Sightings**.

## A peaceful, living painting (sky, air and light)

The sky is a painted layer, not a conveyor belt. A few cumulus keep their place and change shape
instead of crossing the screen: each cloud is a handful of soft puffs that breathe, nudge and fade on
cycles of one to four minutes, over a high veil of streaks and a low bank of haze. They drift only a
pixel or so a second, take on the sun's colour at dawn and dusk, and ease in and out with the weather.
Mist, smoke, wind-blown petals, snow and the Rift's storm clouds follow the same philosophy.

All of it runs on its own **atmosphere clock** (`atmos.js`): real elapsed time, advanced once per drawn
frame, so the pace never depends on frame rate, **game speed (Hurry time)**, window focus or dock edge.
Anything whose speed depends on the weather or the machine's load (wind, CPU clouds, chimney smoke) is
*integrated*, so a change bends the pace rather than teleporting things across the screen.

Lights are gathered into one low-resolution light map and laid over the scene with soft-light plus a
gentle screen (`lightpass.js`), instead of being added up past white: windows, lanterns and fireflies
warm what is painted without covering it. **Almanac → Settings → Glow intensity** goes from Off to 150%,
applies instantly and is remembered. Decorative glow follows it; telemetry readings, combat and event
signals keep a readable floor even when glow is off.

## Expeditions as an animated series

The expedition window is directed like a short film (`adv-cine.js`). Each beat is framed for what is
happening: an **establishing wide**, a **tracking shot** with lead room, a **rear-following** shot (the
heroes seen from behind), a **low angle**; **two-shots, close-ups on whoever is speaking and over-the-shoulder**
views (with the listener's rim-lit silhouette in the foreground) during conversations; a slow **crane
reveal** from the heroes' faces out to a wonder or a discovery; a **low-angle boss reveal** with letterbox
bars, a calm fight wide that leans toward the action, a brief punch-in on a skill cast (never every swing),
and a slow pull-back when the guardian yields. The camera is a target pose that the shown pose eases toward in
real time, so every move is smooth: nothing hard-cuts, and the only shake is one soft shudder on a heavy blow.
The pose is shared by drawing and tapping, and framing shrinks and slides so the party is never cropped in a
narrow pane.

Heroes act: awe, joy, worry, determination and shouting change their eyes, brows and mouth; whoever talks
nods with each phrase, and the person met on the road talks and beams in turn. At the big beats the heroes
speak in their own voices (`adv-lines.js`, English and Thai) instead of a narrator announcing the scene.

**Constable Juniper's Bad Shift** is a rare Easter egg on the event road (`egg-patrol.js`): an original
police-uniformed survivor sprints from a shambling, cartoon (bloodless) horde, skids, turns, pops off three
shots that only daze them, takes a radio call, answers it with a shrug and a point while the horde closes in,
double-takes, and runs on.

## Art direction

The look of the game — one painted storybook language with room for every character's personality — is written down in
[`docs/ART_BIBLE.md`](docs/ART_BIBLE.md), with screenshots from the running game in `docs/art/`. Agents and contributors:
start there (and see `AGENTS.md`) before adding or changing art.

## Weather that leaves a mark

Rain soaks the ground: the road darkens, puddles fill one by one holding the colour of the sky, ripple while it falls and
dry out unevenly afterwards. In winter snow banks up along the road verges, children come out to roll and stack snowmen
(scarves stir in the wind), and when the season turns the snowmen sag and the thaw leaves puddles behind. Trees shed what
their season and species suggest — sakura, plum and wisteria petals in spring, maple and ginkgo leaves in autumn — and the
petals settle on the grass for a while before fading. Now and then a gale (everyone leans into it, wind streaks cross the
painting) or a thunderstorm (dim light, a soft bolt behind the village, a cool flash, late thunder) passes through; in
winter the storm is a snow squall. Wisteria and Winter Plum trees and the Blooming Arbor garden (budding, blooming, golden,
then frosted with the year) are new Atelier pieces. Visitors at the glass, cameos and the staged Easter eggs take the
scene's grade and a biome-tinted outline, so they dim at dusk and under cloud like everything else. All of it runs on the
real-time atmosphere clock, is never saved, and costs nothing when the sky is clear.

## The living world (Atelier)

The Royal Atelier has a **Living World** page next to Architecture, Paths, Nature and Plaza & Folk. It
holds nine **companions** (a hearth cat, pond ducklings, a paper crane, a mossling, Barnaby's parrot, a
lantern fox kit, a guild raven, a reef turtle and a lantern wisp) and six kinds of **ambience** (blossom
drift, meadow butterflies, golden-hour motes, sky lanterns, starfall nights, an aurora veil). A
companion strolls the village with pauses and follows the party on expeditions; ambience changes how
the air itself feels. Both are drawn from time alone, so they cost almost nothing and nothing about
them is saved except which one you chose.

New roads (tile mosaic, moonstone that glows after dark, saffron sand), flowers (cosmos, iris, ember
marigold, moonbloom), trees (maple, jacaranda, moonwillow), outfits (harvest, stargazer, guild livery)
and hair (laurel wreath, star pins) round out the wardrobe, and three more themed sets (Nocturne Hours,
Meadowfolk Days, Wayfarer's Keepsakes) wait to be completed. Finishing a set is celebrated once.

Most of the rare pieces are earned rather than bought outright: they unlock from a particular
expedition discovery (the fox kit from the Weald, the parrot from Barnaby's truce, the aurora from the
Cloudspire almanac, and so on), from greeting guests, or from keeping many trades busy in the kingdom
(the guild raven and livery need several *different* trades to have worked here for real, counted only
from live process data and never from the stand-in roster). On the road, the flower you grow at home
blooms along the path, and the expedition scenery is painted with lit ridges, cottages with smoking
chimneys, layered forests, glowing crystal caves, snow peaks with a prayer-flag bridge, ember-lantern
marches and more.

## Looking closer (focus and field notes)

Press **F** (or the magnifier) to look closely at one place: the pond, meadow, plaza, market, gate, castle, the mine, the
Rift, and any grand work you have built. The camera eases over and fits the place into whatever the HUD and the focus bar
leave free, in every dock and in the showcase, so nothing is cropped or hidden behind a control. **◀ ▶** (or the arrow
keys) walk between places, **Esc** returns.

Every place hides a few small things (a hare at dawn, an owl at night, a geode, a moon lotus). Tap what twinkles to write a
**field note**. Each note is found once, pays a small gift, and finishing a place earns a thank-you purse. None of it is
required, and some only appear at another time of day, so a second visit is worth it. Notes live in `S.notes` (old saves
simply start empty).

When something notable happens (a visitor arrives, an expedition returns, the Rift stirs, a celebration begins, a wonder
is finished) a small **Look** chip appears. It never moves the camera by itself: press it (or **N**) to be shown, dismiss
it, or ignore it and it fades. Places and critters are registered in `public/js/focus-places.js`; the camera, notes and
suggestions are in `public/js/focus.js`.

**Follow a resident.** The **Follow** button in the focus bar (or *Follow along* on a villager's, guard's or visitor's card)
keeps the camera gently with one person or animal, wears a soft ring under them, says what they are doing, and hands the
view back when they go indoors or leave. **Follow** again moves to the next resident nearby.

**Tour.** **T** (or the *Tour* button) starts an optional, slow walk through the kingdom: a visitor if one is here, a
celebration, a souvenir a visitor left, someone to walk beside, or a place that suits the hour. It pauses for a while
whenever you tap, steer, open a card or panel, and ends when you return to the normal view. It is never on by itself.
The follow and tour logic is in `public/js/focus-follow.js`.

Residents notice each other (`public/js/social.js`): idle townsfolk turn toward a visitor for a few seconds, children run
over to see, grazing animals lift their heads when someone walks by, neighbours who meet stop to chat, the pasture notices
a pet, and a visitor's keepsake glows when they come back. It only nudges facing, pauses and bubbles that already exist.

**A quiet interface, in three display modes.** **H** (or the eye button) cycles them: *Quiet* (the default) keeps only a
resource strip and a small icon cluster in their own band above the world (the world canvas is sized to what is left, so no
control or number ever covers the scenery, and on a 140 px dock the numbers and buttons still fit); the realm line appears only
while the core is hurt or something is being built, and the smite button only while there is something to smite (not in the
140 px strip, where a click on any foe does the same). Offers ("look closer at this
visitor") and rare sightings are tiny badges on the right edge that unfold when visited, never boxes over the scenery;
notices are compact and rest in the lower-right corner; a running expedition is a small pill (pulse and time left) on the
lower-left edge that opens the split view when clicked; and only one thought bubble shows at a time, ambient chatter
waiting a long pause between lines while replies to the player and visitors are always heard. *Scenic* fades the interface
away to the same band holding just the resources, the display button and the Almanac, and keeps only urgent notices and a
faint star. *Full* is the management view: the controls float over the world, the realm line, fuller notices, and every
offer with its explanation. The Arrange bar sits under that band as well, outside the canvas, so it never covers anything you
can drag. The mode is a display preference kept in the browser (`public/js/scenic.js`, key `coreDefender.uiMode`; older keys
are migrated) and is carried by Export / Import Save with the other settings, never inside the kingdom save.

**Trading.** Click the merchant wagon on the road (or the Market Square) to open its offers. Buying pays the listed rate;
selling (unlocked at market level 2) pays that rate times the merchant's spread: 82.5% at level 2, 95% at level 3 or
during the Night Market festival, never more. A buy-then-sell round trip therefore always loses gold.

## Long-term play

Resources now build toward goals you can see. Everything runs on fixed clocks (never your PC's
workload), keeps going while the app is closed, and the Royal Steward can run all of it for you.

- **Kingdom projects** (Almanac → Projects): Plaza Fountain, Royal Gardens, Market Square, Ward Stones,
  Bell Tower, Royal Library, Star Observatory and the castle's Great Keep. Builders raise them over
  real minutes under scaffolding, then each adds a landmark and a lasting perk; every project has a
  second tier that adds to the building. The **Starlit Spire** is built one floor at a time, ten
  floors, until its crystal crown glows. Mark a project **Next** and the Steward builds it first.
- **Market trade:** once the Market stands, gold buys timber and stone.
- **Expeditions** (Almanac → Journal): send a party to one of four places to find **relics**. Each set
  of three grants a bonus and flies a pennant over the castle; duplicates sell for gold.
- **Seasons:** a year lasts two hours (six five-minute days per season). Blossom drifts in spring,
  leaves in autumn; in winter the roofs and trees are snowed over and the pond freezes.
- **Rare visitors** tied to seasons and hours: a white stag, a fox family, a giant wandering tortoise,
  an oak spirit, a snow owl and a sleepy dragonling. They join the Journal with the rare moments.
- **Festivals** (Almanac → Kingdom): bunting over the road, merchants by day, lanterns at night and
  +25% income for a day.
- Waves level off at wave 60: past that, variety comes from elites and champions, not ever-bigger
  numbers, so a kingdom left running for days stays healthy.

## Language

English and Thai (ไทย), switched in Almanac → Settings. The choice is remembered; on first
launch it follows the system language.

## Runs itself all day

- One process tree: launcher → companion server → telemetry probe + window host.
  Every helper restarts itself if it dies, and the launcher restarts the server
  if it crashes. Quitting (Almanac → Window → Quit) stops everything and
  releases the reserved screen space.
- The page reloads itself if the server restarts or the web view hiccups. The
  kingdom autosaves to `server/save.json` every 10 s, and progress continues at
  half rate while it's closed (up to 8 h).
- It can hide while a fullscreen app is in front. **Consistent** uses your chosen FPS whenever
  the kingdom is visible. **Adaptive** uses 10 FPS when the window loses focus.
  **Power Saving** uses 10 FPS while focused and 5 FPS otherwise. The kingdom keeps
  simulating while hidden, with drawing paused.
- Measured on this PC with the strip docked: about 30 % of one CPU core in
  total (≈2 % of a 16-thread CPU), about 540 MB private memory (mostly the web
  view). Log: `server/core-defender.log`.

## What your machine does to the kingdom

| Reading | In the kingdom | Heavy & sustained |
|---|---|---|
| CPU | Rift churn, windmill speed; castle braziers = one flame per core | Ember Brute |
| GPU | Forge fire, smith's hammer, night aurora | Prism Wyrm (flying) |
| RAM | Granary sacks pile up, ground fog | Fog Wraith |
| Disk | Ore carts roll out of the mine | Rubble Golem |
| Network | Messenger birds, flag flutter | — |
| Processes | Townsfolk leave/enter cottages as processes start/stop | — |

Heavy load swaps two small foes for one elite (never more units), and every wave
pays a fixed bounty, so earnings don't depend on how hard your PC is working.

## Installing (Windows 10 / 11, x64)

Run `CoreDefenderSetup-<version>.exe`. Setup installs for your Windows account and includes the Node.js
runtime, a Start Menu shortcut, and optional desktop and *Start with Windows* shortcuts. If WebView2 is
missing, setup runs Microsoft's included bootstrapper. An internet connection is needed to download the
runtime. Core Defender opens in your default browser if WebView2 is still unavailable.

- **Updating:** run the new setup. It finds your existing install, closes it cleanly, and backs up the kingdom
  and desktop app preferences to `%LOCALAPPDATA%\CoreDefender\backups` before swapping the program files.
  Setup keeps the existing program location and shortcut choices.
- **Data:** saves, Chronicle, photos, and window preferences live in `%LOCALAPPDATA%\CoreDefender\data`.
  Language and other presentation settings live in the WebView2 profile alongside it. The Chronicle still
  keeps its rolling five-hour window.
- **Uninstalling:** use *Settings > Apps* or `Uninstall.exe`. Setup offers to keep your kingdom.
  Silent forms: `CoreDefenderSetup.exe /S [/nodesktop] [/startup] [/nolaunch]`, `Uninstall.exe /S [/purge]`.
- **Building:** `npm run build` uses the Windows C# compiler, your Node.js runtime, and Microsoft's signed
  WebView2 bootstrapper. Look in `dist` for the versioned installer and `SHA256SUMS.txt`.

## Privacy and security

- Core Defender reads this PC's CPU, memory, disk, network and process names to draw the kingdom. It does so locally, **never
  makes a network connection to anything but itself (127.0.0.1) and sends nothing anywhere**. There is no account, analytics or
  update check. The chronicle keeps only the last few hours of coarse readings and event names (including the names of the
  busiest apps) in your data folder; delete the folder (or choose *delete my kingdom* when uninstalling) to erase it.
- The local server listens on loopback only and refuses requests whose `Host` or `Origin` is not itself, so a web page you
  visit cannot read or change your kingdom (or the HR Center, which also needs a per-run token). It never runs anything the
  page sends it.
- The HR Center can end an app you choose; it refuses system, shell and its own processes and re-checks every request itself.
- The helper scripts run with `-ExecutionPolicy Bypass` for that single process only, so the game works on machines that
  block unsigned scripts; it changes no system setting.

## Playing

Villagers farm, chop and mine on their own; towers and guards fight on their own.
If you want to play, you can:

- click plots to build towers or cottages, and click buildings to upgrade them,
- click foes to **Smite** them,
- click villagers to chat.

The **Royal Steward** builds for you after 25 s without input. Defeated foes'
light drifts home to the Core. As you build, the kingdom rises through ranks
from Hamlet to Fabled Realm, and its banners change with it.

## In a browser instead

`node server/server.js --open` serves it at http://localhost:7777 with a faux
desktop to preview all edges (keys 1–5). On port 7777 it shares the app's save, so run
one copy at a time; a copy on another port (`PORT=7788`) keeps its own save and prefs.

## Files

- `Core Defender.vbs` – one-click launcher (no console window, crash restart)
- `server/server.js` – supervisor, static server, telemetry stream (SSE), save/prefs/ledger API
- `server/ledger.json` – your machine's day-by-day history (kept apart from the kingdom save)
- `server/album.json` – the photo album (24 photos at most, starred ones never pushed out)
- `server/shell.ps1` – borderless WinForms + WebView2 window host: docking, appbar, fullscreen hiding
- `server/probe.ps1` – low-priority PDH counter probe (disk, network, GPU, processes, busiest processes, free space)
- `server/procs.ps1` + `server/hr.js` – the HR Center's process helper (lazy PowerShell + a small C# core) and its guarded `/api/hr/*` API
- `server/webview2/` – Microsoft WebView2 SDK 1.0.3650.58 (redistributable, see LICENSE.txt)
- `public/js/` – `world.js` simulation, `render.js` scene + lighting + cached layers,
  `art.js` procedural painterly sprites, `cam.js` side/bird's-eye projection,
  `telemetry.js` live + simulator, `ui.js` HUD/Almanac/window prefs, `moments.js` ambient life and rare moments, `insight.js` Lens data, Chronicle and heralds,
  `vitals.js` machine readings drawn into the world, `works.js` grand works and earned palettes, `atmos.js` the atmosphere clock, golden-hour light and seasonal drift (`sky.js` the painted clouds, `lightpass.js` the light map), `rifts.js` Rift Packs and locations (`mobs.js` their foes),
  `adventure.js` the expedition window (`adv-art.js` its cast, guardians and comic effects, `adv-scenery.js` its landscapes, `adv-cine.js` its camera and acting, `adv-lines.js` its in-character lines), `egg-patrol.js` the Juniper Easter egg, `weathering.js` puddles, snow banks, snowmen, shedding trees, gales and storms, `living.js` companions and ambience (`atelier-text.js` their text), `guests.js` visitors, keepsakes, heraldry, statues and the glass moments (`guests-text.js` their text),
  `roster.js` the process roster and professions, `crew.js` the working villagers, `hr.js` the HR Center (`hr-text.js` their text),
  `i18n.js` English/Thai strings, `audio.js` synth (off by default)
