// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "quill",
  "name": "Bramble, the Hedgehog Postie",
  "ink": 0.045,
  "cam": {"yaw":0.3,"pitch":0.12},
  "mats": {
    "spines": {"base":"#8a6a52"},
    "spinesDark": {"base":"#6a5040"},
    "face": {"base":"#f0d6b2"},
    "nose": {"base":"#3b2f38","gloss":0.8},
    "blush": {"base":"#f08f86"},
    "bag": {"base":"#c97b4e"},
    "strap": {"base":"#8a4f38"},
    "letter": {"base":"#fbf6ea"},
    "stamp": {"base":"#e8715d"},
    "cap": {"base":"#4e7cb0"},
    "capBill": {"base":"#2f5582"},
    "foot": {"base":"#d9b48e"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"legB","parent":"rig","kind":"node","at":[-0.02,0.28,-0.12]},
    {"id":"footB","parent":"legB","kind":"capsule","at":[0,0,0],"to":[0.05,0.22,0],"r0":0.06,"r1":0.07,"mat":"foot"},
    {"id":"armB","parent":"rig","kind":"capsule","at":[0.12,0.02,-0.25],"to":[0.1,0.2,0],"r0":0.05,"r1":0.05,"mat":"face"},
    {"id":"body","parent":"rig","kind":"ball","r":[0.42,0.4,0.36],"at":[0,0,0],"mat":"spines","group":"b"},
    {"id":"sp0","parent":"body","kind":"cone","r":0.12,"len":0.2,"at":[-0.24599999999999997,-0.205,-0.12],"rot":[0,0,-0.8760580505981934],"mat":"spines","group":"b"},
    {"id":"sp1","parent":"body","kind":"cone","r":0.12,"len":0.2,"at":[-0.041,-0.328,0],"rot":[0,0,-0.12435499454676144],"mat":"spinesDark","group":"b"},
    {"id":"sp2","parent":"body","kind":"cone","r":0.12,"len":0.2,"at":[0.164,-0.29519999999999996,0.12],"rot":[0,0,0.507098504392337],"mat":"spines","group":"b"},
    {"id":"sp3","parent":"body","kind":"cone","r":0.12,"len":0.2,"at":[-0.3444,0.016399999999999998,-0.12],"rot":[0,0,-1.6183794300718801],"mat":"spinesDark","group":"b"},
    {"id":"sp4","parent":"body","kind":"cone","r":0.12,"len":0.2,"at":[-0.29519999999999996,0.205,0],"rot":[0,0,-2.177783990841305],"mat":"spines","group":"b"},
    {"id":"sp5","parent":"body","kind":"cone","r":0.12,"len":0.2,"at":[-0.12299999999999998,-0.29519999999999996,0.12],"rot":[0,0,-0.39479111969976155],"mat":"spinesDark","group":"b"},
    {"id":"face","parent":"body","kind":"ball","r":[0.26,0.28,0.26],"at":[0.22,0.02,0.06],"mat":"face","group":"f"},
    {"id":"snout","parent":"face","kind":"ball","r":[0.15,0.09,0.1],"at":[0.2,0.03,0],"mat":"face","group":"f"},
    {"id":"nose","parent":"snout","kind":"ball","r":0.05,"at":[0.13,-0.02,0],"mat":"nose"},
    {"id":"eye","parent":"face","kind":"eye","r":0.05,"at":[0.14,-0.08,0.17],"dot":true},
    {"id":"blush","parent":"face","kind":"ball","r":[0.05,0.03,0.02],"at":[0.1,0.07,0.22],"mat":"blush"},
    {"id":"smile","parent":"face","kind":"mark","at":[0,0,0.2],"pts":[[0.14,0.1],[0.2,0.14],[0.27,0.11]],"w":0.025},
    {"id":"cap","parent":"body","kind":"ball","r":[0.24,0.1,0.22],"at":[0.1,-0.36,0],"mat":"cap"},
    {"id":"bill","parent":"cap","kind":"ball","r":[0.14,0.03,0.15],"at":[0.18,0.05,0],"mat":"capBill"},
    {"id":"strap","parent":"body","kind":"mark","at":[0,0,0.3],"pts":[[0.12,-0.3],[-0.05,0],[-0.2,0.22]],"w":0.05,"mat":"strap"},
    {"id":"bagN","parent":"body","kind":"node","at":[-0.18,0.24,0.3]},
    {"id":"bag","parent":"bagN","kind":"box","size":[0.34,0.26,0.14],"at":[0,0.08,0],"mat":"bag"},
    {"id":"flap","parent":"bag","kind":"plate","at":[0,-0.13,0.075],"pts":[[-0.17,0],[0.17,0],[0.12,0.12],[-0.12,0.12]],"mat":"strap","smooth":false},
    {"id":"letterA","parent":"bag","kind":"plate","at":[-0.04,-0.15,0],"rot":[0,0,-0.2],"pts":[[-0.08,0],[0.08,0],[0.08,-0.12],[-0.08,-0.12]],"mat":"letter","smooth":false,"z":-1},
    {"id":"stampA","parent":"letterA","kind":"plate","at":[0.04,-0.09,0.01],"pts":[[-0.025,0],[0.025,0],[0.025,-0.03],[-0.025,-0.03]],"mat":"stamp","smooth":false},
    {"id":"legF","parent":"rig","kind":"node","at":[0.02,0.28,0.12]},
    {"id":"footF","parent":"legF","kind":"capsule","at":[0,0,0],"to":[0.05,0.22,0],"r0":0.06,"r1":0.07,"mat":"foot"},
    {"id":"armF","parent":"rig","kind":"capsule","at":[0.15,0.02,0.3],"to":[0.12,0.2,0],"r0":0.05,"r1":0.05,"mat":"face","z":2}
  ],
  "clip": "trot",
  "clips": {
    "trot": { "ch": {
      "rig": {"y":["abs",-0.08,2.6,0,0],"rz":["sin",0.05,2.6,0,0]},
      "legF": {"rz":["sin",0.9,2.6,0,-0.1]},
      "legB": {"rz":["sin",0.9,2.6,0.5,-0.1]},
      "armF": {"rz":["sin",0.6,2.6,0.5,-0.3]},
      "armB": {"rz":["sin",0.6,2.6,0,-0.3]},
      "bagN": {"rz":["sin",0.18,2.6,0.3,0]},
      "letterA": {"rz":["sin",0.12,2.6,0.6,0]},
      "cap": {"rz":["sin",0.05,2.6,0.2,0]}
    } }
  }
};
