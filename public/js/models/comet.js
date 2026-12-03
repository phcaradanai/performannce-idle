// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "comet",
  "name": "Pip the Comet",
  "ink": 0.04,
  "cam": {"yaw":0.2,"pitch":0.1},
  "mats": {
    "ice": {"base":"#d8f2fb","gloss":0.7},
    "iceDark": {"base":"#93bfe0"},
    "tail": {"base":"#bfe6ff","alpha":0.5,"ink":false},
    "tail2": {"base":"#eaf8ff","alpha":0.65,"ink":false},
    "spark": {"base":"#fff7d0","glow":true},
    "blush": {"base":"#f6b3c4"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"tail1","parent":"rig","kind":"plate","at":[0,0,-0.1],"pts":[[0.1,-0.3],[-1.2,-0.42],[-2.6,-0.1],[-1.4,0],[-2.4,0.35],[-1.1,0.32],[0.1,0.3]],"mat":"tail","z":-3},
    {"id":"tail2","parent":"rig","kind":"plate","at":[0,0,-0.05],"pts":[[0.1,-0.18],[-1,-0.2],[-1.9,0.02],[-1,0.16],[0.1,0.18]],"mat":"tail2","z":-2},
    {"id":"core","parent":"rig","kind":"ball","r":[0.36,0.33,0.32],"at":[0.1,0,0],"mat":"ice","group":"c"},
    {"id":"lump","parent":"core","kind":"ball","r":[0.16,0.14,0.15],"at":[-0.2,-0.18,0.08],"mat":"ice","group":"c"},
    {"id":"lump2","parent":"core","kind":"ball","r":[0.12,0.1,0.12],"at":[-0.12,0.22,0.12],"mat":"iceDark","group":"c"},
    {"id":"eyeA","parent":"core","kind":"mark","at":[0,0,0.3],"pts":[[0.02,-0.04],[0.07,-0.01],[0.12,-0.04]],"w":0.025},
    {"id":"eyeB","parent":"core","kind":"mark","at":[0,0,0.3],"pts":[[0.18,-0.04],[0.23,-0.01],[0.28,-0.04]],"w":0.025},
    {"id":"blush","parent":"core","kind":"ball","r":[0.05,0.03,0.02],"at":[0.22,0.06,0.28],"mat":"blush"},
    {"id":"mouth","parent":"core","kind":"ball","r":[0.025,0.03,0.02],"at":[0.16,0.1,0.3],"mat":"iceDark"},
    {"id":"glitter","parent":"rig","kind":"sparkle","at":[-0.9,0,0],"n":8,"r":0.12,"spread":1.2,"rate":0.9,"trail":1.2,"mat":"spark","z":-1},
    {"id":"glow","parent":"core","kind":"lamp","r":0.06,"at":[0.32,-0.12,0.2],"mat":"spark","glow":6}
  ],
  "clip": "streak",
  "clips": {
    "streak": { "ch": {
      "rig": {"y":["sin",0.05,0.5,0,0],"rz":["sin",0.05,0.5,0.25,-0.1]},
      "tail1": {"sy":["sin",0.12,1.3,0,0],"rz":["sin",0.03,0.8,0,0]},
      "tail2": {"sy":["sin",0.1,1.7,0.3,0]},
      "core": {"rz":["sin",0.15,0.25,0,0]},
      "glow": {"s":["sin",0.3,1.4,0,0]}
    } }
  }
};
