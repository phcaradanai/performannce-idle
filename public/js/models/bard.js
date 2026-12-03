// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "bard",
  "name": "Fennel, the Lute Player",
  "event": "concert",
  "ground": 0,
  "viewScale": 0.85,
  "gameScale": 1.33,
  "sceneAt": 14,
  "ink": 0.045,
  "cam": {"yaw":0.55,"pitch":0.1},
  "mats": {
    "coat": {"base":"teal"},
    "trim": {"base":"cream"},
    "skin": {"base":"#f1c7a0"},
    "skin2": {"base":"#c98d64"},
    "skin3": {"base":"#8f5f45"},
    "blush": {"base":"#f08f86"},
    "boots": {"base":"#4a3646"},
    "hair": {"base":"#3e3040"},
    "hat": {"base":"mustard"},
    "plumeM": {"base":"coral"},
    "legs": {"base":"#5a4a5e"},
    "lute": {"base":"#c98a4e","gloss":0.5},
    "luteD": {"base":"#8a5a38"},
    "string": {"base":"#f4e6c8"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"p","parent":"rig","kit":"folk","at":[0,-0.45,0],"s":1,"clip":"stand","mats":{"coat":"coat","trim":"trim","skin":"skin2","hair":"hair","legs":"legs","boots":"boots","blush":"blush"}},
    {"id":"hat","parent":"p.head","kind":"ball","r":[0.27,0.09,0.25],"at":[-0.02,-0.16,0],"rot":[0,0,-0.1],"mat":"hat"},
    {"id":"hatPlume","parent":"hat","kind":"ball","r":[0.18,0.05,0.04],"at":[-0.2,-0.08,0.1],"rot":[0,0,0.6],"mat":"plumeM"},
    {"id":"luteN","parent":"p.torso","kind":"node","at":[0.18,-0.2,0.16]},
    {"id":"luteBody","parent":"luteN","kind":"ball","r":[0.2,0.17,0.08],"at":[0,0,0],"rot":[0,0,-0.5],"mat":"lute","z":3},
    {"id":"luteHole","parent":"luteBody","kind":"ball","r":[0.05,0.05,0.01],"at":[0.03,-0.02,0.07],"mat":"luteD","z":3},
    {"id":"luteNeck","parent":"luteN","kind":"capsule","at":[0.12,-0.08,0.02],"to":[0.32,-0.26,0],"r0":0.03,"r1":0.025,"mat":"luteD","z":3},
    {"id":"notes","parent":"luteN","kind":"sparkle","at":[0.2,-0.5,0],"n":3,"r":0.06,"spread":0.4,"rate":0.7,"mat":"string"}
  ],
  "clip": "play",
  "clips": {
    "stand": { "ch": {

    } },
    "play": { "ch": {
      "p.armF": {"rz":["sin",0.25,2.4,0,-0.7]},
      "p.armB": {"rz":-1.3},
      "p.head": {"rz":["sin",0.08,0.6,0,0.05]},
      "p.torso": {"sy":["sin",0.02,1.2,0,0]},
      "luteN": {"rz":["sin",0.05,0.6,0,0]}
    } }
  }
};
