// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "velvetCount",
  "name": "The Velvet Count",
  "event": "batNoble",
  "ground": 0,
  "viewScale": 0.8,
  "gameScale": 1.2,
  "sceneAt": 6.5,
  "ink": 0.045,
  "cam": {"yaw":0.8,"pitch":0.1},
  "mats": {
    "cloak": {"base":"#49375a","back":"#9e4356"},
    "lining": {"base":"#9e4356"},
    "vest": {"base":"#73384a"},
    "cravat": {"base":"#fff5dc"},
    "ruby": {"base":"#e8687a","gloss":0.9},
    "skin": {"base":"#f7e4df"},
    "hair": {"base":"#34293d","gloss":0.4},
    "legs": {"base":"#2e223d"},
    "boots": {"base":"#1f1c26"},
    "blush": {"base":"#e8b4c0"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"cloakN","parent":"rig","kind":"node","at":[0,-1.26,-0.12]},
    {"id":"cloak","parent":"cloakN","kind":"plate","at":[0,0,0],"pts":[[-0.32,0],[0.32,0],[0.5,0.6],[0.6,1.1],[0,1.18],[-0.6,1.1],[-0.5,0.6]],"mat":"cloak"},
    {"id":"k","parent":"rig","kit":"folk","at":[0,-0.529,0],"s":1.15,"clip":"stand","mats":{"coat":"vest","trim":"lining","skin":"skin","hair":"hair","legs":"legs","boots":"boots","blush":"blush"},"over":{"hair":{"r":[0.24,0.13,0.22],"at":[-0.03,-0.1,0]},"armF":{"mat":"cloak"},"armB":{"mat":"cloak"}}},
    {"id":"collar","parent":"k.torso","kind":"cone","r":0.24,"len":0.3,"at":[-0.04,-0.36,0],"rot":[0,0,3.14],"mat":"lining","z":-3},
    {"id":"cravat","parent":"k.torso","kind":"ball","r":[0.06,0.12,0.05],"at":[0.12,-0.38,0.06],"mat":"cravat"},
    {"id":"brooch","parent":"cravat","kind":"ball","r":0.04,"at":[0.03,-0.04,0.03],"mat":"ruby"},
    {"id":"peak","parent":"k.head","kind":"plate","at":[0.1,-0.12,0.17],"pts":[[-0.1,-0.03],[0,0.06],[0.1,-0.03]],"mat":"hair","smooth":false}
  ],
  "clip": "stand",
  "clips": {
    "stand": { "ch": {
      "cloakN": {"rz":["sin",0.03,0.4,0,0]},
      "k.armF": {"rz":["sin",0.05,0.5,0,-0.2]}
    } },
    "flourish": { "ch": {
      "cloakN": {"rz":["sin",0.06,0.6,0,0],"sx":0.15},
      "k.armF": {"rz":-1.9},
      "k.armB": {"rz":0.6},
      "k.head": {"ry":0.5}
    } },
    "bow": { "ch": {
      "k.torso": {"rx":0.35,"rz":-0.25},
      "k.head": {"rz":-0.35,"y":0.08,"x":0.08},
      "k.armF": {"rz":-1.4},
      "k.armB": {"rz":0.9},
      "cloakN": {"rz":-0.15}
    } }
  }
};
