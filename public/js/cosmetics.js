// Mix-and-match Atelier cosmetics: 16 visual slots across architecture, paths & lighting,
// flora & gardens, plaza landmarks, and villager fashion. Supports themed collections,
// rare milestone pieces, resource crafting, and live kingdom preview.
import { S, canAfford, pay, toast, rankOf, refreshBonus } from './world.js';
import { t as tr } from './i18n.js';
import './atelier-text.js';

export const COSMETIC_GROUPS = [
  { k: 'arch', slots: ['buildingStyle', 'roof', 'door', 'window'] },
  { k: 'paths', slots: ['road', 'fence', 'bridge', 'lamp'] },
  { k: 'nature', slots: ['tree', 'flower', 'garden'] },
  { k: 'plaza', slots: ['fountain', 'decor', 'statue', 'outfit', 'hair'] },
  { k: 'living', slots: ['companion', 'ambience'] },
];

export const COLLECTIONS = [
  { id: 'cottage', tint: '#e4b89c', items: ['buildingStyle.stucco', 'roof.terracotta', 'door.roseArch', 'flower.tulip', 'garden.herb'] },
  { id: 'komorebi', tint: '#f0c5d1', items: ['buildingStyle.pavilion', 'roof.sakura', 'window.shoji', 'bridge.crimsonBridge', 'tree.sakura', 'hair.topknot'] },
  { id: 'harbor', tint: '#8dc1cb', items: ['buildingStyle.coastal', 'roof.verdigris', 'door.tealCarved', 'window.porthole', 'outfit.sailor'] },
  { id: 'botanist', tint: '#9bc49a', items: ['road.stepping', 'fence.ivyHedge', 'bridge.vineBridge', 'tree.willow', 'flower.bluebell', 'garden.roseGarden'] },
  { id: 'astral', tint: '#b5a8d4', items: ['roof.slate', 'door.moonLattice', 'window.stained', 'lamp.crystalLamp', 'fountain.starBasin', 'statue.obelisk', 'outfit.royal'] },
  { id: 'voyager', tint: '#79b7c4', items: ['roof.archipelago', 'lamp.mirageLantern', 'fountain.aethelBasin', 'statue.guardianStag', 'outfit.explorer'] },
  { id: 'nocturne', tint: '#8e86c9', items: ['ambience.skyLanterns', 'ambience.aurora', 'companion.lanternSprite', 'road.moonstone', 'flower.moonbloom', 'tree.moonwillow', 'outfit.stargazer'] },
  { id: 'meadowfolk', tint: '#e9b86c', items: ['companion.cat', 'companion.ducklings', 'ambience.butterflies', 'flower.cosmos', 'tree.maple', 'outfit.harvest'] },
  { id: 'wayfarer', tint: '#7fb5a0', items: ['companion.parrot', 'companion.turtle', 'companion.foxKit', 'ambience.goldenMotes', 'road.goldDust', 'hair.laurel'] },
  { id: 'pastoralHearth', tint: '#b8d4a0', items: ['companion.cloudLamb', 'companion.starOwl', 'ambience.fireflySymphony', 'garden.crystalGreenhouse'] },
  { id: 'royalGala', tint: '#e8c468', items: ['buildingStyle.gildedPalace', 'roof.celestialDome', 'door.sunburstGate', 'window.roseGlass', 'road.starpath', 'fountain.clockworkFountain', 'ambience.prismVeil'] },
];

const DEFAULT_EQ = {
  buildingStyle: 'default', roof: 'default', door: 'default', window: 'default',
  road: 'default', fence: 'none', bridge: 'none', lamp: 'default',
  tree: 'default', flower: 'default', garden: 'none',
  fountain: 'default', decor: 'none', statue: 'none', outfit: 'default', hair: 'default',
  companion: 'none', ambience: 'none',
};

const mk = (slot, id, opts = {}) => ({ key: `${slot}.${id}`, slot, id, starter: !opts.cost && !opts.req, ...opts });

