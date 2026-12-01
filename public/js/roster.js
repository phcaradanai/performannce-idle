// The kingdom's population, read from the machine.
//  * LIVE: the companion server's verified process list, grouped by app and sorted into storybook
//    professions. Real data; nothing here ever reaches the save, the ledger or the album.
//  * SIMULATED: when the PC is not being read (or the process daemon is unavailable) a clearly labelled
//    simulated roster keeps the village alive. It never offers any task to end.
//  * Professions themselves are cosmetic: an app's category decides a villager's job and look, never gold.
import { tele } from './telemetry.js';
import { clamp, mulberry } from './util.js';

// profession -> look and place of work. `col` is a palette key; `tool`/`hat` are drawn by art.js.
export const ARCH = {
  wayfarer: { col: 'sky', hat: 'hood', tool: 'staff', cloth: 'sky', spot: 'road' },
  smith: { col: 'coral', hat: 'cap', capc: 'coral', tool: 'hammer', cloth: 'stoneDark', cloth2: 'woodDark', spot: 'forge', station: 'anvil' },
  scribe: { col: 'lavender', hat: 'kerchief', capc: 'lavender', tool: 'quill', cloth: 'lavender', cloth2: 'cream', spot: 'elder', station: 'desk' },
  bard: { col: 'rose', hat: 'cap', capc: 'rose', tool: 'lute', cloth: 'rose', cloth2: 'cream', spot: 'well' },
  herald: { col: 'gold', hat: 'cap', capc: 'gold', tool: 'horn', cloth: 'coral', cloth2: 'cream', spot: 'castle' },
  artisan: { col: 'teal', hat: 'kerchief', capc: 'teal', tool: 'brush', cloth: 'teal', cloth2: 'cream', spot: 'mill', station: 'easel' },
  champion: { col: 'roofRed', hat: 'helm', plume: 'coral', tool: 'sword', cloth: 'roofRed', cloth2: 'cream', spot: 'gate', station: 'dummy' },
  warden: { col: 'roofBlue', hat: 'helm', plume: 'sky', tool: 'spear', shield: 'sky', cloth: 'roofBlue', cloth2: 'cream', spot: 'gate' },
  steward: { col: 'roofPlum', hat: 'hood', tool: 'keys', cloth: 'roofPlum', cloth2: 'cream', spot: 'castle' },
  archivist: { col: 'peach', hat: 'cap', capc: 'mustard', tool: 'ledger', carry: 'sack', cloth: 'stone2', spot: 'stonepile' },
  keeper: { col: 'sage', hat: 'straw', tool: 'cane', carry: 'sack', cloth: 'sage', spot: 'granary' },
  gardener: { col: 'moss', hat: 'straw', tool: 'can', cloth: 'sage', cloth2: 'cream', spot: 'houses' },
  odd: { col: 'mustard', hat: 'cap', capc: 'mustard', tool: 'hammer', cloth: 'wood', spot: 'logpile', station: 'crate' },
};
export const ARCH_KEYS = Object.keys(ARCH);

