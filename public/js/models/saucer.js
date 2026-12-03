// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "saucer",
  "name": "The Lost Saucer",
  "ink": 0.045,
  "cam": {"yaw":0.25,"pitch":0.32},
  "mats": {
    "hull": {"base":"#bcd6b0","gloss":0.55},
    "hullDark": {"base":"#6f8d84"},
    "dome": {"base":"#d8fff0","gloss":0.9,"alpha":0.55},
    "light": {"base":"#d6ffb8","glow":true},
    "beam": {"base":"#c6ffe4","alpha":0.28,"ink":false},
    "alien": {"base":"#9fdc8e"},
    "alienDark": {"base":"#6fb06a"},
    "eye": {"base":"#fffdf2"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"beam","parent":"rig","kind":"cone","r":0.9,"len":1.35,"at":[0,1.55,0],"mat":"beam","z":-3},
    {"id":"belly","parent":"rig","kind":"ball","r":[1,0.24,1],"at":[0,0.14,0],"mat":"hullDark","group":"s"},
    {"id":"disc","parent":"rig","kind":"ball","r":[1.4,0.24,1.4],"at":[0,0,0],"mat":"hull","group":"s"},
    {"id":"alien","parent":"rig","kind":"ball","r":[0.26,0.28,0.24],"at":[0,-0.32,0],"mat":"alien","group":"al"},
    {"id":"antA","parent":"alien","kind":"mark","at":[0,0,0],"pts":[[-0.08,-0.22],[-0.16,-0.42],[-0.12,-0.5]],"w":0.025,"mat":"alienDark","always":true},
    {"id":"antB","parent":"alien","kind":"mark","at":[0,0,0],"pts":[[0.08,-0.22],[0.16,-0.42],[0.12,-0.5]],"w":0.025,"mat":"alienDark","always":true},
    {"id":"bobA","parent":"alien","kind":"lamp","r":0.04,"at":[-0.12,-0.52,0],"mat":"light","glow":2},
    {"id":"bobB","parent":"alien","kind":"lamp","r":0.04,"at":[0.12,-0.52,0],"mat":"light","glow":2},
    {"id":"aEyeA","parent":"alien","kind":"eye","r":0.075,"at":[-0.08,-0.04,0.2],"mat":"eye"},
    {"id":"aEyeB","parent":"alien","kind":"eye","r":0.075,"at":[0.1,-0.04,0.18],"mat":"eye"},
    {"id":"aMouth","parent":"alien","kind":"mark","at":[0,0,0.22],"pts":[[-0.06,0.1],[0.02,0.15],[0.1,0.1]],"w":0.025},
    {"id":"aArm","parent":"alien","kind":"capsule","at":[0.2,0.05,0.1],"to":[0.18,-0.28,0.05],"r0":0.045,"r1":0.04,"mat":"alien"},
    {"id":"dome","parent":"rig","kind":"ball","r":[0.62,0.48,0.62],"at":[0,-0.2,0],"mat":"dome","z":2},
    {"id":"l0","parent":"disc","kind":"lamp","r":0.07,"at":[1.18,0.06,0],"mat":"light","glow":2.2},
    {"id":"l1","parent":"disc","kind":"lamp","r":0.07,"at":[0.8343860018001261,0.06,0.834386001800126],"mat":"light","glow":2.2},
    {"id":"l2","parent":"disc","kind":"lamp","r":0.07,"at":[7.225416114969384e-17,0.06,1.18],"mat":"light","glow":2.2},
    {"id":"l3","parent":"disc","kind":"lamp","r":0.07,"at":[-0.834386001800126,0.06,0.8343860018001261],"mat":"light","glow":2.2},
    {"id":"l4","parent":"disc","kind":"lamp","r":0.07,"at":[-1.18,0.06,1.4450832229938768e-16],"mat":"light","glow":2.2},
    {"id":"l5","parent":"disc","kind":"lamp","r":0.07,"at":[-0.8343860018001262,0.06,-0.834386001800126],"mat":"light","glow":2.2},
    {"id":"l6","parent":"disc","kind":"lamp","r":0.07,"at":[-2.1676248344908148e-16,0.06,-1.18],"mat":"light","glow":2.2},
    {"id":"l7","parent":"disc","kind":"lamp","r":0.07,"at":[0.8343860018001258,0.06,-0.8343860018001262],"mat":"light","glow":2.2}
  ],
  "clip": "hover",
  "clips": {
    "hover": { "ch": {
      "rig": {"y":["sin",0.08,0.35,0,0],"rz":["sin",0.06,0.35,0.25,0]},
      "disc": {"ry":["spin",0.9]},
      "beam": {"s":["sin",0.15,0.5,0,0]},
      "aArm": {"rz":["sin",0.5,1.2,0,-0.3]},
      "alien": {"rz":["sin",0.08,0.6,0,0]},
      "antA": {"rz":["sin",0.2,1.1,0,0]},
      "antB": {"rz":["sin",0.2,1.1,0.4,0]},
      "l0": {"s":["sin",0.35,1.2,0,0]},
      "l1": {"s":["sin",0.35,1.2,0.125,0]},
      "l2": {"s":["sin",0.35,1.2,0.25,0]},
      "l3": {"s":["sin",0.35,1.2,0.375,0]},
      "l4": {"s":["sin",0.35,1.2,0.5,0]},
      "l5": {"s":["sin",0.35,1.2,0.625,0]},
      "l6": {"s":["sin",0.35,1.2,0.75,0]},
      "l7": {"s":["sin",0.35,1.2,0.875,0]}
    } }
  }
};
