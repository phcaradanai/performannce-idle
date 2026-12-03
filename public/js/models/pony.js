// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "pony",
  "name": "Clover, the Troupe Pony",
  "event": "concert",
  "ground": 0,
  "viewScale": 0.6,
  "gameScale": 1.4,
  "sceneAt": 1,
  "ink": 0.045,
  "cam": {"yaw":0.3,"pitch":0.12},
  "mats": {
    "coat": {"base":"#f0d9ae"},
    "coatD": {"base":"#d9bf92"},
    "spot": {"base":"#c99a6a"},
    "mane": {"base":"#b0704e"},
    "hoof": {"base":"#4a3646"},
    "blanket": {"base":"lavender"},
    "trim": {"base":"gold"},
    "muzzle": {"base":"#f0c8c0"},
    "plume": {"base":"rose"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"legBF","parent":"rig","kind":"node","at":[-0.5,-0.95,-0.16]},
    {"id":"legBFL","parent":"legBF","kind":"capsule","at":[0,0,0],"to":[0,0.88,0],"r0":0.1,"r1":0.07,"mat":"coatD"},
    {"id":"legBFH","parent":"legBF","kind":"ball","r":[0.08,0.05,0.07],"at":[0.02,0.9,0],"mat":"hoof"},
    {"id":"legFF","parent":"rig","kind":"node","at":[0.38,-0.95,-0.16]},
    {"id":"legFFL","parent":"legFF","kind":"capsule","at":[0,0,0],"to":[0,0.88,0],"r0":0.1,"r1":0.07,"mat":"coatD"},
    {"id":"legFFH","parent":"legFF","kind":"ball","r":[0.08,0.05,0.07],"at":[0.02,0.9,0],"mat":"hoof"},
    {"id":"tailN","parent":"rig","kind":"node","at":[-0.62,-1.15,0]},
    {"id":"tail","parent":"tailN","kind":"capsule","at":[0,0,0],"to":[-0.22,0.55,0],"r0":0.09,"r1":0.05,"mat":"mane"},
    {"id":"body","parent":"rig","kind":"ball","r":[0.74,0.37,0.33],"at":[0,-1.08,0],"mat":"coat","group":"p"},
    {"id":"spot1","parent":"body","kind":"ball","r":[0.13,0.11,0.04],"at":[-0.25,-0.05,0.27],"mat":"spot"},
    {"id":"blanket","parent":"body","kind":"ball","r":[0.25,0.17,0.33],"at":[-0.03,-0.2,0],"mat":"blanket"},
    {"id":"blanketTrim","parent":"blanket","kind":"mark","at":[0,0,0.3],"pts":[[-0.22,0.05],[0,0.12],[0.22,0.05]],"w":0.04,"mat":"trim"},
    {"id":"neckN","parent":"rig","kind":"node","at":[0.5,-1.2,0]},
    {"id":"neck","parent":"neckN","kind":"capsule","at":[0,0,0],"to":[0.3,-0.48,0],"r0":0.17,"r1":0.14,"mat":"coat","group":"p"},
    {"id":"maneP","parent":"neckN","kind":"plate","at":[0,0,0.02],"pts":[[-0.12,-0.08],[0.12,-0.5],[0.24,-0.58],[0.12,-0.38],[-0.02,-0.08]],"mat":"mane"},
    {"id":"headN","parent":"neckN","kind":"node","at":[0.33,-0.52,0]},
    {"id":"head","parent":"headN","kind":"capsule","at":[0,0,0],"to":[0.3,0.22,0],"r0":0.16,"r1":0.12,"mat":"coat","group":"p"},
    {"id":"muzzle","parent":"headN","kind":"ball","r":[0.12,0.1,0.12],"at":[0.32,0.24,0],"mat":"muzzle"},
    {"id":"ear","parent":"headN","kind":"cone","r":0.06,"len":0.2,"at":[-0.05,-0.12,0.06],"rot":[0,0,-0.3],"mat":"coat"},
    {"id":"pEye","parent":"headN","kind":"eye","r":0.04,"at":[0.1,-0.02,0.13],"dot":true},
    {"id":"plume","parent":"headN","kind":"ball","r":[0.06,0.14,0.05],"at":[-0.04,-0.22,0],"rot":[0,0,-0.4],"mat":"plume"},
    {"id":"legBN","parent":"rig","kind":"node","at":[-0.32,-0.95,0.16]},
    {"id":"legBNL","parent":"legBN","kind":"capsule","at":[0,0,0],"to":[0,0.88,0],"r0":0.1,"r1":0.07,"mat":"coat"},
    {"id":"legBNH","parent":"legBN","kind":"ball","r":[0.08,0.05,0.07],"at":[0.02,0.9,0],"mat":"hoof"},
    {"id":"legFN","parent":"rig","kind":"node","at":[0.55,-0.95,0.16]},
    {"id":"legFNL","parent":"legFN","kind":"capsule","at":[0,0,0],"to":[0,0.88,0],"r0":0.1,"r1":0.07,"mat":"coat"},
    {"id":"legFNH","parent":"legFN","kind":"ball","r":[0.08,0.05,0.07],"at":[0.02,0.9,0],"mat":"hoof"}
  ],
  "clip": "walk",
  "clips": {
    "walk": { "ch": {
      "rig": {"y":["abs",-0.04,2.2,0,0]},
      "legBF": {"rz":["sin",0.3,1.1,0,0]},
      "legFF": {"rz":["sin",0.3,1.1,0.5,0]},
      "legBN": {"rz":["sin",0.3,1.1,0.5,0]},
      "legFN": {"rz":["sin",0.3,1.1,0,0]},
      "neckN": {"rz":["sin",0.06,2.2,0,0]},
      "tailN": {"rz":["sin",0.2,1.1,0,0]},
      "plume": {"rz":["sin",0.2,2.2,0.2,0]}
    } },
    "graze": { "ch": {
      "neckN": {"rz":["keys",9,[[0,0],[0.35,0],[0.5,0.85],[0.8,0.85],[0.95,0]]]},
      "headN": {"rz":["keys",9,[[0,0],[0.35,0],[0.5,0.45],[0.8,0.45],[0.95,0]]]},
      "tailN": {"rz":["sin",0.15,0.35,0,0]},
      "ear": {"rz":["sin",0.15,0.4,0,0]}
    } }
  }
};