export const COSMETICS = [
  // Architecture — Building Style
  mk('buildingStyle', 'default', { sw: ['#f2eadc', '#8b6e5b'], shape: 'house' }),
  mk('buildingStyle', 'stucco', { sw: ['#f6dfc4', '#c99370'], cost: { gold: 450, stone: 90 }, col: 'cottage', shape: 'house' }),
  mk('buildingStyle', 'coastal', { sw: ['#dce7ec', '#7198aa'], cost: { gold: 900, wood: 180 }, col: 'harbor', shape: 'house' }),
  mk('buildingStyle', 'manor', { sw: ['#d8d4dc', '#787388'], cost: { gold: 1800, stone: 380 }, req: ['rank', 2], shape: 'house' }),
  mk('buildingStyle', 'pavilion', { sw: ['#f8e8de', '#c96f6b'], cost: { gold: 3200, wood: 480, stone: 240 }, rare: true, col: 'komorebi', req: ['rank', 3], shape: 'pavilion' }),
  mk('buildingStyle', 'gildedPalace', { sw: ['#faf3e4', '#d8a648'], cost: { gold: 12000, stone: 1300, wood: 900 }, rare: true, col: 'royalGala', req: ['celeb', 4], shape: 'house' }),

  // Architecture — Roofs
  mk('roof', 'default', { sw: ['#c87c76', '#859bb1'], shape: 'roof' }),
  mk('roof', 'terracotta', { sw: ['#d48462', '#a85942'], cost: { gold: 280, stone: 60 }, col: 'cottage', shape: 'roof' }),
  mk('roof', 'thatch', { sw: ['#dfc27b', '#a88a4c'], cost: { gold: 340, wood: 90 }, shape: 'roof' }),
  mk('roof', 'verdigris', { sw: ['#7fb5aa', '#4d827a'], cost: { gold: 950, wood: 140, stone: 140 }, col: 'harbor', shape: 'roof' }),
  mk('roof', 'sakura', { sw: ['#e8aab8', '#b86d80'], cost: { gold: 2200, wood: 260 }, rare: true, col: 'komorebi', req: ['met', 2], shape: 'roof' }),
  mk('roof', 'slate', { sw: ['#7d88a8', '#4f5774'], cost: { gold: 2800, stone: 420 }, rare: true, col: 'astral', req: ['rank', 3], shape: 'roof' }),
  mk('roof', 'archipelago', { sw: ['#79c2cb', '#e8d7bd'], cost: { gold: 1900, stone: 200 }, rare: true, col: 'voyager', req: ['adv', 'coralChorus'], shape: 'roof' }),
  mk('roof', 'celestialDome', { sw: ['#4a5b8c', '#efc96a'], cost: { gold: 9800, stone: 1100 }, rare: true, col: 'royalGala', req: ['rank', 4], shape: 'roof' }),

  // Architecture — Doors
  mk('door', 'default', { sw: ['#9e7758', '#684c3a'], shape: 'door' }),
  mk('door', 'brass', { sw: ['#7e5b48', '#d9b566'], cost: { gold: 320, wood: 70 }, shape: 'door' }),
  mk('door', 'tealCarved', { sw: ['#6ea0a6', '#e9dec8'], cost: { gold: 680, wood: 120 }, col: 'harbor', shape: 'door' }),
  mk('door', 'roseArch', { sw: ['#c78d76', '#de7888'], cost: { gold: 1250, wood: 180 }, col: 'cottage', shape: 'door' }),
  mk('door', 'moonLattice', { sw: ['#6b6182', '#e8dca8'], cost: { gold: 2400, wood: 240, stone: 180 }, rare: true, col: 'astral', req: ['met', 3], shape: 'door' }),
  mk('door', 'sunburstGate', { sw: ['#a67848', '#efc96a'], cost: { gold: 7800, wood: 850 }, rare: true, col: 'royalGala', req: ['rank', 4], shape: 'door' }),

  // Architecture — Windows
  mk('window', 'default', { sw: ['#9ab4c6', '#694e42'], shape: 'win' }),
  mk('window', 'flowerbox', { sw: ['#a6c4d4', '#e48394'], cost: { gold: 350, wood: 80 }, shape: 'win' }),
  mk('window', 'porthole', { sw: ['#99cad4', '#d1a85d'], cost: { gold: 780, wood: 110, stone: 70 }, col: 'harbor', shape: 'win' }),
  mk('window', 'shoji', { sw: ['#f8ebcf', '#8c6951'], cost: { gold: 1500, wood: 220 }, col: 'komorebi', shape: 'win' }),
  mk('window', 'stained', { sw: ['#d98ca8', '#8ea8d9'], cost: { gold: 2600, stone: 300 }, rare: true, col: 'astral', req: ['rank', 2], shape: 'win' }),
  mk('window', 'roseGlass', { sw: ['#efc96a', '#de869b'], cost: { gold: 8200, stone: 900 }, rare: true, col: 'royalGala', req: ['met', 6], shape: 'win' }),

  // Paths & Lights — Roads
  mk('road', 'default', { sw: ['#dcc6a0', '#b89b72'], shape: 'road' }),
  mk('road', 'cobble', { sw: ['#d5cfc4', '#9e978e'], cost: { gold: 480, stone: 140 }, shape: 'road' }),
  mk('road', 'brick', { sw: ['#cf957c', '#9c624d'], cost: { gold: 980, stone: 220 }, shape: 'road' }),
  mk('road', 'stepping', { sw: ['#b7bfa8', '#7e9474'], cost: { gold: 1650, stone: 280 }, col: 'botanist', shape: 'road' }),
  mk('road', 'petalLane', { sw: ['#ebd4cf', '#e49bb0'], cost: { gold: 2900, gold2: 0, stone: 240 }, rare: true, req: ['met', 4], shape: 'road' }),

  // Paths & Lights — Fences
  mk('fence', 'none', { sw: ['#98b087', '#7b946d'], shape: 'fence' }),
  mk('fence', 'picket', { sw: ['#f7f1e3', '#d6ccb8'], cost: { gold: 260, wood: 90 }, shape: 'fence' }),
  mk('fence', 'wattle', { sw: ['#b89267', '#866341'], cost: { gold: 420, wood: 140 }, shape: 'fence' }),
  mk('fence', 'stoneWall', { sw: ['#a8a6aa', '#758b6f'], cost: { gold: 1100, stone: 260 }, shape: 'fence' }),
  mk('fence', 'ivyHedge', { sw: ['#6c966a', '#e49ab0'], cost: { gold: 1750, wood: 240 }, col: 'botanist', shape: 'fence' }),
  mk('fence', 'lacquerRail', { sw: ['#bd5a58', '#6a3940'], cost: { gold: 2700, wood: 340 }, rare: true, req: ['rank', 3], shape: 'fence' }),
  mk('fence', 'gildedIron', { sw: ['#4f4858', '#efc96a'], cost: { gold: 6800, stone: 800 }, rare: true, req: ['rank', 4], shape: 'fence' }),

  // Paths & Lights — Pond Bridge
  mk('bridge', 'none', { sw: ['#8fb8c9', '#6e94a8'], shape: 'bridge' }),
  mk('bridge', 'timberBridge', { sw: ['#b38964', '#7a593f'], cost: { gold: 520, wood: 180 }, shape: 'bridge' }),
  mk('bridge', 'stoneBridge', { sw: ['#b8b3bc', '#857f8c'], cost: { gold: 1200, stone: 280 }, shape: 'bridge' }),
  mk('bridge', 'vineBridge', { sw: ['#8e9f76', '#e6a5b6'], cost: { gold: 2100, wood: 260 }, col: 'botanist', req: ['rank', 2], shape: 'bridge' }),
  mk('bridge', 'crimsonBridge', { sw: ['#ca625c', '#e6c27a'], cost: { gold: 3400, wood: 380, stone: 180 }, rare: true, col: 'komorebi', req: ['rank', 3], shape: 'bridge' }),
  mk('bridge', 'jadeArch', { sw: ['#76b89e', '#efc96a'], cost: { gold: 8800, stone: 1050 }, rare: true, req: ['met', 5], shape: 'bridge' }),

  // Paths & Lights — Streetlights
  mk('lamp', 'default', { sw: ['#5a4d5c', '#f5c77e'], shape: 'lamp' }),
  mk('lamp', 'paperGlobe', { sw: ['#f8e6ba', '#9c7858'], cost: { gold: 380, wood: 85 }, shape: 'lamp' }),
  mk('lamp', 'fireflyJar', { sw: ['#b8e89e', '#6e5e4e'], cost: { gold: 920, wood: 140 }, shape: 'lamp' }),
  mk('lamp', 'brassLamp', { sw: ['#ddb76b', '#554958'], cost: { gold: 1850, stone: 190 }, req: ['rank', 2], shape: 'lamp' }),
  mk('lamp', 'crystalLamp', { sw: ['#9fe8e6', '#9a96b4'], cost: { gold: 3100, stone: 340 }, rare: true, col: 'astral', req: ['rank', 4], shape: 'lamp' }),
  mk('lamp', 'mirageLantern', { sw: ['#f6c873', '#b86f49'], cost: { gold: 1800, stone: 180 }, rare: true, col: 'voyager', req: ['adv', 'saffronSpring'], shape: 'lamp' }),
  mk('lamp', 'moonChandelier', { sw: ['#fff0b8', '#c89b44'], cost: { gold: 7400, stone: 750 }, rare: true, req: ['rank', 4], shape: 'lamp' }),

  // Nature — Trees
  mk('tree', 'default', { sw: ['#88ac82', '#648562'], shape: 'tree' }),
  mk('tree', 'willow', { sw: ['#96b88e', '#749674'], cost: { gold: 640, wood: 140 }, col: 'botanist', shape: 'tree' }),
  mk('tree', 'ginkgo', { sw: ['#e6c46c', '#c29944'], cost: { gold: 1280, wood: 200 }, shape: 'tree' }),
  mk('tree', 'silverBirch', { sw: ['#d8e2c4', '#ece8de'], cost: { gold: 1550, wood: 220 }, shape: 'tree' }),
  mk('tree', 'cypress', { sw: ['#5c7e68', '#415c4c'], cost: { gold: 1950, wood: 260 }, req: ['rank', 2], shape: 'tree' }),
  mk('tree', 'sakura', { sw: ['#efb6c4', '#d48296'], cost: { gold: 3300, wood: 320 }, rare: true, col: 'komorebi', req: ['met', 3], shape: 'tree' }),

  // Nature — Flowers
  mk('flower', 'default', { sw: ['#e492a6', '#e6c56f'], shape: 'flower' }),
  mk('flower', 'lavender', { sw: ['#aa92ce', '#79679e'], cost: { gold: 160, wood: 30 }, shape: 'flower' }),
  mk('flower', 'tulip', { sw: ['#e47f78', '#f0c46c'], cost: { gold: 240, wood: 40 }, col: 'cottage', shape: 'flower' }),
  mk('flower', 'poppy', { sw: ['#d9665c', '#584852'], cost: { gold: 320, wood: 45 }, shape: 'flower' }),
  mk('flower', 'bluebell', { sw: ['#8bb8e0', '#5e88b5'], cost: { gold: 460, wood: 60 }, col: 'botanist', shape: 'flower' }),
  mk('flower', 'sunflower', { sw: ['#ebb84c', '#7a523c'], cost: { gold: 640, wood: 85 }, shape: 'flower' }),
  mk('flower', 'rose', { sw: ['#d97488', '#688c65'], cost: { gold: 980, wood: 120 }, req: ['rank', 1], shape: 'flower' }),
  mk('flower', 'lotus', { sw: ['#f0aec0', '#7ca882'], cost: { gold: 1850, wood: 150 }, rare: true, req: ['met', 2], shape: 'flower' }),

  // Nature — Courtyard Gardens
  mk('garden', 'none', { sw: ['#9ab38a', '#7c966e'], shape: 'garden' }),
  mk('garden', 'herb', { sw: ['#86ab79', '#b8946e'], cost: { gold: 420, wood: 100 }, col: 'cottage', shape: 'garden' }),
  mk('garden', 'sunflowerPlot', { sw: ['#e7ba58', '#849e6b'], cost: { gold: 950, wood: 160 }, shape: 'garden' }),
  mk('garden', 'zen', { sw: ['#dad6cb', '#7d9e77'], cost: { gold: 1600, wood: 120, stone: 220 }, req: ['rank', 2], shape: 'garden' }),
  mk('garden', 'roseGarden', { sw: ['#de7b92', '#688e66'], cost: { gold: 2500, wood: 240, stone: 140 }, rare: true, col: 'botanist', req: ['rank', 3], shape: 'garden' }),
  mk('garden', 'crystalGreenhouse', { sw: ['#8ee4dc', '#7da879'], cost: { gold: 6800, wood: 650, stone: 650 }, rare: true, col: 'pastoralHearth', req: ['farm', 2], shape: 'garden' }),

  // Plaza & Folk — Fountains
  mk('fountain', 'default', { sw: ['#999aa8', '#c66f68'], shape: 'fountain' }),
  mk('fountain', 'birdbath', { sw: ['#b8b6be', '#8bc2cf'], cost: { gold: 390, stone: 95 }, shape: 'fountain' }),
  mk('fountain', 'lotusFountain', { sw: ['#8dc3cf', '#eaa6ba'], cost: { gold: 1350, stone: 240 }, req: ['rank', 2], shape: 'fountain' }),
  mk('fountain', 'lionFountain', { sw: ['#e0c27d', '#c8c4cc'], cost: { gold: 2600, stone: 380 }, rare: true, req: ['rank', 3], shape: 'fountain' }),
  mk('fountain', 'starBasin', { sw: ['#82dedb', '#766b94'], cost: { gold: 4200, stone: 520 }, rare: true, col: 'astral', req: ['rank', 4], shape: 'fountain' }),
  mk('fountain', 'aethelBasin', { sw: ['#8ee4e0', '#e8c474'], cost: { gold: 3200, stone: 380 }, rare: true, col: 'voyager', req: ['adv', 'aethelSeed'], shape: 'fountain' }),
  mk('fountain', 'clockworkFountain', { sw: ['#efc96a', '#7fd8e0'], cost: { gold: 13500, stone: 1400 }, rare: true, col: 'royalGala', req: ['rank', 5], shape: 'fountain' }),

  // Plaza & Folk — Courtyard Decor & Furniture
  mk('decor', 'none', { sw: ['#b0a496', '#8d8072'], shape: 'decor' }),
  mk('decor', 'benches', { sw: ['#b2845e', '#d97668'], cost: { gold: 290, wood: 90 }, shape: 'decor' }),
  mk('decor', 'teaTables', { sw: ['#f6ede0', '#96b494'], cost: { gold: 680, wood: 140 }, shape: 'decor' }),
  mk('decor', 'bunting', { sw: ['#e6887d', '#7eb4c8'], cost: { gold: 980, wood: 150 }, shape: 'decor' }),
  mk('decor', 'chimes', { sw: ['#9eb88c', '#d8a65c'], cost: { gold: 1420, wood: 180 }, req: ['met', 2], shape: 'decor' }),
  mk('decor', 'stoneLanterns', { sw: ['#a6a4ae', '#f5cb7f'], cost: { gold: 1950, stone: 280 }, req: ['rank', 2], shape: 'decor' }),
  mk('decor', 'gazebo', { sw: ['#ebd6be', '#7b9fa6'], cost: { gold: 3800, wood: 480, stone: 220 }, rare: true, req: ['rank', 4], shape: 'decor' }),

  // Plaza & Folk — Statues
  mk('statue', 'none', { sw: ['#a4a2ac', '#83818b'], shape: 'statue' }),
  mk('statue', 'owlStatue', { sw: ['#a6a4ae', '#7d9973'], cost: { gold: 520, stone: 130 }, shape: 'statue' }),
  mk('statue', 'catStatue', { sw: ['#c2bdb8', '#e5a496'], cost: { gold: 880, stone: 190 }, shape: 'statue' }),
  mk('statue', 'sundial', { sw: ['#dcb86a', '#a8a4ae'], cost: { gold: 1450, stone: 240 }, req: ['rank', 2], shape: 'statue' }),
  mk('statue', 'heraldStatue', { sw: ['#dad6de', '#ebd394'], cost: { gold: 2750, stone: 380 }, rare: true, req: ['met', 4], shape: 'statue' }),
  mk('statue', 'obelisk', { sw: ['#9aeae8', '#68627d'], cost: { gold: 3900, stone: 520 }, rare: true, col: 'astral', req: ['rank', 4], shape: 'statue' }),
  mk('statue', 'guardianStag', { sw: ['#7da582', '#f0b8c8'], cost: { gold: 1950, wood: 220, stone: 180 }, rare: true, col: 'voyager', req: ['adv', 'elderSprout'], shape: 'statue' }),

  // Plaza & Folk — Villager Outfits
  mk('outfit', 'default', { sw: ['#7da8a2', '#e8d8c2'], shape: 'outfit' }),
  mk('outfit', 'artisan', { sw: ['#c9876b', '#f2e4ce'], cost: { gold: 340, wood: 60 }, shape: 'outfit' }),
  mk('outfit', 'festival', { sw: ['#d97686', '#eec56c'], cost: { gold: 820, wood: 90 }, shape: 'outfit' }),
  mk('outfit', 'sailor', { sw: ['#5e83a8', '#f5efe2'], cost: { gold: 1180, wood: 110 }, col: 'harbor', shape: 'outfit' }),
  mk('outfit', 'scholar', { sw: ['#7f73a6', '#d8c8a2'], cost: { gold: 1900, stone: 140 }, req: ['rank', 2], shape: 'outfit' }),
  mk('outfit', 'royal', { sw: ['#5f8c96', '#e6c166'], cost: { gold: 3400, stone: 200 }, rare: true, col: 'astral', req: ['rank', 4], shape: 'outfit' }),
  mk('outfit', 'explorer', { sw: ['#6c9d89', '#dfb36a'], cost: { gold: 1450, wood: 120 }, rare: true, col: 'voyager', req: ['adv', 'any'], shape: 'outfit' }),

  // Plaza & Folk — Villager Hairstyles
  mk('hair', 'default', { sw: ['#7a5646', '#c69e74'], shape: 'hair' }),
  mk('hair', 'braids', { sw: ['#8a5d47', '#df7f90'], cost: { gold: 240 }, shape: 'hair' }),
  mk('hair', 'bobCurls', { sw: ['#6b483a', '#d8ae6e'], cost: { gold: 420 }, shape: 'hair' }),
  mk('hair', 'topknot', { sw: ['#4a3e4c', '#e6989e'], cost: { gold: 880 }, col: 'komorebi', shape: 'hair' }),
  mk('hair', 'hats', { sw: ['#d8b97c', '#7ca49e'], cost: { gold: 1250 }, shape: 'hair' }),
  mk('hair', 'flowerCrown', { sw: ['#e492a6', '#a8d19e'], cost: { gold: 2100 }, rare: true, req: ['met', 2], shape: 'hair' }),

  // Extra roads, flowers, trees, outfits and hair, many earned on the road or from the people who visit
  mk('road', 'mosaic', { sw: ['#e7c9a4', '#6aa6b0'], cost: { gold: 2100, stone: 300 }, req: ['rank', 2], shape: 'road' }),
  mk('road', 'moonstone', { sw: ['#cfd8ef', '#8ea6d8'], cost: { gold: 2600, stone: 260 }, rare: true, col: 'nocturne', req: ['adv', 'moleBazaar'], shape: 'road' }),
  mk('road', 'goldDust', { sw: ['#efd6a0', '#d1a05a'], cost: { gold: 1500, stone: 120 }, rare: true, col: 'wayfarer', req: ['adv', 'any'], shape: 'road' }),
  mk('road', 'starpath', { sw: ['#7e89b8', '#f5da88'], cost: { gold: 11000, stone: 1200 }, rare: true, col: 'royalGala', req: ['rank', 5], shape: 'road' }),
  mk('flower', 'cosmos', { sw: ['#f2a6c4', '#f6d36a'], cost: { gold: 380, wood: 50 }, col: 'meadowfolk', shape: 'flower' }),
  mk('flower', 'iris', { sw: ['#8a7cd4', '#f0d070'], cost: { gold: 720, wood: 80 }, shape: 'flower' }),
  mk('flower', 'marigold', { sw: ['#f0a23a', '#c4562c'], cost: { gold: 900, wood: 90 }, rare: true, req: ['adv', 'emberBell'], shape: 'flower' }),
  mk('flower', 'moonbloom', { sw: ['#dfe9ff', '#8ea6e8'], cost: { gold: 1900, wood: 160 }, rare: true, col: 'nocturne', req: ['adv', 'prismHeart'], shape: 'flower' }),
  mk('tree', 'maple', { sw: ['#d6623e', '#b04a2c'], cost: { gold: 1400, wood: 200 }, col: 'meadowfolk', shape: 'tree' }),
  mk('tree', 'jacaranda', { sw: ['#b79ae0', '#8a72c0'], cost: { gold: 2300, wood: 250 }, req: ['rank', 2], shape: 'tree' }),
  mk('tree', 'plum', { sw: ['#f6dde2', '#c98ea2'], cost: { gold: 1700, wood: 230 }, col: 'komorebi', shape: 'tree' }),
  mk('tree', 'wisteria', { sw: ['#c6aee8', '#8c74c0'], cost: { gold: 2100, wood: 260 }, req: ['rank', 1], shape: 'tree' }),
  mk('garden', 'bloomArbor', { sw: ['#f4bccb', '#86ad7c'], cost: { gold: 3600, wood: 320, stone: 120 }, rare: true, col: 'komorebi', req: ['rank', 2], shape: 'garden' }),
  mk('tree', 'moonwillow', { sw: ['#a8d8e8', '#e8f2ff'], cost: { gold: 3000, wood: 300 }, rare: true, col: 'nocturne', req: ['adv', 'cloudHarbor'], shape: 'tree' }),
  mk('outfit', 'harvest', { sw: ['#e0b04e', '#7fa06a'], cost: { gold: 760, wood: 80 }, col: 'meadowfolk', shape: 'outfit' }),
  mk('outfit', 'stargazer', { sw: ['#3f3a78', '#f4d878'], cost: { gold: 2400, stone: 160 }, rare: true, col: 'nocturne', req: ['met', 5], shape: 'outfit' }),
  mk('outfit', 'guildLivery', { sw: ['#b8604e', '#f0d890'], cost: { gold: 2000, wood: 160 }, rare: true, req: ['prof', 4], shape: 'outfit' }),
  mk('hair', 'laurel', { sw: ['#6f9a5c', '#e6c166'], cost: { gold: 1500 }, rare: true, col: 'wayfarer', req: ['adv', 'bakersGuild'], shape: 'hair' }),
  mk('hair', 'starPins', { sw: ['#3e3040', '#f4d878'], cost: { gold: 1900 }, rare: true, req: ['met', 6], shape: 'hair' }),

  // Living World: companions that keep the kingdom company
  mk('companion', 'none', { sw: ['#d9d2c6', '#b8aea0'], shape: 'companion' }),
  mk('companion', 'cat', { sw: ['#f0d9b8', '#d98f54'], cost: { gold: 420 }, col: 'meadowfolk', shape: 'companion' }),
  mk('companion', 'ducklings', { sw: ['#f6e08a', '#f2a65a'], cost: { gold: 780, wood: 60 }, col: 'meadowfolk', shape: 'companion' }),
  mk('companion', 'paperCrane', { sw: ['#fff5ec', '#e8b0b8'], cost: { gold: 900 }, req: ['met', 3], shape: 'companion' }),
  mk('companion', 'mossling', { sw: ['#a9a4ab', '#8fbf7a'], cost: { gold: 1200, stone: 60 }, req: ['adv', 'mossCrown'], shape: 'companion' }),
  mk('companion', 'parrot', { sw: ['#e8564c', '#3d9fc4'], cost: { gold: 1300 }, rare: true, col: 'wayfarer', req: ['adv', 'barnabyTruce'], shape: 'companion' }),
  mk('companion', 'foxKit', { sw: ['#e58f5a', '#f6c873'], cost: { gold: 1500 }, rare: true, col: 'wayfarer', req: ['adv', 'foxLantern'], shape: 'companion' }),
  mk('companion', 'raven', { sw: ['#3e3a52', '#6b78b8'], cost: { gold: 1600 }, rare: true, req: ['prof', 6], shape: 'companion' }),
  mk('companion', 'turtle', { sw: ['#7fa889', '#e8c88a'], cost: { gold: 1800 }, rare: true, col: 'wayfarer', req: ['adv', 'coralChorus'], shape: 'companion' }),
  mk('companion', 'lanternSprite', { sw: ['#fff3d0', '#f6c873'], cost: { gold: 2200, stone: 100 }, rare: true, col: 'nocturne', req: ['met', 4], shape: 'companion' }),
  mk('companion', 'cloudLamb', { sw: ['#fffaf2', '#e49bb0'], cost: { gold: 2400, wood: 180 }, col: 'pastoralHearth', req: ['farm', 1], shape: 'companion' }),
  mk('companion', 'starOwl', { sw: ['#e8dcc8', '#8e86c9'], cost: { gold: 5200, stone: 380 }, rare: true, col: 'pastoralHearth', req: ['rank', 4], shape: 'companion' }),

  // Living World: ambience, the way the air itself feels
  mk('ambience', 'none', { sw: ['#e6e0d6', '#c8d6e0'], shape: 'ambience' }),
  mk('ambience', 'petals', { sw: ['#f4bac6', '#fbe3e6'], cost: { gold: 700, wood: 80 }, col: 'komorebi', shape: 'ambience' }),
  mk('ambience', 'butterflies', { sw: ['#f4b25a', '#9ac4ef'], cost: { gold: 900, wood: 100 }, col: 'meadowfolk', shape: 'ambience' }),
  mk('ambience', 'goldenMotes', { sw: ['#ffe29a', '#f6c873'], cost: { gold: 1500 }, rare: true, col: 'wayfarer', req: ['adv', 'brassSundial'], shape: 'ambience' }),
  mk('ambience', 'skyLanterns', { sw: ['#ffe2a0', '#f5a85a'], cost: { gold: 1800 }, rare: true, col: 'nocturne', req: ['adv', 'lanternWalk'], shape: 'ambience' }),
  mk('ambience', 'starfall', { sw: ['#fffbe8', '#8ea6d8'], cost: { gold: 2400 }, rare: true, req: ['adv', 'starMosaic'], shape: 'ambience' }),
  mk('ambience', 'aurora', { sw: ['#7be8c0', '#a98bf0'], cost: { gold: 2600 }, rare: true, col: 'nocturne', req: ['adv', 'skyAlmanac'], shape: 'ambience' }),
  mk('ambience', 'fireflySymphony', { sw: ['#ffe88a', '#7fe0b8'], cost: { gold: 3800, wood: 220 }, col: 'pastoralHearth', shape: 'ambience' }),
  mk('ambience', 'prismVeil', { sw: ['#f5b8d0', '#92d8e8'], cost: { gold: 8500, stone: 550 }, rare: true, col: 'royalGala', req: ['celeb', 2], shape: 'ambience' }),
];

