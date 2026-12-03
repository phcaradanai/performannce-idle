const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const number = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const dicts = ['total', 'econ', 'stats', 'seen', 'proj', 'relics', 'profSeen', 'locs', 'bestiary',
  'guests', 'keepOff', 'glass', 'banner', 'cosmetics', 'showpieces', 'adv', 'farm', 'layout', 'rifts', 'celeb', 'build', 'exp'];
export const settingKeys = ['lang', 'theme', 'artMode', 'glow', 'heralds', 'lens', 'fps', 'performanceMode', 'edge', 'uiMode'];
export function parseTransfer(data) {
  const wrapped = data?.format === 'core-defender-save';
  if (wrapped && data.version !== 1) throw new Error('Unsupported transfer format');
  const save = wrapped ? data.kingdom : data;
  function inspect(value, depth = 0) {
    if (depth > 50) throw new Error('Save is too deeply nested');
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Invalid number');
    if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Invalid property');
      inspect(child, depth + 1);
    }
  }
  inspect(data);
  if (!record(save) || save.v !== 1 || !record(save.res) || !['gold','wood','stone'].every(k => number(save.res[k])) ||
      !['t','day','wave','savedAt','gate','guards','expN'].every(k => save[k] == null || number(save[k])) ||
      !dicts.every(k => save[k] == null || record(save[k])) ||
      !['statues','letters'].every(k => save[k] == null || Array.isArray(save[k])) ||
      (save.houses != null && (!Array.isArray(save.houses) || !save.houses.every(number))) ||
      (save.towers != null && (!Array.isArray(save.towers) || !save.towers.every(t => Array.isArray(t) && typeof t[0] === 'string' && number(t[1])))))
    throw new Error('Invalid or unsupported kingdom save');
  const settings = {};
  for (const key of settingKeys) {
    const value = wrapped ? data.settings?.[key] : undefined;
    if (typeof value === 'string' && value.length <= 64) settings[key] = value;
  }
  if (!['en', 'th'].includes(settings.lang)) delete settings.lang;
  if (!['quiet', 'scenic', 'full'].includes(settings.uiMode)) delete settings.uiMode;   // a file from before display modes keeps the current one
  return { save, settings, prefs: wrapped && record(data.window) ? data.window : {} };
}
