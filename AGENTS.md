# CORE DEFENDER — notes for agents

An idle tower-defense kingdom that lives on the edge of a Windows screen: a Node server (`server/server.js`) and a
canvas client (`public/js/`, no build step). Read `README.md` for how it plays and where each system lives.

## Before you change anything visual

Read **[docs/ART_BIBLE.md](docs/ART_BIBLE.md)** first (it is short). It defines the shared look — soft painted volumes, one
warm light, palette-tinted shadows, friendly silhouettes — with real screenshots and a checklist for judging a new asset
*in the actual scene*. Follow its spirit, keep each thing's own personality, and update it when you add something that
works well. Colours come from `PAL` / `theme`; anything drawn from fixed hex values should go through `H()`.

To *see* anything, use the **Visual Lab**: `http://localhost:7788/lab.html` ([docs/VISUAL_LAB.md](docs/VISUAL_LAB.md)).
It can trigger every visitor, cameo, event, foe, cosmetic, expedition stage and weather on demand, and compare modes,
palettes, hours and dock sizes side by side. It runs in a sealed sandbox, so it never touches a save.
**[docs/MODEL_BIBLE.md](docs/MODEL_BIBLE.md)** is how a single model is built: real anatomy first, then volume, materials, and both
the side and top views. Check every model against it at game size in the Lab's contact sheets.
**[docs/PERSPECTIVE_BIBLE.md](docs/PERSPECTIVE_BIBLE.md)** defines fullscreen projection, camera limits, scale,
district framing and placement compatibility. Use its market, concert and inspection views to check a scene in play.
**[docs/INVENTORY.md](docs/INVENTORY.md)** lists every family, the standard it is held to, what has been inspected,
and the issues still open. Update it when you add or inspect something.

## Working rules

- **Run it and look.** `PORT=7788 node server/server.js` (the `core-defender-dev` launch entry) uses its own save; the
  Art Bible lists the URL parameters and `window.CD` helpers for jumping to a guest, cameo, celebration, season or
  expedition. Check **Normal and Watercolor**, day and night, at least two palettes, and narrow docks (about 330 px).
- **Saves and runtime files.** Never break old saves; new state is either derived or saved with a default. Do not commit
  `server/save*.json`, `ledger*.json`, `prefs*.json`, `album*.json` or logs, and do not delete a user's data.
- **Lightweight.** Cache sprites and gradients, cull off-screen work, drive slow ambience from the real-time atmosphere clock
  (`atm`) so it does not speed up with game speed. The app runs all day beside other work.
- **Text.** Every player-facing string needs natural English *and* Thai (`addText(en, th, lines)` in a `*-text.js` file).
- **Tone.** Cozy and playful; threats are never gory. Keep characters original.
- **Scope.** Improve what exists before adding features; avoid refactors that are not needed for the change.
