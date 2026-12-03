// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "sorrel",
  "name": "Sorrel, the White-Jacket Rival",
  "event": "rivalDuel",
  "ground": 0,
  "viewScale": 0.9,
  "gameScale": 1.1,
  "sceneAt": 4,
  "ink": 0.045,
  "cam": {"yaw":0.45,"pitch":0.1},
  "mats": {
    "jacket": {"base":"#f4eee6"},
    "quilt": {"base":"#cfc5bc"},
    "sash": {"base":"#4fa39a"},
    "pants": {"base":"#e6ddd2"},
    "skin": {"base":"#f2c8a8"},
    "hair": {"base":"#43343e"},
    "boots": {"base":"#3d313d"},
    "blush": {"base":"#f08f86"},
    "ribbon": {"base":"#4fa39a","back":"#3d8078"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"k","parent":"rig","kit":"folk","at":[0,-0.4968000000000001,0],"s":1.08,"clip":"stand","mats":{"coat":"jacket","trim":"sash","skin":"skin","hair":"hair","legs":"pants","boots":"boots","blush":"blush"}},
    {"id":"quilt","parent":"k.torso","kind":"mark","at":[0,0,0.16],"pts":[[-0.1,-0.42],[0.05,-0.3],[-0.1,-0.18],[0.05,-0.08]],"w":0.025,"mat":"quilt"},
    {"id":"topknot","parent":"k.head","kind":"ball","r":0.1,"at":[-0.08,-0.24,0],"mat":"hair"},
    {"id":"knotTie","parent":"topknot","kind":"plate","at":[-0.05,0.02,0],"pts":[[0,0],[-0.3,0.05],[-0.26,0.14]],"mat":"ribbon"}
  ],
  "clip": "stance",
  "clips": {
    "stance": { "ch": {
      "rig": {"y":["abs",-0.03,1.8,0,0]},
      "k.armF": {"rz":["sin",0.08,1.8,0,-1.2]},
      "k.armB": {"rz":-0.9},
      "k.legF": {"rz":-0.35},
      "k.legB": {"rz":0.3},
      "k.torso": {"rz":-0.08},
      "knotTie": {"rz":["sin",0.25,2.2,0,0]}
    } },
    "punch": { "ch": {
      "k.armF": {"rz":-1.6},
      "k.armB": {"rz":-0.4},
      "k.legF": {"rz":-0.5},
      "k.legB": {"rz":0.45},
      "k.torso": {"rz":-0.22,"x":0.06},
      "knotTie": {"rz":["sin",0.25,2.2,0,0]}
    } },
    "kick": { "ch": {
      "k.legF": {"rz":-1.5},
      "k.legB": {"rz":0.25},
      "k.armF": {"rz":-0.6},
      "k.armB": {"rz":0.5},
      "k.torso": {"rz":0.2},
      "knotTie": {"rz":["sin",0.25,2.2,0,0]}
    } },
    "clash": { "ch": {
      "k.armF": {"rz":-1.55},
      "k.armB": {"rz":-1.3},
      "k.legF": {"rz":-0.6},
      "k.legB": {"rz":0.6},
      "k.torso": {"rz":-0.3,"x":["sin",0.015,9,0,0]},
      "knotTie": {"rz":["sin",0.25,2.2,0,0]}
    } },
    "uppercut": { "ch": {
      "rig": {"y":-0.55},
      "k.armF": {"rz":-2.95},
      "k.armB": {"rz":0.4},
      "k.legF": {"rz":-0.9},
      "k.legB": {"rz":0.5},
      "k.torso": {"rz":-0.1},
      "knotTie": {"rz":["sin",0.25,2.2,0,0]}
    } },
    "ko": { "ch": {
      "rig": {"rz":-1.35,"y":-0.15},
      "k.armF": {"rz":-2.2},
      "k.armB": {"rz":-2.6},
      "k.legF": {"rz":-0.4},
      "k.head": {"rz":["sin",0.1,1.5,0,0]},
      "knotTie": {"rz":["sin",0.25,2.2,0,0]}
    } },
    "spin": { "ch": {
      "rig": {"ry":["spin",14]},
      "k.armF": {"rz":-1.5},
      "k.armB": {"rz":-1.5},
      "k.legF": {"rz":-1.2},
      "knotTie": {"rz":["sin",0.25,2.2,0,0]}
    } }
  }
};
