// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "clockworkOwl",
  "name": "The Wind-Up Owl",
  "ink": 0.045,
  "cam": {"yaw":0.45,"pitch":0.12},
  "mats": {
    "brass": {"base":"#d8a24c","gloss":0.7},
    "copper": {"base":"#c07a4e","gloss":0.6},
    "plate": {"base":"#f3e2b8","gloss":0.4},
    "steel": {"base":"#8a8ca0","gloss":0.8},
    "wingM": {"base":"#c99a5a","back":"#a87a44"},
    "eye": {"base":"#fffaf0"},
    "lens": {"base":"#9fd6e8","gloss":0.9},
    "beak": {"base":"#e8a04a"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"wingB","parent":"rig","kind":"plate","at":[-0.05,-0.15,-0.3],"pts":[[0.1,0],[-0.4,-0.25],[-1.1,-0.05],[-0.8,0.12],[-0.9,0.25],[-0.3,0.3]],"mat":"wingM"},
    {"id":"body","parent":"rig","kind":"ball","r":[0.45,0.55,0.42],"at":[0,0,0],"mat":"brass","group":"b"},
    {"id":"tuftA","parent":"body","kind":"cone","r":0.09,"len":0.22,"at":[0.05,-0.42,0.18],"rot":[0,0,0.35],"mat":"copper","group":"b"},
    {"id":"tuftB","parent":"body","kind":"cone","r":0.09,"len":0.22,"at":[0.05,-0.42,-0.18],"rot":[0,0,0.35],"mat":"copper","group":"b"},
    {"id":"belly","parent":"body","kind":"ball","r":[0.28,0.33,0.2],"at":[0.18,0.12,0.2],"mat":"plate"},
    {"id":"rivets","parent":"belly","kind":"mark","at":[0,0,0.19],"pts":[[-0.08,-0.2],[0.06,-0.24],[0.16,-0.14]],"w":0.02,"mat":"copper"},
    {"id":"gear","parent":"belly","kind":"cyl","axis":"z","r":0.13,"len":0.04,"at":[0.04,0.08,0.17],"mat":"copper","capMat":"brass","spokes":6,"spokeMat":"copper","hub":"steel"},
    {"id":"faceL","parent":"body","kind":"ball","r":[0.16,0.16,0.06],"at":[0.3,-0.22,0.17],"mat":"plate"},
    {"id":"faceR","parent":"body","kind":"ball","r":[0.16,0.16,0.06],"at":[0.3,-0.22,-0.17],"mat":"plate"},
    {"id":"eyeL","parent":"faceL","kind":"eye","r":0.1,"at":[0.04,0,0.04]},
    {"id":"eyeR","parent":"faceR","kind":"eye","r":0.1,"at":[0.04,0,0.04],"seed":0.1},
    {"id":"beak","parent":"body","kind":"cone","r":0.06,"len":0.16,"at":[0.4,-0.12,0],"rot":[0,0,2.6],"mat":"beak"},
    {"id":"feet","parent":"body","kind":"ball","r":[0.12,0.05,0.2],"at":[0.1,0.55,0],"mat":"copper"},
    {"id":"keyShaft","parent":"body","kind":"cyl","axis":"x","r":0.04,"len":0.25,"at":[-0.5,-0.05,0],"mat":"steel","z":-1},
    {"id":"key","parent":"body","kind":"node","at":[-0.64,-0.05,0]},
    {"id":"keyA","parent":"key","kind":"ball","r":[0.03,0.12,0.08],"at":[0,-0.1,0],"mat":"steel"},
    {"id":"keyB","parent":"key","kind":"ball","r":[0.03,0.12,0.08],"at":[0,0.1,0],"mat":"steel"},
    {"id":"wingF","parent":"rig","kind":"plate","at":[-0.05,-0.12,0.38],"pts":[[0.1,0],[-0.4,-0.25],[-1.1,-0.05],[-0.8,0.12],[-0.9,0.25],[-0.3,0.3]],"mat":"wingM","z":2},
    {"id":"feather","parent":"wingF","kind":"mark","at":[0,0,0.01],"pts":[[-0.2,0],[-0.6,-0.02],[-0.85,0.08]],"w":0.025,"mat":"copper"}
  ],
  "clip": "fly",
  "clips": {
    "fly": { "ch": {
      "rig": {"y":["abs",-0.12,1.1,0,0],"rz":["sin",0.05,1.1,0,0]},
      "wingF": {"rx":["sin",0.9,2.2,0,-0.3],"rz":["sin",0.2,2.2,0.25,0]},
      "wingB": {"rx":["sin",0.9,2.2,0,0.3],"rz":["sin",0.2,2.2,0.25,0]},
      "key": {"rx":["spin",1.5]},
      "gear": {"rz":["spin",-0.8]},
      "body": {"rz":["sin",0.04,0.5,0,0]},
      "faceL": {"rz":["sin",0.1,0.25,0,0]},
      "faceR": {"rz":["sin",0.1,0.25,0,0]}
    } }
  }
};
