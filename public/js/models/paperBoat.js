// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "paperBoat",
  "name": "The Paper Skyboat",
  "ink": 0.042,
  "cam": {"yaw":0.35,"pitch":0.2},
  "mats": {
    "paper": {"base":"#f6efdf","shade":"#d8ccb8","back":"#e2d6c2"},
    "paperDark": {"base":"#e2d4bc","back":"#cdbfa6"},
    "ink2": {"base":"#c97b78"},
    "mouse": {"base":"#b9b2c4"},
    "mouseIn": {"base":"#f1c4c8"},
    "coat": {"base":"#6f8fc4"},
    "lamp": {"base":"#ffe6a0","glow":true},
    "wood": {"base":"#9a6a48"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"hullB","parent":"rig","kind":"plate","at":[0,0,-0.24],"pts":[[-1.15,-0.1],[1.15,-0.12],[0.78,0.38],[-0.82,0.37]],"mat":"paperDark"},
    {"id":"floor","parent":"rig","kind":"plate","at":[0,0.3,0],"rot":[1.57,0,0],"pts":[[-0.8,-0.22],[0.78,-0.22],[0.78,0.22],[-0.8,0.22]],"mat":"paperDark","smooth":false},
    {"id":"sail","parent":"rig","kind":"plate","at":[0.05,0,0],"pts":[[-0.6,-0.02],[-0.1,-0.78],[0.55,-0.02]],"mat":"paper","smooth":false},
    {"id":"sailFold","parent":"sail","kind":"mark","at":[0,0,0.01],"pts":[[-0.1,-0.76],[0.1,-0.02]],"w":0.02,"mat":"paperDark"},
    {"id":"mouse","parent":"rig","kind":"ball","r":[0.17,0.19,0.16],"at":[-0.62,-0.12,0.04],"mat":"coat","group":"m"},
    {"id":"mHead","parent":"mouse","kind":"ball","r":[0.15,0.13,0.13],"at":[0.06,-0.2,0],"mat":"mouse","group":"m"},
    {"id":"mSnout","parent":"mHead","kind":"ball","r":[0.09,0.06,0.07],"at":[0.12,0.03,0],"mat":"mouse","group":"m"},
    {"id":"mNose","parent":"mHead","kind":"ball","r":0.03,"at":[0.21,0.02,0],"mat":"mouseIn"},
    {"id":"mEar","parent":"mHead","kind":"ball","r":[0.1,0.11,0.03],"at":[-0.04,-0.15,0.05],"mat":"mouse"},
    {"id":"mEarIn","parent":"mEar","kind":"ball","r":[0.06,0.07,0.02],"at":[0,0,0.02],"mat":"mouseIn"},
    {"id":"mEye","parent":"mHead","kind":"eye","r":0.03,"at":[0.08,-0.03,0.09],"dot":true},
    {"id":"mArm","parent":"mouse","kind":"capsule","at":[0.05,-0.05,0.12],"to":[0.15,-0.2,0],"r0":0.04,"r1":0.035,"mat":"mouse"},
    {"id":"lantern","parent":"mArm","kind":"lamp","r":0.06,"at":[0.17,-0.27,0],"mat":"lamp","glow":2.5},
    {"id":"mTail","parent":"mouse","kind":"mark","at":[0,0,0],"pts":[[-0.14,0.1],[-0.3,0.05],[-0.36,-0.12]],"w":0.025,"mat":"mouseIn","always":true},
    {"id":"hullF","parent":"rig","kind":"plate","at":[0,0,0.24],"pts":[[-1.15,-0.1],[-0.4,0.02],[0,0.08],[0.45,0.01],[1.15,-0.12],[0.78,0.38],[-0.82,0.37]],"mat":"paper"},
    {"id":"crease","parent":"hullF","kind":"mark","at":[0,0,0.01],"pts":[[-1,-0.02],[-0.45,0.13],[0,0.18],[0.5,0.12],[1,-0.04]],"w":0.03,"mat":"ink2"}
  ],
  "clip": "sail",
  "clips": {
    "sail": { "ch": {
      "rig": {"rz":["sin",0.07,0.42,0,0],"y":["sin",0.05,0.42,0.25,0]},
      "sail": {"sx":["sin",0.04,0.84,0,0]},
      "mHead": {"rz":["sin",0.12,0.42,0.3,0]},
      "mArm": {"rz":["sin",0.15,0.84,0,-0.2]},
      "mTail": {"rz":["sin",0.2,0.6,0,0]}
    } }
  }
};