// exe name (lower case, no .exe) -> [profession, app id]. First match wins; regexes are anchored on purpose.
const RULES = [
  ['wayfarer', /^(chrome|msedge|firefox|brave|opera|opera_gx|vivaldi|arc|iexplore|librewolf|zen|onedrive|dropbox|googledrivefs|qbittorrent|transmission-qt|utorrent|filezilla|syncthing)$/],
  ['smith', /^(code|code - insiders|cursor|windsurf|devenv|rider64|idea64|pycharm64|webstorm64|clion64|goland64|phpstorm64|studio64|node|npm|npx|yarn|pnpm|bun|deno|python|pythonw|py|java|javaw|git|git-remote-https|msbuild|cl|link|rustc|cargo|gradle|dotnet|go|gcc|g\+\+|clang|make|cmake|ninja|vite|esbuild|webpack|tsc|sublime_text|nvim|vim|emacs|postman|insomnia)$/],
  ['scribe', /^(winword|excel|powerpnt|onenote|onenotem|notepad|notepad\+\+|obsidian|notion|typora|acrord32|acrobat|sumatrapdf|foxitpdfreader|evernote|logseq|soffice|wps|et|wpp|claude|chatgpt|copilot|calc|wordpad)$/],
  ['bard', /^(spotify|vlc|wmplayer|mpc-hc64|mpc-hc|itunes|musicbee|foobar2000|groove|mpv|potplayer|potplayermini64|tidal|deezer|applemusic|music\.ui|video\.ui|plex|plexamp|kodi|winamp|audacious)$/],
  ['herald', /^(teams|ms-teams|slack|discord|discordptb|zoom|skype|telegram|whatsapp|line|signal|outlook|olk|thunderbird|webex|webexmta|viber|wechat|kakaotalk|element|mattermost|lync)$/],
  ['artisan', /^(photoshop|illustrator|afterfx|premiere pro|blender|figma|krita|gimp-\d.*|gimp|inkscape|resolve|davinci resolve|obs64|obs|audacity|ableton live \d.*|fl64|fl|unity|unrealeditor|godot.*|clipstudiopaint|sai2|lightroom|capcut|canva|paintdotnet|mspaint|affinity.*|maya|3dsmax|cinema 4d|zbrush|sketchup|davinci)$/],
  ['champion', /^(steam|epicgameslauncher|battle\.net|riotclientservices|riotclientux|valorant.*|leagueclient|league of legends|minecraft.*|gog galaxy|galaxyclient|origin|ubisoftconnect|upc|eadesktop|ealauncher|genshinimpact|yuanshen|fortniteclient.*|robloxplayerbeta|roblox.*|dota2|csgo|cs2|gta5|rocketleague|overwatch|hades|eldenring|bg3|bg3_dx11|palworld.*|helldivers2|apex.*|r5apex.*)$/],
  ['archivist', /^(7zfm|7zg|7z|winrar|rar|everything|rclone|robocopy|xcopy|veeam.*|acronis.*|macrium.*|backblaze.*|bzserv|crashplan.*|freefilesync|fastcopy|teracopy|windirstat|treesize.*|syncbackpro)$/],
  ['keeper', /^(vmmem|vmmemwsl|vmmemmsxsl|vmware-vmx|vmware|vboxheadless|virtualbox|virtualboxvm|qemu-system.*|docker desktop|docker|com\.docker\..*|dockerd|wsl|wslhost|wslservice|postgres|mysqld|mongod|redis-server|sqlservr|elasticsearch|mariadbd|influxd|minio|containerd.*)$/],
  ['gardener', /^(cmd|powershell|powershell_ise|pwsh|windowsterminal|wt|conhost|openconsole|bash|mintty|putty|plink|ssh|ssh-agent|tmux|alacritty|wezterm-gui|kitty|hyper|fluent-terminal)$/],
];
// nicer names for apps people know (unknown apps keep their own name)
const APP_NAMES = {
  chrome: 'Chrome', msedge: 'Edge', firefox: 'Firefox', brave: 'Brave', opera: 'Opera', vivaldi: 'Vivaldi', arc: 'Arc',
  code: 'VS Code', cursor: 'Cursor', devenv: 'Visual Studio', node: 'Node.js', python: 'Python', java: 'Java', git: 'Git', dotnet: '.NET', msbuild: 'MSBuild', cargo: 'Cargo', rustc: 'Rust',
  winword: 'Word', excel: 'Excel', powerpnt: 'PowerPoint', onenote: 'OneNote', notepad: 'Notepad', obsidian: 'Obsidian', notion: 'Notion', claude: 'Claude', chatgpt: 'ChatGPT',
  spotify: 'Spotify', vlc: 'VLC', teams: 'Teams', 'ms-teams': 'Teams', slack: 'Slack', discord: 'Discord', zoom: 'Zoom', telegram: 'Telegram', outlook: 'Outlook', line: 'LINE', whatsapp: 'WhatsApp',
  photoshop: 'Photoshop', illustrator: 'Illustrator', blender: 'Blender', figma: 'Figma', obs64: 'OBS', obs: 'OBS', steam: 'Steam', epicgameslauncher: 'Epic Games',
  windowsterminal: 'Terminal', powershell: 'PowerShell', pwsh: 'PowerShell', cmd: 'Command Prompt', conhost: 'Console host',
  vmmem: 'Virtual machine', vmmemwsl: 'WSL', docker: 'Docker', 'docker desktop': 'Docker', postgres: 'PostgreSQL', mysqld: 'MySQL', onedrive: 'OneDrive', dropbox: 'Dropbox',
  explorer: 'File Explorer', msedgewebview2: 'WebView', steamwebhelper: 'Steam web',
};
const prettify = (n) => (APP_NAMES[n] || n.replace(/[_-]+/g, ' ').replace(/(^|\s)\S/g, (c) => c.toUpperCase()));

export function classify(name, prot) {
  const n = String(name || '').toLowerCase();
  if (prot === 'system' || prot === 'shell') return { arch: 'steward', key: '*system', app: 'Windows' };
  if (prot === 'security') return { arch: 'warden', key: '*security', app: 'Security' };
  for (const [arch, re] of RULES) if (re.test(n)) return { arch, key: n, app: prettify(n) };
  if (n === 'msedgewebview2' || n === 'steamwebhelper') return { arch: 'wayfarer', key: n, app: prettify(n) };
  return { arch: 'odd', key: n, app: prettify(n) };
}

