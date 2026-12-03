// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "shyKid",
  "name": "Rowan, the Shy Visitor",
  "event": "pinkDoor",
  "ground": 0,
  "viewScale": 0.95,
  "gameScale": 1.05,
  "sceneAt": 8,
  "ink": 0.045,
  "cam": {"yaw":0.85,"pitch":0.1},
  "mats": {
    "jumper": {"base":"#f6d86e"},
    "cuff": {"base":"#e5ba49"},
    "shorts": {"base":"#628bc4"},
    "skin": {"base":"#f6d2b6"},
    "hair": {"base":"#4e3c40"},
    "blush": {"base":"#eb8c9c"},
    "boots": {"base":"#6d94c4"},
    "beanie": {"base":"#5fa59a"},
    "pom": {"base":"#fbf3df"},
    "freckle": {"base":"#c98d64"},
    "bag": {"base":"#a8744e"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"k","parent":"rig","kit":"folk","at":[0,-0.48300000000000004,0],"s":1.05,"clip":"stand","mats":{"coat":"jumper","trim":"cuff","skin":"skin","hair":"hair","legs":"shorts","boots":"boots","blush":"blush"},"over":{"head":{"r":[0.25,0.235,0.23]},"torso":{"r":[0.23,0.28,0.19]}}},
    {"id":"beanie","parent":"k.head","kind":"ball","r":[0.26,0.16,0.24],"at":[-0.03,-0.12,0],"mat":"beanie"},
    {"id":"pom","parent":"beanie","kind":"ball","r":0.07,"at":[-0.04,-0.16,0],"mat":"pom"},
    {"id":"freckles","parent":"k.head","kind":"mark","at":[0,0,0.17],"pts":[[0.1,0.04],[0.13,0.05],[0.16,0.04]],"w":0.018,"mat":"freckle"},
    {"id":"strap","parent":"k.torso","kind":"mark","at":[0,0,0.17],"pts":[[0.1,-0.45],[-0.06,-0.25],[-0.15,-0.06]],"w":0.03,"mat":"bag"},
    {"id":"bag","parent":"k.torso","kind":"box","size":[0.16,0.14,0.07],"at":[-0.16,-0.04,0.12],"mat":"bag"}
  ],
  "clip": "stand",
  "clips": {
    "stand": { "ch": {

    } },
    "tremble": { "ch": {
      "rig": {"x":["sin",0.012,7,0,0]},
      "k.armF": {"rz":0.25},
      "k.armB": {"rz":-0.2},
      "k.head": {"rz":["sin",0.04,3,0,0]}
    } },
    "look": { "ch": {
      "k.head": {"ry":0.7,"rz":["sin",0.04,0.6,0,0]},
      "k.torso": {"ry":0.35},
      "k.armF": {"rz":0.2}
    } },
    "peek": { "ch": {
      "k.head": {"ry":-0.9,"rz":-0.1},
      "k.torso": {"rz":-0.08},
      "rig": {"x":["sin",0.01,0.8,0,0]}
    } },
    "wave": { "ch": {
      "k.armF": {"rz":["sin",0.45,2.2,0,-2.5]},
      "k.head": {"ry":0.6},
      "k.torso": {"sy":["sin",0.02,1.1,0,0]}
    } }
  }
};
