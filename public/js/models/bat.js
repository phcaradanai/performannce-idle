// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "bat",
  "name": "The Count, in Bat Form",
  "event": "batNoble",
  "ground": 0.6,
  "viewScale": 1.2,
  "gameScale": 1.1,
  "sceneAt": 1,
  "ink": 0.045,
  "cam": {"yaw":0,"pitch":0.12},
  "mats": {
    "fur": {"base":"#8e7599"},
    "wing": {"base":"#5b446c","back":"#3b2c4a"},
    "ear": {"base":"#5d496e"},
    "eye": {"base":"#ffd876","glow":true},
    "fang": {"base":"#ffffff"},
    "star": {"base":"#ffe078","glow":true}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"wingL","parent":"rig","kind":"plate","at":[-0.12,-0.05,0],"pts":[[0,0],[-0.45,-0.38],[-0.92,-0.14],[-0.72,0.06],[-0.5,0],[-0.36,0.14],[-0.15,0.1]],"mat":"wing"},
    {"id":"wingR","parent":"rig","kind":"plate","at":[0.12,-0.05,0],"pts":[[0,0],[0.45,-0.38],[0.92,-0.14],[0.72,0.06],[0.5,0],[0.36,0.14],[0.15,0.1]],"mat":"wing"},
    {"id":"body","parent":"rig","kind":"ball","r":[0.24,0.28,0.2],"at":[0,0.02,0],"mat":"fur"},
    {"id":"earL","parent":"body","kind":"cone","r":0.07,"len":0.24,"at":[-0.12,-0.2,0],"rot":[0,0,-0.35],"mat":"ear"},
    {"id":"earR","parent":"body","kind":"cone","r":0.07,"len":0.24,"at":[0.12,-0.2,0],"rot":[0,0,0.35],"mat":"ear"},
    {"id":"eyeL","parent":"body","kind":"lamp","r":0.05,"at":[-0.09,-0.06,0.18],"mat":"eye","glow":1.6},
    {"id":"eyeR","parent":"body","kind":"lamp","r":0.05,"at":[0.09,-0.06,0.18],"mat":"eye","glow":1.6},
    {"id":"fangs","parent":"body","kind":"plate","at":[0,0.08,0.19],"pts":[[-0.07,0],[-0.04,0.07],[-0.01,0],[0.01,0],[0.04,0.07],[0.07,0]],"mat":"fang","smooth":false},
    {"id":"dizzy","parent":"body","kind":"sparkle","at":[0,-0.4,0],"n":3,"r":0.07,"spread":0.35,"rate":1.4,"mat":"star"}
  ],
  "clip": "fly",
  "clips": {
    "fly": { "ch": {
      "wingL": {"rz":["sin",0.55,2.6,0,0],"sy":["sin",0.15,2.6,0.25,0]},
      "wingR": {"rz":["sin",-0.55,2.6,0,0],"sy":["sin",0.15,2.6,0.25,0]},
      "rig": {"y":["sin",0.05,2.6,0.5,0]},
      "dizzy": {"vis":-1}
    } },
    "dizzy": { "ch": {
      "wingL": {"rz":["sin",0.2,1.2,0,0]},
      "wingR": {"rz":["sin",-0.2,1.2,0,0]},
      "rig": {"rz":["sin",0.15,0.8,0,0]},
      "eyeL": {"s":["sin",0.3,3,0,0]},
      "eyeR": {"s":["sin",0.3,3,0.5,0]}
    } },
    "splat": { "ch": {
      "wingL": {"rz":-0.15},
      "wingR": {"rz":0.15},
      "body": {"sy":-0.12,"sx":0.12},
      "dizzy": {"vis":-1}
    } }
  }
};
