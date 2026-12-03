// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "ember",
  "name": "Ember, the Fox-Hood Rival",
  "event": "rivalDuel",
  "ground": 0,
  "viewScale": 0.9,
  "gameScale": 1.1,
  "sceneAt": 4,
  "ink": 0.045,
  "cam": {"yaw":0.45,"pitch":0.1},
  "mats": {
    "jacket": {"base":"#cf5b52"},
    "sash": {"base":"#f0b84e"},
    "pants": {"base":"#9b3d3a"},
    "skin": {"base":"#e8b090"},
    "hood": {"base":"#d96a3e"},
    "hoodIn": {"base":"#fbf3df"},
    "hair": {"base":"#5a3c30"},
    "boots": {"base":"#3d313d"},
    "blush": {"base":"#f08f86"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"k","parent":"rig","kit":"folk","at":[0,-0.4968000000000001,0],"s":1.08,"clip":"stand","mats":{"coat":"jacket","trim":"sash","skin":"skin","hair":"hood","legs":"pants","boots":"boots","blush":"blush"},"over":{"hair":{"r":[0.26,0.2,0.24],"at":[-0.05,-0.05,0]}}},
    {"id":"earA","parent":"k.head","kind":"cone","r":0.08,"len":0.22,"at":[-0.05,-0.2,0.11],"rot":[0,0,-0.25],"mat":"hood"},
    {"id":"earB","parent":"k.head","kind":"cone","r":0.08,"len":0.22,"at":[-0.05,-0.2,-0.11],"rot":[0,0,-0.25],"mat":"hood"},
    {"id":"earIn","parent":"earA","kind":"cone","r":0.04,"len":0.14,"at":[0.02,-0.02,0.04],"mat":"hoodIn"},
    {"id":"fringe","parent":"k.head","kind":"ball","r":[0.08,0.05,0.12],"at":[0.17,-0.12,0.02],"mat":"hair"},
    {"id":"tail","parent":"k.torso","kind":"capsule","at":[-0.15,-0.05,-0.05],"to":[-0.35,0.15,0],"r0":0.08,"r1":0.05,"mat":"hood"},
    {"id":"tailTip","parent":"tail","kind":"ball","r":0.07,"at":[-0.36,0.16,0],"mat":"hoodIn"}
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
      "tail": {"rz":["sin",0.2,1.4,0,0]}
    } },
    "punch": { "ch": {
      "k.armF": {"rz":-1.6},
      "k.armB": {"rz":-0.4},
      "k.legF": {"rz":-0.5},
      "k.legB": {"rz":0.45},
      "k.torso": {"rz":-0.22,"x":0.06},
      "tail": {"rz":["sin",0.2,1.4,0,0]}
    } },
    "kick": { "ch": {
      "k.legF": {"rz":-1.5},
      "k.legB": {"rz":0.25},
      "k.armF": {"rz":-0.6},
      "k.armB": {"rz":0.5},
      "k.torso": {"rz":0.2},
      "tail": {"rz":["sin",0.2,1.4,0,0]}
    } },
    "clash": { "ch": {
      "k.armF": {"rz":-1.55},
      "k.armB": {"rz":-1.3},
      "k.legF": {"rz":-0.6},
      "k.legB": {"rz":0.6},
      "k.torso": {"rz":-0.3,"x":["sin",0.015,9,0,0]},
      "tail": {"rz":["sin",0.2,1.4,0,0]}
    } },
    "uppercut": { "ch": {
      "rig": {"y":-0.55},
      "k.armF": {"rz":-2.95},
      "k.armB": {"rz":0.4},
      "k.legF": {"rz":-0.9},
      "k.legB": {"rz":0.5},
      "k.torso": {"rz":-0.1},
      "tail": {"rz":["sin",0.2,1.4,0,0]}
    } },
    "ko": { "ch": {
      "rig": {"rz":-1.35,"y":-0.15},
      "k.armF": {"rz":-2.2},
      "k.armB": {"rz":-2.6},
      "k.legF": {"rz":-0.4},
      "k.head": {"rz":["sin",0.1,1.5,0,0]},
      "tail": {"rz":["sin",0.2,1.4,0,0]}
    } },
    "spin": { "ch": {
      "rig": {"ry":["spin",14]},
      "k.armF": {"rz":-1.5},
      "k.armB": {"rz":-1.5},
      "k.legF": {"rz":-1.2},
      "tail": {"rz":["sin",0.2,1.4,0,0]}
    } }
  }
};
