// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "fish",
  "name": "The Sky Koi",
  "ink": 0.045,
  "cam": {"yaw":0.3,"pitch":0.25},
  "mats": {
    "koi": {"base":"#fbf3e6","gloss":0.5},
    "orange": {"base":"#f08a4b"},
    "fin": {"base":"#f6c6a0","back":"#e8a882","alpha":0.85},
    "eyeM": {"base":"#ffffff"},
    "mouth": {"base":"#e8a0a0"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"finB","parent":"rig","kind":"plate","at":[0.15,0.15,-0.16],"pts":[[0,0],[-0.1,0.25],[-0.32,0.22]],"mat":"fin"},
    {"id":"body","parent":"rig","kind":"ball","r":[0.62,0.26,0.22],"at":[0,0,0],"mat":"koi","group":"k"},
    {"id":"tailN","parent":"rig","kind":"node","at":[-0.5,0,0]},
    {"id":"tailRoot","parent":"tailN","kind":"ball","r":[0.25,0.14,0.12],"at":[-0.12,0,0],"mat":"koi","group":"k"},
    {"id":"tail","parent":"tailN","kind":"plate","at":[-0.3,0,0],"pts":[[0.05,0],[-0.35,-0.32],[-0.5,-0.28],[-0.32,0],[-0.5,0.3],[-0.35,0.32]],"mat":"fin"},
    {"id":"spot1","parent":"body","kind":"ball","r":[0.2,0.14,0.06],"at":[0.12,-0.1,0.17],"mat":"orange"},
    {"id":"spot2","parent":"body","kind":"ball","r":[0.14,0.11,0.05],"at":[-0.25,-0.02,0.18],"mat":"orange"},
    {"id":"crown","parent":"body","kind":"ball","r":[0.12,0.08,0.12],"at":[0.4,-0.17,0],"mat":"orange"},
    {"id":"dorsal","parent":"body","kind":"plate","at":[0,-0.22,0],"pts":[[0.2,0],[-0.05,-0.2],[-0.35,-0.12],[-0.3,0.02]],"mat":"fin","z":-1},
    {"id":"kEye","parent":"body","kind":"eye","r":0.05,"at":[0.44,-0.06,0.14],"dot":true},
    {"id":"mouthO","parent":"body","kind":"ball","r":[0.03,0.035,0.03],"at":[0.61,0.04,0.03],"mat":"mouth"},
    {"id":"barbel","parent":"body","kind":"mark","at":[0,0,0.1],"pts":[[0.56,0.06],[0.66,0.16],[0.6,0.26]],"w":0.015,"mat":"orange","always":true},
    {"id":"finF","parent":"rig","kind":"plate","at":[0.18,0.15,0.18],"pts":[[0,0],[-0.1,0.28],[-0.34,0.24]],"mat":"fin","z":2},
    {"id":"bubbles","parent":"rig","kind":"sparkle","at":[0.9,-0.1,0],"n":3,"r":0.05,"spread":0.3,"rate":0.6,"mat":"koi"}
  ],
  "clip": "swim",
  "clips": {
    "swim": { "ch": {
      "rig": {"y":["sin",0.05,0.6,0,0],"rz":["sin",0.05,0.6,0.25,0]},
      "tailN": {"ry":["sin",0.55,1.1,0,0]},
      "body": {"ry":["sin",0.08,1.1,0.5,0]},
      "finF": {"rx":["sin",0.5,1.1,0.2,0],"rz":["sin",0.2,1.1,0,0]},
      "finB": {"rx":["sin",0.5,1.1,0.7,0],"rz":["sin",0.2,1.1,0.5,0]},
      "barbel": {"rz":["sin",0.25,0.8,0,0]},
      "dorsal": {"sy":["sin",0.08,1.1,0,0]}
    } }
  }
};
