// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "sundiver",
  "name": "Skye, the Glider Kid",
  "ink": 0.045,
  "cam": {"yaw":0.3,"pitch":0.28},
  "mats": {
    "canvas": {"base":"#f2c86a","back":"#d8a84e"},
    "stripe": {"base":"#d9534f","back":"#b94440"},
    "frame": {"base":"#6a5560"},
    "jacket": {"base":"#7a9a6a"},
    "trim": {"base":"#5a4030"},
    "skin": {"base":"#f1c7a0"},
    "skin2": {"base":"#c98d64"},
    "skin3": {"base":"#8f5f45"},
    "blush": {"base":"#f08f86"},
    "boots": {"base":"#4a3646"},
    "hair": {"base":"#b45a3a"},
    "goggle": {"base":"#9fd6e8","gloss":0.9},
    "cap": {"base":"#7a4a3a"},
    "scarf": {"base":"#fbf3df","back":"#e0d4bc"},
    "legs": {"base":"#5a5e7a"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"glider","parent":"rig","kind":"node","at":[0,-0.5,0]},
    {"id":"wing","parent":"glider","kind":"plate","at":[0,0,0],"rot":[1.57,0,0],"pts":[[0.75,0],[-0.55,-1.35],[-0.35,0],[-0.55,1.35]],"mat":"canvas","smooth":false},
    {"id":"wingStripeA","parent":"glider","kind":"plate","at":[0,-0.005,0],"rot":[1.57,0,0],"pts":[[0.28,-0.48],[0.1,-0.78],[-0.05,-0.55],[0.15,-0.3]],"mat":"stripe","smooth":false},
    {"id":"wingStripeB","parent":"glider","kind":"plate","at":[0,-0.005,0],"rot":[1.57,0,0],"pts":[[0.28,0.48],[0.1,0.78],[-0.05,0.55],[0.15,0.3]],"mat":"stripe","smooth":false},
    {"id":"keel","parent":"glider","kind":"capsule","at":[0.75,0,0],"to":[-1.1,0,0],"r0":0.02,"r1":0.02,"mat":"frame"},
    {"id":"strutF","parent":"glider","kind":"capsule","at":[0.05,0,0],"to":[0.15,0.38,0.2],"r0":0.015,"r1":0.015,"mat":"frame"},
    {"id":"strutB","parent":"glider","kind":"capsule","at":[0.05,0,0],"to":[0.15,0.38,-0.2],"r0":0.015,"r1":0.015,"mat":"frame"},
    {"id":"bar","parent":"glider","kind":"capsule","at":[0.2,0.38,-0.25],"to":[0,0,0.5],"r0":0.02,"r1":0.02,"mat":"frame"},
    {"id":"kid","parent":"rig","kit":"folk","at":[-0.1,0,0],"s":0.7,"clip":"ride","mats":{"coat":"jacket","trim":"trim","skin":"skin","hair":"hair","legs":"legs","boots":"boots","blush":"blush"},"over":{"armF":{"rot":[0,0,-2.4]},"armB":{"rot":[0,0,-2.3]}},"rot":[0,0,1.25]},
    {"id":"cap","parent":"kid.head","kind":"ball","r":[0.25,0.15,0.23],"at":[-0.03,-0.09,0],"mat":"cap"},
    {"id":"goggles","parent":"kid.head","kind":"ball","r":[0.07,0.06,0.2],"at":[0.1,-0.12,0],"mat":"goggle"},
    {"id":"scarf","parent":"kid.torso","kind":"plate","at":[0,-0.48,0.05],"pts":[[0.05,0],[-0.3,0.02],[-0.7,-0.04],[-0.65,0.06],[-0.3,0.1],[0.05,0.08]],"mat":"scarf"}
  ],
  "clip": "glide",
  "clips": {
    "glide": { "ch": {
      "rig": {"y":["sin",0.08,0.35,0,0],"rz":["sin",0.05,0.35,0.25,0.05]},
      "glider": {"rx":["sin",0.08,0.35,0.1,0]},
      "scarf": {"rz":["sin",0.15,2.2,0,0],"sx":["sin",0.1,2.2,0.3,0]},
      "kid.legF": {"rz":["sin",0.12,0.7,0,0.1]},
      "kid.legB": {"rz":["sin",0.12,0.7,0.4,0.15]}
    } }
  }
};