const BY_KEY = Object.fromEntries(COSMETICS.map((c) => [c.key, c]));
let changeHook = () => {};
export const setCosmeticsHook = (fn) => { changeHook = fn || (() => {}); };
export const bySlot = (slot) => COSMETICS.filter((c) => c.slot === slot);
export const itemOf = (key) => BY_KEY[key] || null;

// Active live preview while browsing the Atelier
let preview = null; // { slot, id }
export const previewState = () => preview;
export function setPreview(slot, id) {
  if (preview && preview.slot === slot && preview.id === id) preview = null;
  else preview = { slot, id };
  changeHook(slot, id, true);
}
export function clearPreview() {
  if (!preview) return;
  const old = preview;
  preview = null;
  changeHook(old.slot, old.id, false);
}

function store() {
  S.cosmetics ||= { owned: {}, eq: {} };
  S.cosmetics.owned ||= {};
  S.cosmetics.eq ||= {};
  return S.cosmetics;
}

export function equipped(slot) {
  if (preview && preview.slot === slot) return preview.id;
  return store().eq[slot] || DEFAULT_EQ[slot] || 'default';
}

export function isOwned(key) {
  const it = BY_KEY[key];
  if (!it) return false;
  if (it.starter) return true;
  return !!store().owned[key];
}

