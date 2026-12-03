// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "fireflyWhale",
  "name": "The Lamplit Whale",
  "ink": 0.04,
  "cam": {"yaw":0.3,"pitch":0.12},
  "mats": {
    "whale": {"base":"#6fa9c4","gloss":0.35},
    "belly": {"base":"#f2e6cf"},
    "fin": {"base":"#5b8fb0","back":"#4a7898"},
    "blush": {"base":"#f3a08f"},
    "pole": {"base":"#4b4453"},
    "lamp": {"base":"#ffe9a2","glow":true},
    "fly": {"base":"#fff3a6","glow":true},
    "mist": {"base":"#eef6f6","shade":"#cfe1e4"},
    "moss": {"base":"#7fb07a"},
    "flag": {"base":"#e8715d","back":"#c4584a"}
  },
  "parts": [
    {"id":"body","group":"whale","kind":"ball","r":[1.2,0.52,0.58],"at":[0,0,0],"mat":"whale"},
    {"id":"head","group":"whale","parent":"body","kind":"ball","r":[0.58,0.47,0.52],"at":[0.82,-0.02,0],"mat":"whale"},
    {"id":"belly","group":"whale","parent":"body","kind":"ball","r":[1.05,0.3,0.5],"at":[0.15,0.24,0],"mat":"belly"},
    {"id":"pleat1","parent":"belly","kind":"mark","at":[0,0,0.46],"pts":[[-0.5,0.08],[0.1,0.14],[0.75,0.06]],"w":0.025,"mat":"fin"},
    {"id":"pleat2","parent":"belly","kind":"mark","at":[0,0,0.4],"pts":[[-0.35,0.18],[0.15,0.23],[0.6,0.16]],"w":0.025,"mat":"fin"},
    {"id":"eye","parent":"head","kind":"eye","r":0.075,"at":[0.3,-0.08,0.36]},
    {"id":"blush","parent":"head","kind":"ball","r":[0.09,0.05,0.03],"at":[0.3,0.1,0.42],"mat":"blush","z":1},
    {"id":"smile","parent":"head","kind":"mark","at":[0,0,0.38],"pts":[[0.38,0.12],[0.48,0.17],[0.56,0.1]],"w":0.03},
    {"id":"finF","parent":"body","kind":"plate","at":[0.45,0.28,0.5],"pts":[[0,0],[-0.15,0.32],[-0.42,0.5],[-0.35,0.2]],"mat":"fin","z":2},
    {"id":"finB","parent":"body","kind":"plate","at":[0.45,0.28,-0.5],"pts":[[0,0],[-0.15,0.32],[-0.42,0.5],[-0.35,0.2]],"mat":"fin"},
    {"id":"tail","parent":"body","kind":"node","at":[-1.05,-0.02,0]},
    {"id":"stalk","group":"whale","parent":"tail","kind":"capsule","at":[0,0,0],"to":[-0.62,-0.1,0],"r0":0.32,"r1":0.12,"mat":"whale"},
    {"id":"fluke","parent":"tail","kind":"plate","at":[-0.66,-0.1,0],"rot":[0.55,0,0],"pts":[[0.05,0],[-0.25,-0.42],[-0.42,-0.36],[-0.2,0],[-0.42,0.36],[-0.25,0.42]],"mat":"fin"},
    {"id":"isle","parent":"body","kind":"ball","r":[0.42,0.1,0.3],"at":[-0.1,-0.5,0],"mat":"moss"},
    {"id":"pole","parent":"isle","kind":"mark","at":[0.05,0,0],"pts":[[0,-0.02],[0,-0.62]],"w":0.035,"mat":"pole","always":true},
    {"id":"arm","parent":"pole","kind":"mark","at":[0,-0.6,0],"pts":[[0,0],[0.16,-0.04],[0.22,0.04]],"w":0.03,"mat":"pole","always":true},
    {"id":"lamp","parent":"pole","kind":"lamp","r":0.07,"at":[0.22,-0.5,0],"mat":"lamp","glow":3.2},
    {"id":"flag","parent":"pole","kind":"plate","at":[0,-0.6,0],"pts":[[0,0],[-0.3,0.05],[-0.26,0.12],[0,0.14]],"mat":"flag"},
    {"id":"spout","parent":"head","kind":"puffs","at":[-0.1,-0.45,0],"n":4,"r":0.08,"rise":0.7,"drift":-0.5,"rate":0.7,"mat":"mist","alpha":0.75},
    {"id":"fly1","parent":"body","kind":"lamp","r":0.045,"at":[0.4,-0.75,0.4],"mat":"fly","glow":3},
    {"id":"fly2","parent":"body","kind":"lamp","r":0.04,"at":[-0.6,-0.6,0.5],"mat":"fly","glow":3},
    {"id":"fly3","parent":"body","kind":"lamp","r":0.045,"at":[1.3,-0.5,0.2],"mat":"fly","glow":3},
    {"id":"fly4","parent":"body","kind":"lamp","r":0.04,"at":[-1.3,-0.4,-0.3],"mat":"fly","glow":3},
    {"id":"trail","parent":"tail","kind":"sparkle","at":[-0.6,-0.1,0],"n":5,"r":0.11,"spread":0.7,"rate":0.6,"mat":"fly","z":-3}
  ],
  "clip": "swim",
  "clips": {
    "swim": { "ch": {
      "body": {"y":["sin",0.08,0.28,0,0],"rz":["sin",0.05,0.28,0.25,0]},
      "tail": {"rz":["sin",0.28,0.56,0,0]},
      "fluke": {"rz":["sin",0.2,0.56,0.15,0]},
      "finF": {"rz":["sin",0.3,0.56,0.3,0.1]},
      "finB": {"rz":["sin",0.3,0.56,0.5,0.1]},
      "flag": {"rz":["sin",0.15,1.6,0,0],"sx":["sin",0.12,1.6,0.25,0]},
      "fly1": {"x":["sin",0.25,0.4,0,0],"y":["sin",0.15,0.55,0.2,0]},
      "fly2": {"x":["sin",0.2,0.35,0.3,0],"y":["sin",0.18,0.5,0,0]},
      "fly3": {"x":["sin",0.15,0.5,0.6,0],"y":["sin",0.2,0.45,0.1,0]},
      "fly4": {"x":["sin",0.2,0.3,0.8,0],"y":["sin",0.12,0.6,0.4,0]},
      "eye": {"s":["sin",0.0,1,0,0]}
    } }
  }
};
