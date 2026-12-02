import { addText, t } from './i18n.js';
import { save, pauseSaving, resumeSaving } from './world.js';
import { parseTransfer, settingKeys } from './save-format.mjs';

addText({
  'save.export': 'Export Save', 'save.import': 'Import Save', 'save.find': 'Find Older Saves',
  'save.legacy': 'An older kingdom was found here:\n{path}\n\nImport this kingdom?',
  'save.confirm': 'Replace this kingdom with the selected save? Your current kingdom will be backed up first.',
  'save.invalid': 'This file is not a supported Core Defender save.',
  'save.failed': 'The save transfer could not finish. Setup kept your previous kingdom backup.',
  'save.none': 'No older saves were found in the usual folders. Use Import Save to choose a file.',
}, {
  'save.export': 'ส่งออกเซฟ', 'save.import': 'นำเข้าเซฟ', 'save.find': 'ค้นหาเซฟเก่า',
  'save.legacy': 'พบอาณาจักรเดิมที่นี่:\n{path}\n\nต้องการนำเข้าอาณาจักรนี้หรือไม่?',
  'save.confirm': 'แทนที่อาณาจักรนี้ด้วยเซฟที่เลือกหรือไม่? ระบบจะสำรองอาณาจักรปัจจุบันก่อน',
  'save.invalid': 'ไฟล์นี้ไม่ใช่เซฟ Core Defender ที่รองรับ',
  'save.failed': 'ถ่ายโอนเซฟไม่สำเร็จ ระบบเก็บข้อมูลสำรองของอาณาจักรเดิมไว้หากสร้างไว้แล้ว',
  'save.none': 'ไม่พบเซฟเก่าในโฟลเดอร์ทั่วไป ใช้ปุ่มนำเข้าเซฟเพื่อเลือกไฟล์ได้',
}, { en: {}, th: {} });

const SAVE_KEY = 'coreDefender.save.v1';
const SEEN = 'coreDefender.legacySaveOffered';
const hosted = location.protocol !== 'file:';
export let transferInProgress = false;

async function snapshot() {
  const kingdom = JSON.parse(save() || localStorage.getItem(SAVE_KEY) || 'null');
  const settings = {};
  for (const key of settingKeys) {
    const value = localStorage.getItem('coreDefender.' + key);
    if (value !== null) settings[key] = value;
  }
  const window = hosted ? await fetch('/api/prefs').then(r => r.json()).catch(() => ({})) : {};
  return { format: 'core-defender-save', version: 1, kingdom, settings, window };
}

export async function exportSave() {
  try {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await snapshot(), null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'core-defender-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (_) { alert(t('save.failed')); }
}

async function installSave(data) {
  if (transferInProgress) return;
  let transfer;
  try { transfer = parseTransfer(data); }
  catch (_) { alert(t('save.invalid')); return; }
  if (!confirm(t('save.confirm'))) return;

  transferInProgress = true;
  let applied = false;
  try {
    const previous = await snapshot();
    pauseSaving();
    if (!hosted) localStorage.setItem('coreDefender.preImportBackup.' + Date.now(), JSON.stringify(previous));
    let kingdom = { ...transfer.save, savedAt: Date.now() };
    if (hosted) {
      const response = await fetch('/api/save/import', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transfer: data, previous }),
      });
      if (!response.ok) throw new Error('Import failed');
      kingdom = await response.json();
    }
    applied = true;
    localStorage.setItem(SAVE_KEY, JSON.stringify(kingdom));
    for (const [key, value] of Object.entries(transfer.settings)) localStorage.setItem('coreDefender.' + key, value);
    localStorage.setItem(SEEN, '1');
    location.reload();
  } catch (_) {
    alert(t('save.failed'));
    if (applied) location.reload();
    else { transferInProgress = false; resumeSaving(); }
  }
}

export function chooseSave() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,.bak';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 1024 * 1024) { alert(t('save.invalid')); return; }
    let data;
    try { data = JSON.parse(await file.text()); }
    catch (_) { alert(t('save.invalid')); return; }
    await installSave(data);
  };
  input.click();
}

export async function offerLegacySave(manual = false) {
  if (!hosted || (!manual && localStorage.getItem(SEEN))) return;
  try {
    const response = await fetch('/api/save/legacy', { signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error('Discovery failed');
    const candidates = await response.json();
    localStorage.setItem(SEEN, '1');
    if (manual && candidates.length === 0) alert(t('save.none'));
    for (const candidate of candidates) {
      if (!confirm(t('save.legacy', { path: candidate.label }))) continue;
      await installSave(candidate.bundle);
      break;
    }
  } catch (_) { if (manual) alert(t('save.failed')); }
}