export function reqMet(req) {
  if (!req) return true;
  const [kind, val] = req;
  if (kind === 'rank') return (S.rank ?? rankOf()) >= val;
  if (kind === 'met') return Object.values(S.guests || {}).filter((g) => g?.met).length >= val;
  if (kind === 'prof') return Object.keys(S.profSeen || {}).length >= val;
  if (kind === 'locs') return Object.values(S.locs || {}).filter(Boolean).length >= val;
  if (kind === 'seen') return Object.keys(S.seen || {}).length >= val;
  if (kind === 'farm') return (S.farm?.barn || 0) >= val;
  if (kind === 'celeb') return Object.keys(S.celeb?.counts || {}).filter((k) => S.celeb.counts[k] > 0).length >= val;
  if (kind === 'adv') {
    const discs = S.adv?.discoveries || {};
    return val === 'any' ? Object.keys(discs).length >= 1 || (S.adv?.completed || 0) >= 1 : !!discs[val];
  }
  return true;
}

export function reqLabel(req) {
  if (!req) return '';
  const [kind, val] = req;
  if (kind === 'adv') return val === 'any' ? tr('cos.req.adv') : `${tr('cos.req.adv')}: ${tr('adv.disc.' + val)}`;
  return tr('cos.req.' + kind, { n: val, rank: tr('rank.' + val) });
}

