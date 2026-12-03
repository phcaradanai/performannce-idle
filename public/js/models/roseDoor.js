// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "roseDoor",
  "name": "The Rose Portal",
  "event": "pinkDoor",
  "ground": 0,
  "viewScale": 0.6,
  "gameScale": 1.3,
  "sceneAt": 6,
  "ink": 0.04,
  "cam": {"yaw":0.2,"pitch":0.12},
  "mats": {
    "stone": {"base":"#d9a4ae"},
    "stoneD": {"base":"#b77a8c"},
    "portal": {"base":"#8a74a8","glow":true},
    "portal2": {"base":"#d6b8d8","glow":true},
    "leaf": {"base":"#ea8faa","back":"#c86f8a"},
    "panel": {"base":"#d6748f"},
    "glass": {"base":"#fff1c8","glow":true},
    "brass": {"base":"#f2cc70","gloss":0.8},
    "green": {"base":"#7fb07a"},
    "bloom": {"base":"#fbe2ea"},
    "bloom2": {"base":"#f4a4bc"},
    "step": {"base":"#cfc2b4"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"step","parent":"rig","kind":"box","size":[1.3,0.08,0.4],"at":[0,-0.04,0.05],"mat":"step"},
    {"id":"frame","parent":"rig","kind":"plate","at":[0,-0.08,-0.04],"pts":[[-0.6,0],[-0.6,-1.4],[-0.5543277195067721,-1.6296100594190537],[-0.4242640687119286,-1.8242640687119285],[-0.22961005941905419,-1.9543277195067716],[-1.1021821192326178e-16,-2],[0.229610059419054,-1.9543277195067719],[0.4242640687119284,-1.8242640687119285],[0.5543277195067718,-1.6296100594190541],[0.6,-1.4],[0.6,0]],"mat":"stone"},
    {"id":"portal","parent":"rig","kind":"plate","at":[0,-0.08,-0.02],"pts":[[-0.46,0],[-0.46,-1.4000000000000001],[-0.424984584955192,-1.5760343788879414],[-0.32526911934581193,-1.7252691193458118],[-0.17603437888794157,-1.824984584955192],[-8.450062914116737e-17,-1.86],[0.1760343788879414,-1.824984584955192],[0.3252691193458118,-1.725269119345812],[0.4249845849551918,-1.5760343788879418],[0.46,-1.4000000000000001],[0.46,0]],"mat":"portal"},
    {"id":"swirl","parent":"portal","kind":"sparkle","at":[0,-0.8,0.02],"n":6,"r":0.06,"spread":0.6,"rate":0.6,"mat":"portal2"},
    {"id":"hinge","parent":"rig","kind":"node","at":[-0.46,-0.08,0]},
    {"id":"leafP","parent":"hinge","kind":"plate","at":[0.46,0,0.01],"pts":[[-0.46,0],[-0.46,-1.4000000000000001],[-0.424984584955192,-1.5760343788879414],[-0.32526911934581193,-1.7252691193458118],[-0.17603437888794157,-1.824984584955192],[-8.450062914116737e-17,-1.86],[0.1760343788879414,-1.824984584955192],[0.3252691193458118,-1.725269119345812],[0.4249845849551918,-1.5760343788879418],[0.46,-1.4000000000000001],[0.46,0]],"mat":"leaf"},
    {"id":"window","parent":"leafP","kind":"ball","r":[0.13,0.13,0.02],"at":[0,-1.4,0.02],"mat":"glass"},
    {"id":"mullion","parent":"window","kind":"mark","at":[0,0,0.02],"pts":[[-0.13,0],[0.13,0]],"w":0.025,"mat":"stoneD"},
    {"id":"panelA","parent":"leafP","kind":"plate","at":[0,0,0.015],"pts":[[-0.3,-1.05],[0.3,-1.05],[0.3,-0.62],[-0.3,-0.62]],"mat":"panel","smooth":false},
    {"id":"panelB","parent":"leafP","kind":"plate","at":[0,0,0.015],"pts":[[-0.3,-0.5],[0.3,-0.5],[0.3,-0.12],[-0.3,-0.12]],"mat":"panel","smooth":false},
    {"id":"knob","parent":"leafP","kind":"ball","r":0.06,"at":[0.33,-0.9,0.05],"mat":"brass"},
    {"id":"bloom0","parent":"frame","kind":"ball","r":0.085,"at":[-0.5,-1.55,0.06],"mat":"bloom"},
    {"id":"bloom1","parent":"frame","kind":"ball","r":0.085,"at":[-0.36,-1.88,0.06],"mat":"bloom2"},
    {"id":"bloom2","parent":"frame","kind":"ball","r":0.085,"at":[0,-2.06,0.06],"mat":"bloom"},
    {"id":"bloom3","parent":"frame","kind":"ball","r":0.085,"at":[0.36,-1.88,0.06],"mat":"bloom2"},
    {"id":"bloom4","parent":"frame","kind":"ball","r":0.085,"at":[0.5,-1.55,0.06],"mat":"bloom"},
    {"id":"leaf0","parent":"frame","kind":"ball","r":[0.08,0.04,0.02],"at":[-0.44,-1.72,0.05],"rot":[0,0,0],"mat":"green"},
    {"id":"leaf1","parent":"frame","kind":"ball","r":[0.08,0.04,0.02],"at":[0.44,-1.72,0.05],"rot":[0,0,0.8],"mat":"green"},
    {"id":"leaf2","parent":"frame","kind":"ball","r":[0.08,0.04,0.02],"at":[-0.2,-2.02,0.05],"rot":[0,0,1.6],"mat":"green"},
    {"id":"leaf3","parent":"frame","kind":"ball","r":[0.08,0.04,0.02],"at":[0.2,-2.02,0.05],"rot":[0,0,2.4000000000000004],"mat":"green"}
  ],
  "clip": "closed",
  "clips": {
    "closed": { "ch": {
      "swirl": {"vis":-1}
    } },
    "open": { "ch": {
      "hinge": {"ry":1.15},
      "portal": {"s":["sin",0.01,0.5,0,0]}
    } }
  }
};
