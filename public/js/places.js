// The places of the kingdom that are parts of the machine, and which clicks belong to them.
// Clicking a place (its building or its readout plaque) opens the Task Manager on that place.
//   cpu = windmill · gpu = forge · ram = granary · disk = mine · sys = castle (network and running programs too)
export const PLACE_HIT = { farm: { mill: 'cpu', granary: 'ram' }, info: { forge: 'gpu' }, quarry: { mine: 'disk' }, castle: { castle: 'sys' },
  vital: { cpu: 'cpu', gpu: 'gpu', ram: 'ram', disk: 'disk', net: 'sys', procs: 'sys' } };
export const placeFor = (kind, ref) => (PLACE_HIT[kind] && typeof ref === 'string' && PLACE_HIT[kind][ref]) || null;