export function canBuy(key) {
  const it = BY_KEY[key];
  if (!it || isOwned(key) || !reqMet(it.req)) return false;
  return !it.cost || canAfford(it.cost);
}

export function equipCosmetic(slot, id) {
  const key = `${slot}.${id}`;
  if (!isOwned(key)) return false;
  store().eq[slot] = id;
  if (preview && preview.slot === slot) preview = null;
  changeHook(slot, id, false);
  return true;
}

export function buyCosmetic(key) {
  const it = BY_KEY[key];
  if (!it || isOwned(key) || !reqMet(it.req)) return false;
  if (it.cost && !canAfford(it.cost)) return false;
  // sets that were already complete before this purchase are remembered quietly, so only a set finished now is celebrated
  { const done0 = (store().sets ||= {}); for (const col of COLLECTIONS) if (collectionProgress(col).done) done0[col.id] = 1; }
  if (it.cost) pay(it.cost);
  store().owned[key] = 1;
  store().eq[it.slot] = it.id;
  if (preview && preview.slot === it.slot) preview = null;
  toast(tr('cos.unlocked', { name: tr('cos.' + key) }), 'win', tr('cos.equippedNote'));
  // finishing a set is a small moment of its own, remembered so it is celebrated only once
  const sets = (store().sets ||= {});
  for (const col of COLLECTIONS) if (!sets[col.id] && collectionProgress(col).done) { sets[col.id] = 1; refreshBonus?.(); setTimeout(() => toast(tr('cos.setDone', { name: tr('cos.col.' + col.id) }), 'win', tr('cos.setDone.sub')), 1800); }
  changeHook(it.slot, it.id, false);
  return true;
}

export function equipCollection(colId) {
  const col = COLLECTIONS.find((c) => c.id === colId);
  if (!col || !collectionProgress(col).done) return false;
  clearPreview();
  for (const k of col.items) {
    const it = itemOf(k);
    if (it && isOwned(k)) store().eq[it.slot] = it.id;
  }
  changeHook('set', colId, false);
  toast(tr('cos.colEquipped', { name: tr('cos.col.' + col.id) }), 'win');
  return true;
}

export function previewCollection(colId) {
  const col = COLLECTIONS.find((c) => c.id === colId);
  if (!col) return false;
  const first = itemOf(col.items[0]);
  if (first) setPreview(first.slot, first.id);
  return true;
}