// ------------------------------------------------------------------ live roster
export const roster = {
  live: false, sim: true, at: 0, total: 0, cores: 1, error: null,
  groups: [], byKey: new Map(), rows: [], simNote: 'sim',
};
let token = null, tokenAt = 0, failing = 0, wanted = 12000, fastWanted = false, powerWanted = false, timer = null, inflight = false, lastGood = 0;
const subs = [];
export const onRoster = (fn) => subs.push(fn);
const emit = () => { for (const fn of subs) { try { fn(roster); } catch (_) {} } };

async function ensureToken() {
  if (token && Date.now() - tokenAt < 600000) return token;
  const r = await fetch('/api/hr/session', { cache: 'no-store' });
  if (!r.ok) throw new Error('session');
  const j = await r.json();
  if (!j.available) throw new Error('unsupported');
  token = j.token; tokenAt = Date.now();
  return token;
}
export const hrHeaders = async () => ({ 'X-CD-Token': await ensureToken() });
export async function hrFetch(path, init = {}) {
  const h = { ...(init.headers || {}), ...(await hrHeaders()) };
  let r = await fetch(path, { ...init, headers: h, cache: 'no-store' });
  if (r.status === 403) { token = null; r = await fetch(path, { ...init, headers: { ...(init.headers || {}), ...(await hrHeaders()) }, cache: 'no-store' }); }
  return r;
}

function build(snap) {
  const groups = new Map();
  const rows = [];
  for (const r of snap.rows) {
    const [pid, ppid, name, cpu, priv, ws, threads, start, path, win, prot] = r;
    if (pid <= 4) continue;
    const c = classify(name, prot);
    let g = groups.get(c.key);
    if (!g) groups.set(c.key, g = { key: c.key, app: c.app, arch: c.arch, n: 0, cpu: 0, mem: 0, threads: 0, win: 0, prot: null, locked: 0, rows: [], sim: false });
    g.n++; g.cpu += cpu; g.mem += priv || ws; g.threads += threads; g.win += win ? 1 : 0;
    if (prot) { g.locked++; g.prot = g.prot || prot; }
    const row = { pid, ppid, name, cpu, mem: priv, ws, threads, start, path, win: !!win, prot: prot || null, gkey: c.key };
    g.rows.push(row); rows.push(row);
  }
  const list = [...groups.values()];
  for (const g of list) {
    g.cpu = Math.round(g.cpu * 10) / 10; g.mem = Math.round(g.mem);
    g.protAll = g.locked === g.n;
    g.rows.sort((a, b) => b.cpu - a.cpu || b.mem - a.mem);
    g.score = scoreOf(g);
  }
  list.sort((a, b) => b.score - a.score);
  return { list, rows };
}
// who deserves a place in the village: active apps, apps with a window open, big residents
const scoreOf = (g) => (g.cpu * 3 + g.mem / 1024 * 1.4 + (g.win ? 0.8 : 0) + Math.min(g.n, 12) * 0.03) * (g.arch === 'odd' ? 0.5 : 1);

function applyLive(snap) {
  const { list, rows } = build(snap);
  roster.live = true; roster.sim = false; roster.error = null; roster.at = Date.now();
  roster.groups = list; roster.rows = rows; roster.total = rows.length; roster.cores = snap.cores || 1;
  roster.byKey = new Map(list.map((g) => [g.key, g]));
  lastGood = performance.now(); failing = 0;
  emit();
}

async function poll() {
  if (inflight) return;
  if (document.hidden || tele.mode !== 'live') { if (tele.mode !== 'live') goSim(); return; }
  inflight = true;
  try {
    const r = await hrFetch('/api/hr/processes' + (wanted < 6000 ? '?fresh=1' : ''));
    if (!r.ok) throw new Error('http ' + r.status);
    applyLive(await r.json());
  } catch (e) {
    failing++;
    roster.error = String(e.message || e);
    if (failing >= 2 || e.message === 'unsupported' || e.message === 'session') goSim();
  } finally { inflight = false; }
}
function goSim() {
  if (roster.live || !roster.sim) { roster.live = false; roster.sim = true; roster.at = Date.now(); }
}
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(async () => { await poll(); schedule(); }, wanted);
}
// the HR Center asks for a faster, fresher feed while it is open
export function setRosterPace(fast) { fastWanted = !!fast; repace(); }
// power mode checks the roll of citizens far less often
export function setRosterPower(on) { powerWanted = !!on; repace(); }
function repace() { const w = fastWanted ? 2500 : powerWanted ? 30000 : 12000; if (w !== wanted) { const faster = w < wanted; wanted = w; schedule(); if (faster && fastWanted) poll(); } }
export function startRoster() { schedule(); setTimeout(poll, 600); document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); }); }
// the feed must be fresh and real at the moment a task is about to be ended
export const rosterIsLive = () => roster.live && tele.mode === 'live' && performance.now() - lastGood < 20000;
export async function refreshNow() { await poll(); }

