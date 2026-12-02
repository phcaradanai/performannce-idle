// Timing is the complete edge-to-edge crossing, including the offscreen margins.
export const cameos = {
  redline: { lane: 'ground', time: 4.2, color: '#e28b6c' },
  coupe: { lane: 'ground', time: 5.4, color: '#e8c980' },
  courier: { lane: 'ground', time: 7, color: '#e6bc81' },
  tram: { lane: 'ground', time: 8.2, color: '#c3c394' },
  owls: { lane: 'ground', time: 8.8, color: '#ecc78d', copies: 3 },
  quill: { lane: 'ground', time: 3.6, color: '#98e5f0', rare: true },
  boltRunner: { lane: 'ground', time: 3.9, color: '#ffc576', rare: true },
  biplane: { lane: 'sky', time: 7.2, color: '#f1d6c3' },
  whirlybird: { lane: 'sky', time: 7.6, color: '#d4e6d4' },
  skiff: { lane: 'sky', time: 10.4, color: '#f0ca9b' },
  fish: { lane: 'sky', time: 9.7, color: '#b9ebda', copies: 5 },
  halo: { lane: 'sky', time: 8.5, color: '#fff0bc' },
  saucer: { lane: 'sky', time: 7.2, color: '#9aefd4', rare: true },
  sundiver: { lane: 'sky', time: 4.6, color: '#ffe39a', rare: true },
  wyrm: { lane: 'sky', time: 9.1, color: '#cde7ad', rare: true },
  comet: { lane: 'sky', time: 5.6, color: '#a7d8f4', rare: true },
  steamTrain: { lane: 'ground', time: 9.4, color: '#9ec4a8' },
  noodleCart: { lane: 'ground', time: 8.4, color: '#e6947e' },
  pennyFarthing: { lane: 'ground', time: 7.2, color: '#d8b684' },
  catBus: { lane: 'ground', time: 6.2, color: '#f0b878', rare: true },
  broomWitch: { lane: 'sky', time: 7.4, color: '#c7a4de' },
  paperBoat: { lane: 'sky', time: 9.8, color: '#f5dfb8', copies: 3 },
  kiteDragon: { lane: 'sky', time: 8.8, color: '#eb8d7d' },
  clockworkOwl: { lane: 'sky', time: 7.6, color: '#e6be7e', rare: true },
  fireflyWhale: { lane: 'sky', time: 11.2, color: '#9edbe6', rare: true },
  moonRabbit: { lane: 'sky', time: 8.6, color: '#fff1ba', rare: true },
  pinkDoor: { lane: 'ground', time: 13.5, color: '#f09bb4', rare: true, staged: true },
  batNoble: { lane: 'ground', time: 15.0, color: '#8f6aa8', rare: true, staged: true },
  rivalDuel: { lane: 'ground', time: 14.5, color: '#e68c64', rare: true, staged: true },
  lastPatrol: { lane: 'ground', time: 22, color: '#6f8fc4', rare: true, staged: true },
};

export function cameoLabel(cameo, tr) {
  return [tr('wonder.lane.' + cameo.lane), cameo.rare && tr('wonder.rare')].filter(Boolean).join(' · ');
}