export function completedCollectionCount() {
  return COLLECTIONS.filter((col) => collectionProgress(col).done).length;
}

export function collectionProgress(col) {
  const have = col.items.filter((k) => isOwned(k)).length;
  return { have, total: col.items.length, done: have >= col.items.length };
}

export function ownedCount() {
  return COSMETICS.filter((c) => !c.starter && isOwned(c.key)).length;
}
export function totalUnlockableCount() {
  return COSMETICS.filter((c) => !c.starter).length;
}

// each companion and each kind of ambience gets its own little portrait in the Atelier
const K = '#594754';
const LIVING_THUMBS = {
  'companion.none': `<path d="M8 26H24" stroke="#b8aea0" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="15" r="6" fill="none" stroke="#b8aea0" stroke-width="1.6" stroke-dasharray="2.4 2.4"/>`,
  'companion.cat': `<ellipse cx="14" cy="21" rx="8.5" ry="5.4" fill="#f0d9b8" stroke="${K}" stroke-width="1.3"/><ellipse cx="11" cy="20" rx="3.4" ry="2.4" fill="#d98f54"/><circle cx="23" cy="14.5" r="5" fill="#f0d9b8" stroke="${K}" stroke-width="1.3"/><path d="M19.5 11L20 6L23.5 10ZM23.5 10L27 6.5L27.6 12Z" fill="#d98f54" stroke="${K}" stroke-width="1"/><circle cx="24.5" cy="14" r="1" fill="${K}"/><path d="M5.5 20Q1.5 16 4.5 11" fill="none" stroke="#f0d9b8" stroke-width="2.6" stroke-linecap="round"/>`,
  'companion.ducklings': `<ellipse cx="22" cy="21" rx="7" ry="5" fill="#fbf4e4" stroke="${K}" stroke-width="1.2"/><circle cx="27" cy="14.5" r="3.6" fill="#fbf4e4" stroke="${K}" stroke-width="1.2"/><path d="M29.6 15L32 15.8L29.6 16.6Z" fill="#f2a65a"/><circle cx="9" cy="24" r="3.4" fill="#f6e08a" stroke="${K}" stroke-width="1"/><circle cx="12" cy="21.4" r="2" fill="#f6e08a" stroke="${K}" stroke-width="1"/><circle cx="4.5" cy="25" r="2.4" fill="#f4d97a" stroke="${K}" stroke-width="1"/>`,
  'companion.foxKit': `<path d="M7 22Q0 20 3 13Q8 16 9 19Z" fill="#e58f5a" stroke="${K}" stroke-width="1.1"/><circle cx="3.6" cy="14.4" r="1.9" fill="#fff3e4"/><ellipse cx="14" cy="21" rx="7.4" ry="5" fill="#e58f5a" stroke="${K}" stroke-width="1.3"/><circle cx="22.5" cy="14.5" r="5" fill="#e58f5a" stroke="${K}" stroke-width="1.3"/><path d="M19 11L19.6 5.5L23 10ZM23 10L27 5.5L27.4 11.4Z" fill="#e58f5a" stroke="${K}" stroke-width="1"/><path d="M23.4 16.6L26.5 15.6L25.4 18.4Z" fill="#fff3e4"/><circle cx="24" cy="13.6" r="1" fill="${K}"/><rect x="1.5" y="7.5" width="3.6" height="4.4" rx="1.2" fill="#f6c873" stroke="${K}" stroke-width=".9"/>`,
  'companion.parrot': `<path d="M12 22Q9 27 6.5 30" fill="none" stroke="#3d7fb0" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="14.5" cy="17" rx="5.2" ry="8" fill="#e8564c" stroke="${K}" stroke-width="1.3"/><path d="M11 12Q6 18 10 24Q15 20 14 13Z" fill="#3d9fc4"/><circle cx="18" cy="8" r="4.2" fill="#e8564c" stroke="${K}" stroke-width="1.3"/><circle cx="19" cy="7.4" r="1.7" fill="#fff6ec"/><circle cx="19.4" cy="7.4" r=".9" fill="${K}"/><path d="M21.4 6.6Q26 7 24 11.6Q22.4 9.6 21.4 9.6Z" fill="#f4efe4" stroke="${K}" stroke-width="1"/>`,
  'companion.mossling': `<path d="M6 25Q4 12 14 10Q24 8 26 18Q27 24 26 25Z" fill="#a9a4ab" stroke="${K}" stroke-width="1.3"/><ellipse cx="14" cy="11" rx="8" ry="2.4" fill="#8fbf7a"/><path d="M13 10Q14 5 17 3.5" stroke="#6f9a5c" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse cx="18.4" cy="3.6" rx="3" ry="1.5" fill="#a8d19e" transform="rotate(-25 18.4 3.6)"/><circle cx="12" cy="19" r="1.3" fill="${K}"/><circle cx="19" cy="18.6" r="1.3" fill="${K}"/>`,
  'companion.lanternSprite': `<circle cx="16" cy="16" r="13" fill="#ffe29a" opacity=".35"/><rect x="9.5" y="7" width="13" height="18" rx="5" fill="#fff3d0" stroke="${K}" stroke-width="1.3"/><path d="M12.5 7.4Q10 16 12.5 24.6M19.5 7.4Q22 16 19.5 24.6M9.7 16H22.3" stroke="#d9a050" stroke-width="1" fill="none"/><rect x="12" y="5" width="8" height="2.4" rx="1" fill="#f6c873"/><circle cx="13.4" cy="15" r="1" fill="${K}"/><circle cx="18.6" cy="15" r="1" fill="${K}"/>`,
  'companion.turtle': `<path d="M6 26Q4 14 16 13Q28 14 26 26Z" fill="#7fa889" stroke="${K}" stroke-width="1.3"/><path d="M11 25L11.6 18L16 16L20.4 18L21 25ZM11.6 18L16 21L20.4 18" fill="none" stroke="#4f7a63" stroke-width="1.2"/><path d="M5 26.5H27" stroke="#e8c88a" stroke-width="2.2" stroke-linecap="round"/><circle cx="28" cy="20" r="3.2" fill="#8fbf9a" stroke="${K}" stroke-width="1.2"/><circle cx="29" cy="19.4" r=".9" fill="${K}"/>`,
  'companion.raven': `<ellipse cx="14" cy="18" rx="6" ry="8" fill="#3e3a52" stroke="${K}" stroke-width="1.2" transform="rotate(-25 14 18)"/><path d="M9 22Q4 24 2 29" fill="none" stroke="#3e3a52" stroke-width="3" stroke-linecap="round"/><circle cx="21" cy="10" r="4" fill="#3e3a52" stroke="${K}" stroke-width="1.2"/><path d="M24.4 9.4L30 11L24.4 12.6Z" fill="#2a2638"/><circle cx="21.6" cy="9.2" r="1" fill="#f6e4a0"/><path d="M10 17Q13 14 15 19" stroke="#6b78b8" stroke-width="1.6" fill="none"/>`,
  'companion.paperCrane': `<path d="M4 20L16 24L28 19L16 16Z" fill="#fff5ec" stroke="#d99aa8" stroke-width="1.2"/><path d="M12 19L8 6L18 17Z" fill="#f4c4cc" stroke="#d99aa8" stroke-width="1.1"/><path d="M17 17L23 6L22 18Z" fill="#fbe0e4" stroke="#d99aa8" stroke-width="1.1"/><path d="M27 19L31 15L28 21Z" fill="#fff5ec" stroke="#d99aa8" stroke-width="1"/><circle cx="30.6" cy="15.4" r=".9" fill="#e8566c"/>`,
  'ambience.none': `<path d="M7 21Q4 21 4 18Q4 15 8 15Q9 10 15 10Q21 10 22 15Q27 15 27 19Q27 21 24 21Z" fill="none" stroke="#b8c4d0" stroke-width="1.6" stroke-linejoin="round"/>`,
  'ambience.petals': `<g fill="#f4bac6" stroke="#d98aa0" stroke-width=".8"><ellipse cx="9" cy="9" rx="3.4" ry="2" transform="rotate(30 9 9)"/><ellipse cx="22" cy="12" rx="3.4" ry="2" transform="rotate(-40 22 12)"/><ellipse cx="14" cy="21" rx="3.4" ry="2" transform="rotate(70 14 21)"/><ellipse cx="25" cy="25" rx="3" ry="1.8" transform="rotate(10 25 25)"/><ellipse cx="6" cy="26" rx="2.8" ry="1.7" transform="rotate(-20 6 26)"/></g><ellipse cx="18" cy="5" rx="2.6" ry="1.5" fill="#fbe3e6" transform="rotate(50 18 5)"/>`,
  'ambience.butterflies': `<g><path d="M11 14Q4 6 5 14Q6 21 11 17Z" fill="#f4b25a" stroke="${K}" stroke-width="1"/><path d="M11 14Q18 6 17 14Q16 21 11 17Z" fill="#f6d27a" stroke="${K}" stroke-width="1"/><rect x="10.4" y="11" width="1.4" height="9" rx=".7" fill="${K}"/></g><g transform="translate(10 8) scale(.7)"><path d="M11 14Q4 6 5 14Q6 21 11 17Z" fill="#9ac4ef" stroke="${K}" stroke-width="1.2"/><path d="M11 14Q18 6 17 14Q16 21 11 17Z" fill="#b9a0e8" stroke="${K}" stroke-width="1.2"/><rect x="10.4" y="11" width="1.4" height="9" rx=".7" fill="${K}"/></g>`,
  'ambience.goldenMotes': `<circle cx="16" cy="16" r="13" fill="#ffe29a" opacity=".25"/><g fill="#ffd36a"><circle cx="9" cy="10" r="1.8"/><circle cx="21" cy="8" r="1.3"/><circle cx="15" cy="17" r="2.2"/><circle cx="24" cy="21" r="1.6"/><circle cx="8" cy="24" r="1.2"/><circle cx="20" cy="26" r="1"/></g><path d="M15 12.4V13.6M15 20.4V21.6M12.4 17H13.6M16.4 17H17.6" stroke="#fff2c0" stroke-width="1" stroke-linecap="round"/>`,
  'ambience.skyLanterns': `<rect x="3" y="4" width="26" height="24" rx="5" fill="#3a3568" opacity=".55"/><g stroke="#594754" stroke-width=".9"><rect x="7" y="14" width="7" height="9" rx="2.4" fill="#ffe2a0"/><rect x="19" y="7" width="6" height="8" rx="2.2" fill="#ffd48a"/><rect x="16" y="19" width="5" height="7" rx="2" fill="#ffe9b8"/></g><circle cx="10.5" cy="18.5" r="5.5" fill="#ffcf80" opacity=".3"/><circle cx="22" cy="11" r="5" fill="#ffcf80" opacity=".3"/>`,
  'ambience.aurora': `<rect x="3" y="4" width="26" height="24" rx="5" fill="#2e2a5e" opacity=".6"/><path d="M4 22Q10 8 16 16T28 8V16Q22 24 16 22T4 28Z" fill="#7be8c0" opacity=".7"/><path d="M4 16Q10 4 16 11T28 5V10Q22 18 16 15T4 22Z" fill="#a98bf0" opacity=".6"/>`,
  'ambience.starfall': `<rect x="3" y="4" width="26" height="24" rx="5" fill="#2e2a5e" opacity=".6"/><path d="M6 6L24 20" stroke="#fffbe8" stroke-width="2" stroke-linecap="round"/><path d="M6 6L16 13" stroke="#fffbe8" stroke-width="3.4" stroke-linecap="round" opacity=".35"/><path d="M24 20L25.4 17.4L27.6 20L25.4 22.4Z" fill="#fff2c0"/><circle cx="22" cy="7" r="1" fill="#fffbe8"/><circle cx="9" cy="23" r=".9" fill="#fffbe8"/><circle cx="14" cy="26" r=".7" fill="#fffbe8"/>`,
  'companion.cloudLamb': `<circle cx="12" cy="18" r="6" fill="#fffaf2" stroke="${K}" stroke-width="1.2"/><circle cx="18" cy="17" r="6.5" fill="#fffaf2" stroke="${K}" stroke-width="1.2"/><circle cx="24" cy="15" r="4" fill="#f0d9c8" stroke="${K}" stroke-width="1.2"/><circle cx="25" cy="14.5" r=".9" fill="${K}"/><path d="M10 23V28M20 23V28" stroke="#6b564a" stroke-width="1.8" stroke-linecap="round"/><circle cx="20" cy="12" r="2" fill="#e49bb0"/>`,
  'companion.starOwl': `<ellipse cx="16" cy="18" rx="6.5" ry="8" fill="#e8dcc8" stroke="${K}" stroke-width="1.2"/><circle cx="16" cy="11" r="5" fill="#e8dcc8" stroke="${K}" stroke-width="1.2"/><circle cx="14" cy="11" r="1.4" fill="#f5d878"/><circle cx="18" cy="11" r="1.4" fill="#f5d878"/><path d="M10 15Q16 20 22 15" fill="none" stroke="#8e86c9" stroke-width="1.6"/>`,
  'ambience.fireflySymphony': `<rect x="3" y="4" width="26" height="24" rx="5" fill="#2d4248" opacity=".55"/><circle cx="9" cy="12" r="2.2" fill="#ffe88a"/><circle cx="18" cy="9" r="1.8" fill="#7fe0b8"/><circle cx="22" cy="18" r="2.4" fill="#ffe88a"/><circle cx="12" cy="22" r="1.6" fill="#7fe0b8"/>`,
  'ambience.prismVeil': `<rect x="3" y="4" width="26" height="24" rx="5" fill="#f7eef4" opacity=".8"/><path d="M4 22Q16 8 28 20" fill="none" stroke="#f5b8d0" stroke-width="3"/><path d="M4 18Q16 5 28 16" fill="none" stroke="#92d8e8" stroke-width="2.5"/><path d="M4 14Q16 2 28 12" fill="none" stroke="#ffe498" stroke-width="2"/>`,
};