// ------------------------------------------------------------------ simulated roster
// A small cast of stand-in apps whose activity follows the simulated workload. It carries no process
// information at all: names are descriptive, there are no PIDs, nothing can be ended.
const SIM = [
  { key: 'sim.browser', arch: 'wayfarer', f: (s) => 0.4 + s.net * 9 + s.cpu * 4, m: (s) => 900 + s.net * 1400 },
  { key: 'sim.editor', arch: 'smith', f: (s) => 0.3 + s.cpu * 11 + s.disk * 3, m: (s) => 700 + s.cpu * 900 },
  { key: 'sim.office', arch: 'scribe', f: (s) => 0.5 + (1 - s.gpu) * s.cpu * 5, m: (s) => 500 },
  { key: 'sim.music', arch: 'bard', f: () => 0.9, m: () => 260 },
  { key: 'sim.chat', arch: 'herald', f: (s) => 0.3 + s.net * 3, m: () => 420 },
  { key: 'sim.studio', arch: 'artisan', f: (s) => 0.1 + s.gpu * 10 + s.cpu * 2, m: (s) => 600 + s.gpu * 1600 },
  { key: 'sim.game', arch: 'champion', f: (s) => (s.gpu > 0.5 ? 6 + s.gpu * 8 : 0.1), m: (s) => (s.gpu > 0.5 ? 3200 : 120) },
  { key: 'sim.guard', arch: 'warden', f: () => 0.5, m: () => 240 },
  { key: 'sim.system', arch: 'steward', f: (s) => 0.8 + s.cpu * 2, m: () => 1100 },
  { key: 'sim.archive', arch: 'archivist', f: (s) => 0.1 + s.disk * 9, m: () => 180 },
  { key: 'sim.vm', arch: 'keeper', f: (s) => 0.5 + (s.ram > 0.7 ? s.ram * 4 : 0.5), m: (s) => 800 + s.ram * 5000 },
  { key: 'sim.shell', arch: 'gardener', f: (s) => 0.1 + s.cpu * 2, m: () => 90 },
];
let simAt = 0;
export function updateSimRoster(dt) {
  if (roster.live || !roster.sim) return;
  simAt -= dt;
  if (simAt > 0) return;
  simAt = 2.5;
  const s = tele.s;
  const list = SIM.map((a) => {
    const cpu = Math.max(0, Math.round(a.f(s) * 10) / 10), mem = Math.round(a.m(s));
    const g = { key: a.key, app: a.key, simKey: a.key, arch: a.arch, n: 0, cpu, mem, threads: 0, win: cpu > 0.6 ? 1 : 0, prot: null, locked: 0, protAll: true, rows: [], sim: true };
    g.score = scoreOf(g);
    return g;
  }).sort((a, b) => b.score - a.score);
  roster.groups = list; roster.rows = []; roster.total = 0; roster.byKey = new Map(list.map((g) => [g.key, g])); roster.at = Date.now();
  emit();
}

// ------------------------------------------------------------------ choosing citizens
// The village keeps about a dozen working citizens. One per app, at most two of a kind, so the
// village stays varied; the steward and the warden (the system and the security tools) always have a post.
export function pickCitizens(groups, cap) {
  const picked = [];
  const per = {};
  const must = ['*system', '*security'].map((k) => groups.find((g) => g.key === k)).filter(Boolean);
  for (const g of must) if (picked.length < cap) { picked.push(g); per[g.arch] = (per[g.arch] || 0) + 1; }
  for (const g of groups) {
    if (picked.length >= cap) break;
    if (picked.includes(g) || g.score < 0.35) continue;
    if (g.arch === 'odd' && !(g.cpu > 0.5 || g.win)) continue;   // unknown background helpers earn a place only when active or open
    if ((per[g.arch] || 0) >= 2) continue;
    picked.push(g); per[g.arch] = (per[g.arch] || 0) + 1;
  }
  return picked;
}

// how hard is this app working? 0 = resting, 1 = flat out. CPU share is a fraction of the whole machine.
export function intensity(g) {
  if (!g) return 0;
  return clamp(g.cpu / 7 + (g.sim ? 0 : 0));
}
export function mood(g) {
  const a = intensity(g);
  return a < 0.06 ? 'resting' : a < 0.3 ? 'steady' : a < 0.7 ? 'busy' : 'straining';
}

// stable identity: an app always has the same face, name and temperament, with no save data at all
export function hashOf(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export const TRAITS = ['diligent', 'dreamy', 'cheerful', 'grumpy', 'curious', 'calm'];
export const traitOf = (key) => TRAITS[hashOf('t' + key) % TRAITS.length];
export const rngOf = (key) => mulberry(hashOf(key));
