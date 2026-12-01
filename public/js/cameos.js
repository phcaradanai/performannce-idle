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
};

export function cameoLabel(cameo, tr) {
  return [tr('wonder.lane.' + cameo.lane), cameo.rare && tr('wonder.rare')].filter(Boolean).join(' · ');
}