// Inline illustrated SVG miniature so every item in the Atelier looks handcrafted
export function renderCosmeticThumb(it) {
  const [a, b] = it.sw || ['#d9c8b4', '#8e7c74'];
  if (LIVING_THUMBS[it.key]) return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">${LIVING_THUMBS[it.key]}</svg>`;
  const shapes = {
    house: `<path d="M5 17H27V29H5Z" fill="${a}" stroke="#594754" stroke-width="1.4"/><path d="M3 17L16 7L29 17Z" fill="${b}" stroke="#594754" stroke-width="1.4"/><rect x="13" y="21" width="6" height="8" rx="2.5" fill="${b}"/>`,
    pavilion: `<path d="M6 17H26V29H6Z" fill="${a}" stroke="#594754" stroke-width="1.4"/><path d="M2 18Q16 9 30 18Q16 14 2 18Z" fill="${b}" stroke="#594754" stroke-width="1.4"/><path d="M7 11Q16 5 25 11Z" fill="${b}" stroke="#594754" stroke-width="1.2"/><rect x="13" y="21" width="6" height="8" rx="1" fill="#594754"/>`,
    roof: `<path d="M3 22L16 8L29 22Z" fill="${a}" stroke="#594754" stroke-width="1.4"/><path d="M6 22Q16 18 26 22" fill="none" stroke="${b}" stroke-width="2.2"/>`,
    door: `<rect x="7" y="4" width="18" height="26" rx="1" fill="#f2eadc" stroke="#594754" stroke-width="1.2"/><path d="M10 29V15A6 6 0 0 1 22 15V29Z" fill="${a}" stroke="#594754" stroke-width="1.4"/><circle cx="19.5" cy="21" r="1.7" fill="${b}"/>`,
    win: `<rect x="6" y="7" width="20" height="18" rx="3" fill="${a}" stroke="#594754" stroke-width="1.5"/><path d="M16 7V25M6 16H26" stroke="#594754" stroke-width="1.2"/><circle cx="11" cy="24" r="2.2" fill="${b}"/><circle cx="21" cy="24" r="2.2" fill="${b}"/>`,
    road: `<path d="M3 28Q13 18 9 5H21Q25 18 19 28Z" fill="${a}" stroke="#594754" stroke-width="1.3"/><circle cx="13" cy="14" r="2.1" fill="${b}"/><circle cx="17" cy="21" r="2.2" fill="${b}"/><circle cx="14" cy="9" r="1.6" fill="${b}"/>`,
    fence: `<path d="M4 22H28M4 15H28" stroke="${b}" stroke-width="2"/><rect x="6" y="9" width="4" height="19" rx="1.5" fill="${a}" stroke="#594754" stroke-width="1.2"/><rect x="14" y="9" width="4" height="19" rx="1.5" fill="${a}" stroke="#594754" stroke-width="1.2"/><rect x="22" y="9" width="4" height="19" rx="1.5" fill="${a}" stroke="#594754" stroke-width="1.2"/>`,
    bridge: `<ellipse cx="16" cy="25" rx="13" ry="4" fill="#9bc2d1" opacity=".55"/><path d="M4 24Q16 11 28 24" fill="none" stroke="${a}" stroke-width="3.6" stroke-linecap="round"/><path d="M5 20Q16 8 27 20" fill="none" stroke="${b}" stroke-width="1.6" stroke-linecap="round"/>`,
    lamp: `<path d="M13 29V9Q13 5 18 6" fill="none" stroke="${b}" stroke-width="2.2" stroke-linecap="round"/><circle cx="19" cy="11" r="4.5" fill="${a}" stroke="#594754" stroke-width="1.2"/>`,
    tree: `<rect x="14" y="19" width="4" height="10" rx="1" fill="#7d5d4b"/><circle cx="16" cy="13" r="8" fill="${a}"/><circle cx="11" cy="15" r="5.5" fill="${b}" opacity=".82"/><circle cx="21" cy="14" r="5.5" fill="${a}"/>`,
    flower: `<path d="M16 28V14M16 22L11 18M16 24L21 20" stroke="#648a62" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="11" r="5" fill="${a}"/><circle cx="12" cy="14" r="3.6" fill="${b}"/><circle cx="20" cy="14" r="3.6" fill="${b}"/><circle cx="16" cy="11" r="2" fill="#f7e2a8"/>`,
    garden: `<rect x="5" y="15" width="22" height="12" rx="4" fill="${b}" opacity=".75" stroke="#594754" stroke-width="1.2"/><circle cx="11" cy="17" r="3.5" fill="${a}"/><circle cx="16" cy="14" r="4" fill="${a}"/><circle cx="21" cy="17" r="3.5" fill="${a}"/>`,
    fountain: `<ellipse cx="16" cy="24" rx="11" ry="4.5" fill="${a}" stroke="#594754" stroke-width="1.3"/><rect x="13" y="13" width="6" height="10" rx="1.5" fill="${b}" stroke="#594754" stroke-width="1.2"/><path d="M16 12Q11 6 8 15M16 12Q21 6 24 15" fill="none" stroke="#9be0ee" stroke-width="1.8" stroke-linecap="round"/>`,
    decor: `<rect x="6" y="19" width="20" height="5" rx="1.5" fill="${a}" stroke="#594754" stroke-width="1.3"/><path d="M9 24V29M23 24V29M8 14H24" stroke="#594754" stroke-width="1.6" stroke-linecap="round"/><circle cx="16" cy="11" r="3" fill="${b}"/>`,
    statue: `<rect x="8" y="22" width="16" height="6" rx="1.5" fill="${b}" stroke="#594754" stroke-width="1.3"/><path d="M12 22L14 10Q16 6 18 10L20 22Z" fill="${a}" stroke="#594754" stroke-width="1.3"/>`,
    outfit: `<path d="M9 12L16 8L23 12L21 28H11Z" fill="${a}" stroke="#594754" stroke-width="1.4"/><path d="M12 10L16 14L20 10" fill="none" stroke="${b}" stroke-width="2.4" stroke-linecap="round"/>`,
    companion: `<ellipse cx="16" cy="27" rx="9" ry="2.4" fill="#594754" opacity=".18"/><ellipse cx="15" cy="21" rx="8" ry="5.6" fill="${a}" stroke="#594754" stroke-width="1.3"/><circle cx="22" cy="15" r="5" fill="${a}" stroke="#594754" stroke-width="1.3"/><path d="M19 11L20 6L23 10ZM23 10L26 6L27 12Z" fill="${b}" stroke="#594754" stroke-width="1"/><circle cx="23.6" cy="14.4" r="1" fill="#594754"/><path d="M8 20Q3 16 6 11" fill="none" stroke="${b}" stroke-width="2.4" stroke-linecap="round"/>`,
    ambience: `<rect x="3" y="4" width="26" height="24" rx="5" fill="${b}" opacity=".35"/><circle cx="10" cy="11" r="2.4" fill="${a}"/><circle cx="21" cy="8" r="1.8" fill="${a}"/><circle cx="16" cy="18" r="2.8" fill="${a}"/><circle cx="24" cy="22" r="2" fill="${a}"/><circle cx="8" cy="23" r="1.6" fill="${a}"/><path d="M6 6L10 3M20 14L26 11" stroke="${a}" stroke-width="1.4" stroke-linecap="round"/>`,
    hair: `<circle cx="16" cy="18" r="7" fill="#f0cbb0" stroke="#594754" stroke-width="1.3"/><path d="M8 17Q9 8 16 8Q23 8 24 17Q20 13 16 14Q12 13 8 17Z" fill="${a}" stroke="#594754" stroke-width="1.2"/><circle cx="21" cy="11" r="2.8" fill="${b}"/>`,
  };
  return `<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">${shapes[it.shape] || shapes.decor}</svg>`;
}
