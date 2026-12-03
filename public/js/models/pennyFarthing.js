// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "pennyFarthing",
  "name": "The Tall-Wheel Gentleman",
  "ink": 0.045,
  "cam": {"yaw":0.25,"pitch":0.12},
  "mats": {
    "frame": {"base":"#6e584e"},
    "rim": {"base":"#3c3442"},
    "spoke": {"base":"#e7cf9a","alpha":0.18},
    "brass": {"base":"#e0a94a","gloss":0.8},
    "cream": {"base":"#f4e6c8"},
    "coat": {"base":"#7fa58f"},
    "vest": {"base":"#d9a04a"},
    "hat": {"base":"#4a3d52"},
    "pants": {"base":"#8a7a6e"},
    "tyre": {"base":"#3c3442"},
    "tie": {"base":"#c8574e"},
    "skin": {"base":"#f1c7a0"},
    "skin2": {"base":"#c98d64"},
    "skin3": {"base":"#8f5f45"},
    "blush": {"base":"#f08f86"},
    "boots": {"base":"#4a3646"},
    "hair": {"base":"#c9c2b8"},
    "mous": {"base":"#c9c2b8"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"bigWheel","parent":"rig","kind":"cyl","axis":"z","r":0.58,"len":0.06,"at":[0.38,0.02,0],"mat":"rim","capMat":"spoke","spokes":8,"spokeMat":"brass","hub":"brass"},
    {"id":"smallWheel","parent":"rig","kind":"cyl","axis":"z","r":0.18,"len":0.0756,"at":[-0.78,0.42,0],"mat":"rim","capMat":"spoke","spokes":4,"spokeMat":"brass","hub":"brass"},
    {"id":"backbone","parent":"rig","kind":"capsule","at":[-0.78,0.42,0],"to":[0.98,-1.02,0],"r0":0.035,"r1":0.04,"mat":"frame"},
    {"id":"forkP","parent":"rig","kind":"capsule","at":[0.38,0.02,0.08],"to":[-0.02,-0.62,-0.08],"r0":0.035,"r1":0.035,"mat":"frame"},
    {"id":"bars","parent":"rig","kind":"capsule","at":[0.36,-0.62,-0.3],"to":[0,0,0.6],"r0":0.03,"r1":0.03,"mat":"frame"},
    {"id":"saddle","parent":"rig","kind":"ball","r":[0.14,0.05,0.1],"at":[0.18,-0.66,0],"mat":"frame"},
    {"id":"rider","parent":"rig","kit":"folk","at":[0.2,-0.72,0],"s":0.78,"clip":"pedal","mats":{"coat":"coat","trim":"vest","skin":"skin","hair":"hair","legs":"pants","boots":"boots","blush":"blush"},"over":{"legF":{"to":[0,0.62,0]},"footF":{"at":[0.05,0.64,0]},"legB":{"to":[0,0.62,0]},"footB":{"at":[0.05,0.64,0]},"armF":{"to":[0.1,0.36,0]},"armB":{"to":[0.1,0.36,0]}}},
    {"id":"vest","parent":"rider.torso","kind":"ball","r":[0.15,0.17,0.18],"at":[0.06,-0.22,0],"mat":"vest"},
    {"id":"tie","parent":"rider.torso","kind":"ball","r":[0.04,0.06,0.03],"at":[0.17,-0.4,0.04],"mat":"tie"},
    {"id":"brim","parent":"rider.head","kind":"cyl","axis":"y","r":0.28,"len":0.03,"at":[-0.02,-0.15,0],"mat":"hat"},
    {"id":"topHat","parent":"brim","kind":"cyl","axis":"y","r":0.17,"r1":0.19,"len":0.38,"at":[0,-0.2,0],"mat":"hat"},
    {"id":"hatBand","parent":"topHat","kind":"cyl","axis":"y","r":0.175,"len":0.06,"at":[0,0.13,0],"mat":"tie"},
    {"id":"moustache","parent":"rider.head","kind":"plate","at":[0.2,0.07,0.04],"pts":[[-0.02,0],[0.08,-0.03],[0.16,0.04],[0.06,0.02],[0,0.05],[-0.06,0.02],[-0.16,0.04],[-0.08,-0.03]],"mat":"mous"}
  ],
  "clip": "ride",
  "clips": {
    "ride": { "ch": {
      "bigWheel": {"rz":["spin",4.2]},
      "smallWheel": {"rz":["spin",13]},
      "rig": {"y":["sin",0.01,1.3,0,0]},
      "rider.legF": {"rz":["sin",0.45,0.67,0,-0.15]},
      "rider.legB": {"rz":["sin",0.45,0.67,0.5,-0.15]},
      "rider.armF": {"rz":-1},
      "rider.armB": {"rz":-0.95},
      "rider.torso": {"rz":-0.08},
      "brim": {"rz":["sin",0.06,0.67,0.1,-0.05]},
      "moustache": {"rz":["sin",0.05,1.3,0,0]}
    } }
  }
};
