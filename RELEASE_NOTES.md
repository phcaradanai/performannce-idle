# CORE DEFENDER 0.9.0-beta.1

First public beta. Installer: `CoreDefenderSetup-0.9.0-beta.1.exe` (Windows 10/11, per-user, no admin).

## What is in this beta
- Installer with bundled Node.js, Start Menu / optional desktop and startup shortcuts, safe in-place updates, an Add/Remove
  Programs entry, silent switches, and an uninstaller that keeps (or, on request, deletes) your kingdom.
- Personal data moved out of the program folder to `%LOCALAPPDATA%\CoreDefender\data`.
- Local API hardening: Host/Origin checks on every request, safe static-file serving, bounded request bodies, bounded
  chronicle (only the v2 rolling window is accepted), atomic writes for every data file, saves flushed on shutdown,
  single-instance check that verifies the other copy really is Core Defender.
- The game's own tower icon in the taskbar and shortcuts.
- Art Bible (`docs/ART_BIBLE.md`), weather and seasons, expedition cinematics (earlier passes).

## Known limitations
- The installer and scripts are **not code-signed**. Windows SmartScreen will warn ("unrecognised app") and some antivirus
  products may be cautious with an unsigned installer. A native unsigned launcher was removed because Windows Defender
  quarantined it; shortcuts now start the game through Windows' own `wscript.exe`.
- Beta terms (`EULA-beta.txt`) are a draft for the copyright holder to confirm.
- Without the WebView2 runtime the game opens in the default browser instead of a docked window.
- Tested on one Windows 11 machine (1920x1200, 100% scaling) that also has developer tools installed; not yet on a
  freshly installed Windows, other DPI scalings, multiple monitors or Windows 10.

## Verified on the test machine
Silent install with no Node on `PATH`; launch from the Start Menu shortcut with the docked native window; single instance;
update over a running copy (save preserved); uninstall while running (kingdom kept) and with `/purge` (kingdom removed);
reinstall restoring the saved kingdom; API Host/Origin rejection, path traversal and malformed-URL handling; FPS
preferences 15/24/30 (and power mode) reaching their targets; bottom, top, left and right docks at several sizes, Thai and
English, Normal and Watercolor; memory steady over a 60 s run at 4x speed.
