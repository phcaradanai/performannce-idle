// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "halo",
  "name": "Wick, the Lantern Cherub",
  "ink": 0.045,
  "cam": {"yaw":0.2,"pitch":0.15},
  "mats": {
    "robe": {"base":"#f3e7d1"},
    "robeTrim": {"base":"#e6b85a"},
    "skin": {"base":"#f1c7a0"},
    "skin2": {"base":"#c98d64"},
    "skin3": {"base":"#8f5f45"},
    "blush": {"base":"#f08f86"},
    "boots": {"base":"#4a3646"},
    "hair": {"base":"#f0c86a"},
    "wing": {"base":"#fff6e4","back":"#e8dcc8","alpha":0.9},
    "ring": {"base":"#ffe7a0","glow":true},
    "lamp": {"base":"#ffe6a0","glow":true},
    "frame": {"base":"#8a5a48"},
    "shade": {"base":"#e8715d","alpha":0.85}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"wingBN","parent":"rig","kind":"node","at":[-0.1,-0.35,-0.12]},
    {"id":"wingB","parent":"wingBN","kind":"plate","at":[0,0,0],"pts":[[0,0],[-0.35,-0.45],[-0.6,-0.35],[-0.55,-0.1],[-0.45,0.08],[-0.2,0.12]],"mat":"wing"},
    {"id":"kid","parent":"rig","kit":"folk","at":[0,0,0],"s":0.7,"clip":"stand","mats":{"coat":"robe","trim":"robeTrim","skin":"skin","hair":"hair","legs":"skin","boots":"skin","blush":"blush"},"over":{"torso":{"r":[0.24,0.32,0.2]}}},
    {"id":"curl","parent":"kid.hair","kind":"ball","r":0.07,"at":[0.12,-0.1,0.1],"mat":"hair"},
    {"id":"ring","parent":"kid.head","kind":"cyl","axis":"y","r":0.2,"r1":0.2,"len":0.02,"at":[-0.02,-0.38,0],"mat":"ring"},
    {"id":"ringGlow","parent":"ring","kind":"lamp","r":0.04,"at":[0,0,0.18],"mat":"ring","glow":5},
    {"id":"wingFN","parent":"rig","kind":"node","at":[-0.1,-0.35,0.12]},
    {"id":"wingF","parent":"wingFN","kind":"plate","at":[0,0,0],"pts":[[0,0],[-0.35,-0.45],[-0.6,-0.35],[-0.55,-0.1],[-0.45,0.08],[-0.2,0.12]],"mat":"wing","z":3},
    {"id":"vein","parent":"wingF","kind":"mark","at":[0,0,0.01],"pts":[[-0.05,-0.02],[-0.35,-0.25],[-0.5,-0.3]],"w":0.015,"mat":"robeTrim"},
    {"id":"lanternN","parent":"kid.handF","kind":"node","at":[0.04,0.05,0]},
    {"id":"hook","parent":"lanternN","kind":"mark","at":[0,0,0],"pts":[[0,0],[0,0.12]],"w":0.015,"mat":"frame","always":true},
    {"id":"lanternBody","parent":"lanternN","kind":"ball","r":[0.11,0.14,0.11],"at":[0,0.25,0],"mat":"shade","z":3},
    {"id":"lanternLight","parent":"lanternBody","kind":"lamp","r":0.06,"at":[0,0,0.05],"mat":"lamp","glow":4,"z":3},
    {"id":"lanternCap","parent":"lanternN","kind":"cyl","axis":"y","r":0.06,"len":0.04,"at":[0,0.11,0],"mat":"frame","z":3}
  ],
  "clip": "float",
  "clips": {
    "float": { "ch": {
      "rig": {"y":["sin",0.08,0.6,0,0]},
      "wingFN": {"ry":["sin",0.6,1.6,0,-0.2],"rz":["sin",0.12,1.6,0,0]},
      "wingBN": {"ry":["sin",0.6,1.6,0,0.2],"rz":["sin",0.12,1.6,0,0]},
      "kid.armF": {"rz":["sin",0.1,0.6,0,-0.9]},
      "kid.legF": {"rz":["sin",0.25,0.6,0,-0.2]},
      "kid.legB": {"rz":["sin",0.25,0.6,0.4,0.1]},
      "lanternN": {"rz":["sin",0.25,0.6,0.3,0.9]},
      "ringGlow": {"s":["sin",0.3,1.2,0,0]},
      "ring": {"y":["sin",0.02,0.6,0.3,0]}
    } }
  }
};
