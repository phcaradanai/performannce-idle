// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "shambler",
  "name": "A Snack-Hungry Shambler",
  "event": "lastPatrol",
  "ground": 0,
  "viewScale": 0.85,
  "gameScale": 1.1,
  "sceneAt": 3,
  "ink": 0.045,
  "cam": {"yaw":0.35,"pitch":0.1},
  "mats": {
    "tee": {"base":"#e0b457"},
    "pants": {"base":"#7b6a5c"},
    "skin": {"base":"#a9c99b"},
    "skinD": {"base":"#86a67c"},
    "hair": {"base":"#6a7a5a"},
    "boots": {"base":"#5a4e5a"},
    "blush": {"base":"#c9d99b"},
    "cone": {"base":"#f08a4b"},
    "stripe": {"base":"#fbf3df"},
    "party": {"base":"#b9a5d6"},
    "bowler": {"base":"#3d313d"},
    "tie": {"base":"#d95b58"},
    "star": {"base":"#ffe078","glow":true}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"k","parent":"rig","kit":"folk","at":[0,-0.5060000000000001,0],"s":1.1,"clip":"stand","mats":{"coat":"tee","trim":"pants","skin":"skin","hair":"hair","legs":"pants","boots":"boots","blush":"blush"}},
    {"id":"brow","parent":"k.head","kind":"mark","at":[0,0,0.18],"pts":[[0.1,-0.07],[0.2,-0.05]],"w":0.025,"mat":"skinD"},
    {"id":"tuft","parent":"k.head","kind":"cone","r":0.06,"len":0.16,"at":[-0.02,-0.2,0],"rot":[0,0,0.4],"mat":"hair"},
    {"id":"hatCone","parent":"k.head","kind":"cone","r":0.17,"len":0.34,"at":[-0.02,-0.15,0],"rot":[0,0,-0.15],"mat":"cone"},
    {"id":"coneStripe","parent":"hatCone","kind":"cyl","axis":"y","r":0.105,"len":0.05,"at":[0,-0.14,0],"mat":"stripe"},
    {"id":"hatParty","parent":"k.head","kind":"cone","r":0.1,"len":0.3,"at":[0.02,-0.18,0],"rot":[0,0,0.3],"mat":"party"},
    {"id":"partyPom","parent":"hatParty","kind":"ball","r":0.045,"at":[0,-0.3,0],"mat":"stripe"},
    {"id":"hatBun","parent":"k.head","kind":"ball","r":0.1,"at":[-0.08,-0.22,0],"mat":"hair"},
    {"id":"hatBowler","parent":"k.head","kind":"cyl","axis":"y","r":0.17,"r1":0.15,"len":0.16,"at":[-0.01,-0.2,0],"mat":"bowler"},
    {"id":"bowlerBrim","parent":"hatBowler","kind":"cyl","axis":"y","r":0.27,"len":0.025,"at":[0,0.07,0],"mat":"bowler"},
    {"id":"tie","parent":"k.torso","kind":"plate","at":[0.15,-0.4,0.1],"pts":[[-0.03,0],[0.03,0],[0.04,0.22],[0,0.27],[-0.04,0.22]],"mat":"tie","smooth":false},
    {"id":"daze","parent":"k.head","kind":"sparkle","at":[0,-0.35,0],"n":3,"r":0.06,"spread":0.3,"rate":1.4,"mat":"star"}
  ],
  "clip": "shamble",
  "clips": {
    "shamble": { "ch": {
      "daze": {"vis":-1},
      "k.armF": {"rz":["sin",0.12,0.9,0,-1.45]},
      "k.armB": {"rz":["sin",0.12,0.9,0.5,-1.35]},
      "k.legF": {"rz":["sin",0.35,0.9,0,0]},
      "k.legB": {"rz":["sin",0.3,0.9,0.5,0.1]},
      "k.torso": {"rz":["sin",0.05,0.9,0,-0.2],"y":["abs",-0.03,0.9,0,0]},
      "k.head": {"rz":["sin",0.15,0.45,0,0.25],"y":0.06}
    } },
    "daze": { "ch": {
      "k.armF": {"rz":["sin",0.3,0.6,0,-0.6]},
      "k.armB": {"rz":["sin",0.3,0.6,0.5,-0.4]},
      "k.head": {"rz":["sin",0.25,0.8,0,0],"y":0.06},
      "rig": {"rz":["sin",0.08,0.8,0,0]}
    } },
    "trip": { "ch": {
      "daze": {"vis":-1},
      "rig": {"rz":1.35,"y":-0.1},
      "k.armF": {"rz":-2.6},
      "k.armB": {"rz":-2.4},
      "k.legF": {"rz":0.5}
    } }
  }
};
