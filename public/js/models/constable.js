// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "constable",
  "name": "Constable Juniper",
  "event": "lastPatrol",
  "ground": 0,
  "viewScale": 0.85,
  "gameScale": 1.1,
  "sceneAt": 3,
  "ink": 0.045,
  "cam": {"yaw":0.4,"pitch":0.1},
  "mats": {
    "navy": {"base":"#44629a"},
    "navy2": {"base":"#2f4673"},
    "belt": {"base":"#1f2638"},
    "gold": {"base":"#f2c75a","gloss":0.8},
    "skin": {"base":"#f3c9a8"},
    "hair": {"base":"#6d4a3a"},
    "boots": {"base":"#2b2630"},
    "blush": {"base":"#e98d86"},
    "visor": {"base":"#1b1a24","gloss":0.7},
    "radio": {"base":"#3a3541"},
    "led": {"base":"#ff7a6b","glow":true},
    "tie": {"base":"#d95b58"},
    "gun": {"base":"#34303a"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"ponyN","parent":"rig","kind":"node","at":[-0.24,-1.4,0]},
    {"id":"pony","parent":"ponyN","kind":"capsule","at":[0,0,0],"to":[-0.22,0.25,0],"r0":0.07,"r1":0.04,"mat":"hair"},
    {"id":"scrunchie","parent":"ponyN","kind":"ball","r":0.045,"at":[0,0,0],"mat":"tie"},
    {"id":"k","parent":"rig","kit":"folk","at":[0,-0.5750000000000001,0],"s":1.25,"clip":"stand","mats":{"coat":"navy","trim":"belt","skin":"skin","hair":"hair","legs":"navy2","boots":"boots","blush":"blush"}},
    {"id":"badge","parent":"k.torso","kind":"ball","r":[0.045,0.045,0.015],"at":[0.12,-0.36,0.13],"mat":"gold"},
    {"id":"radioBox","parent":"k.torso","kind":"box","size":[0.08,0.12,0.07],"at":[0.03,-0.45,0.16],"mat":"radio"},
    {"id":"led","parent":"radioBox","kind":"lamp","r":0.022,"at":[0,-0.1,0],"mat":"led","glow":2},
    {"id":"capN","parent":"k.head","kind":"node","at":[0,-0.15,0]},
    {"id":"cap","parent":"capN","kind":"ball","r":[0.25,0.12,0.24],"at":[-0.01,0,0],"mat":"navy2"},
    {"id":"capBand","parent":"capN","kind":"cyl","axis":"y","r":0.23,"len":0.05,"at":[0,0.05,0],"mat":"belt"},
    {"id":"capVisor","parent":"capN","kind":"ball","r":[0.13,0.025,0.17],"at":[0.2,0.08,0],"mat":"visor"},
    {"id":"capStar","parent":"capN","kind":"ball","r":[0.04,0.04,0.01],"at":[0.17,-0.02,0.12],"mat":"gold"},
    {"id":"pistol","parent":"k.handF","kind":"box","size":[0.24,0.07,0.05],"at":[0.1,-0.02,0],"mat":"gun"}
  ],
  "clip": "stand",
  "clips": {
    "stand": { "ch": {
      "pistol": {"vis":-1},
      "ponyN": {"rz":["sin",0.05,0.4,0,0]}
    } },
    "run": { "ch": {
      "pistol": {"vis":-1},
      "ponyN": {"rz":["sin",0.35,2.6,0,0.6]}
    } },
    "skid": { "ch": {
      "pistol": {"vis":-1},
      "k.legF": {"rz":-0.8},
      "k.legB": {"rz":0.5},
      "k.torso": {"rz":0.35},
      "k.head": {"rz":0.2},
      "k.armF": {"rz":-1},
      "k.armB": {"rz":0.8},
      "ponyN": {"rz":1.1},
      "capN": {"y":-0.08,"rz":0.3}
    } },
    "aim": { "ch": {
      "k.armF": {"rz":-1.55},
      "k.armB": {"rz":-1.45},
      "k.legF": {"rz":-0.3},
      "k.legB": {"rz":0.3},
      "k.torso": {"rz":-0.05},
      "ponyN": {"rz":["sin",0.05,0.6,0,0.3]}
    } },
    "radio": { "ch": {
      "pistol": {"vis":-1},
      "k.armF": {"rz":-2.75},
      "k.head": {"rz":0.15,"ry":-0.3},
      "led": {"s":["sin",0.5,6,0,0]},
      "ponyN": {"rz":["sin",0.05,0.4,0,0.3]}
    } },
    "shrug": { "ch": {
      "pistol": {"vis":-1},
      "k.armF": {"rz":-0.9},
      "k.armB": {"rz":-0.7},
      "k.head": {"rz":["sin",0.15,1.1,0,0],"ry":0.6},
      "k.torso": {"y":-0.04}
    } }
  }
};
