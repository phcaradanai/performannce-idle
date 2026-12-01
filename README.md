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

- **GPU**: the forge. Smoke when quiet, a flame when busy, a roaring column, spark fountain and
  heat glow when straining.
- **CPU**: the sky over the Rift. A few white clouds, then grey clouds and wind streaks across
  the strip, then one dark thunderhead with rain and lightning.
- **RAM**: four silos beside the granary, a quarter each. All four full, glowing coral, with
  sacks piling up means memory is nearly out.
- **Disk**: the mine rail. One parked cart, then carts rolling, then a racing train and a plume
  of ochre dust.
- **Network**: carrier doves at the keep. One circling, then a stream, then a flurry and a
  flashing signal lamp.
- **Processes**: the village hearths. One smoking chimney for each share of running programs;
  every chimney, thick smoke, when very many run.

Hover any of them for its state in words; click for the key to all three states. The first time
a reading strains, a note says what it means (once).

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
- `server/webview2/` – Microsoft WebView2 SDK 1.0.3650.58 (redistributable, see LICENSE.txt)
- `public/js/` – `world.js` simulation, `render.js` scene + lighting + cached layers,
  `art.js` procedural painterly sprites, `cam.js` side/bird's-eye projection,
  `telemetry.js` live + simulator, `ui.js` HUD/Almanac/window prefs, `moments.js` ambient life and rare moments, `insight.js` Lens data, Chronicle and heralds,
  `vitals.js` machine readings drawn into the world, `works.js` grand works and earned palettes, `atmos.js` golden-hour light and seasonal drift, `rifts.js` Rift Packs and locations (`mobs.js` their foes),
  `adventure.js` the expedition window, `guests.js` visitors, keepsakes, heraldry, statues and the glass moments (`guests-text.js` their text),
  `i18n.js` English/Thai strings, `audio.js` synth (off by default)
