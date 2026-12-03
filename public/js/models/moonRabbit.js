// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "moonRabbit",
  "name": "Mochi, the Moon Rabbit",
  "ink": 0.045,
  "cam": {"yaw":0.25,"pitch":0.22},
  "mats": {
    "moon": {"base":"#fff1b8","shade":"#e4c268","gloss":0.3},
    "moonGlow": {"base":"#fff6cc","glow":true},
    "fur": {"base":"#fbf7ee"},
    "furIn": {"base":"#f4c0c6"},
    "eyeR": {"base":"#c05a6a"},
    "wood": {"base":"#a8744e"},
    "woodDark": {"base":"#7a5038"},
    "mochi": {"base":"#fffdf6","gloss":0.6},
    "vest": {"base":"#7a8ec4"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"crescent","parent":"rig","kind":"plate","at":[0,0,0],"pts":[[-1.15,-0.4],[-0.75,0.1],[0,0.32],[0.75,0.1],[1.15,-0.4],[0.85,0.32],[0,0.6],[-0.85,0.32]],"mat":"moon"},
    {"id":"crescentBack","parent":"rig","kind":"ball","r":[0.95,0.26,0.35],"at":[0,0.33,-0.05],"mat":"moon","z":-2},
    {"id":"crater","parent":"crescent","kind":"ball","r":[0.07,0.04,0.01],"at":[-0.5,0.33,0.02],"mat":"moonGlow"},
    {"id":"mortar","parent":"rig","kind":"cyl","axis":"y","r":0.2,"r1":0.24,"len":0.24,"at":[0.4,0.05,0.1],"mat":"wood","capMat":"mochi"},
    {"id":"mortarBand","parent":"mortar","kind":"cyl","axis":"y","r":0.22,"len":0.04,"at":[0,0.04,0],"mat":"woodDark"},
    {"id":"cake","parent":"mortar","kind":"ball","r":[0.16,0.06,0.14],"at":[0,-0.13,0],"mat":"mochi"},
    {"id":"bun","parent":"rig","kind":"node","at":[-0.06,0.02,0.05]},
    {"id":"body","parent":"bun","kind":"ball","r":[0.26,0.3,0.24],"at":[0,-0.18,0],"mat":"fur","group":"r"},
    {"id":"vest","parent":"body","kind":"ball","r":[0.2,0.15,0.24],"at":[0.02,-0.05,0],"mat":"vest"},
    {"id":"foot","parent":"body","kind":"ball","r":[0.15,0.06,0.08],"at":[0.12,0.28,0.12],"mat":"fur","group":"r"},
    {"id":"tailR","parent":"body","kind":"ball","r":0.08,"at":[-0.26,0.1,0],"mat":"fur","group":"r"},
    {"id":"head","parent":"body","kind":"ball","r":[0.21,0.19,0.19],"at":[0.1,-0.36,0],"mat":"fur","group":"r"},
    {"id":"earsN","parent":"head","kind":"node","at":[-0.05,-0.15,0]},
    {"id":"earA","parent":"earsN","kind":"capsule","at":[0,0,0.07],"to":[-0.12,-0.38,0],"r0":0.06,"r1":0.05,"mat":"fur","group":"r"},
    {"id":"earB","parent":"earsN","kind":"capsule","at":[0,0,-0.07],"to":[-0.2,-0.33,0],"r0":0.06,"r1":0.05,"mat":"fur","group":"r"},
    {"id":"earIn","parent":"earsN","kind":"capsule","at":[-0.02,-0.06,0.12],"to":[-0.09,-0.26,0],"r0":0.025,"r1":0.02,"mat":"furIn"},
    {"id":"rEye","parent":"head","kind":"eye","r":0.04,"at":[0.14,-0.03,0.12],"dot":true},
    {"id":"rNose","parent":"head","kind":"ball","r":0.025,"at":[0.21,0.03,0.04],"mat":"furIn"},
    {"id":"rBlush","parent":"head","kind":"ball","r":[0.04,0.025,0.02],"at":[0.1,0.07,0.16],"mat":"furIn"},
    {"id":"armN","parent":"body","kind":"node","at":[0.08,-0.12,0.2]},
    {"id":"arm","parent":"armN","kind":"capsule","at":[0,0,0],"to":[0.2,-0.05,0],"r0":0.05,"r1":0.05,"mat":"fur"},
    {"id":"mallet","parent":"armN","kind":"capsule","at":[0.22,-0.05,0],"to":[0.12,-0.32,0],"r0":0.025,"r1":0.025,"mat":"woodDark"},
    {"id":"malletHead","parent":"mallet","kind":"cyl","axis":"x","r":0.08,"len":0.24,"at":[-0.1,-0.3,0],"mat":"wood","capMat":"woodDark"},
    {"id":"glowM","parent":"rig","kind":"lamp","r":0.05,"at":[-0.95,-0.35,0.05],"mat":"moonGlow","glow":7},
    {"id":"stars","parent":"rig","kind":"sparkle","at":[0,-0.5,0],"n":5,"r":0.08,"spread":1.2,"rate":0.5,"mat":"moonGlow"}
  ],
  "clip": "pound",
  "clips": {
    "pound": { "ch": {
      "rig": {"y":["sin",0.06,0.4,0,0],"rz":["sin",0.06,0.4,0.25,0]},
      "armN": {"rz":["sin",0.7,1.2,0,0.35]},
      "bun": {"y":["abs",-0.05,1.2,0.5,0],"rz":["sin",0.06,1.2,0,0]},
      "earsN": {"rz":["sin",0.18,1.2,0.2,0]},
      "cake": {"sy":["sin",0.25,1.2,0.25,0]},
      "glowM": {"s":["sin",0.2,0.8,0,0]}
    } }
  }
};
