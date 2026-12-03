// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "boltRunner",
  "name": "Juniper, the Relay Runner",
  "ink": 0.045,
  "cam": {"yaw":0.25,"pitch":0.1},
  "mats": {
    "vest": {"base":"#d9534f"},
    "vestTrim": {"base":"#fbf3df"},
    "shorts": {"base":"#3f5e86"},
    "skin": {"base":"#f1c7a0"},
    "skin2": {"base":"#c98d64"},
    "skin3": {"base":"#8f5f45"},
    "blush": {"base":"#f08f86"},
    "boots": {"base":"#4a3646"},
    "hair": {"base":"#2f2530"},
    "band": {"base":"#f0b84e"},
    "baton": {"base":"#e6d6b0","gloss":0.5},
    "flame": {"base":"#ffcf6a","glow":true},
    "shoe": {"base":"#f4f0e6"},
    "dust": {"base":"#e8dcc0","alpha":0.7}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"kid","parent":"rig","kit":"folk","at":[0,0.07,0],"s":0.88,"clip":"run","mats":{"coat":"vest","trim":"vestTrim","skin":"skin2","hair":"hair","legs":"shorts","boots":"shoe","blush":"blush"}},
    {"id":"pony","parent":"kid.head","kind":"ball","r":[0.14,0.08,0.08],"at":[-0.28,-0.1,0],"rot":[0,0,-0.5],"mat":"hair"},
    {"id":"band","parent":"kid.head","kind":"cyl","axis":"y","r":0.235,"len":0.05,"at":[-0.02,-0.1,0],"mat":"band"},
    {"id":"bib","parent":"kid.torso","kind":"plate","at":[0.06,-0.22,0.17],"pts":[[-0.1,-0.08],[0.1,-0.08],[0.1,0.08],[-0.1,0.08]],"mat":"vestTrim","smooth":false},
    {"id":"bibNo","parent":"bib","kind":"mark","at":[0,0,0.01],"pts":[[-0.02,-0.05],[0,-0.06],[0,0.05]],"w":0.025,"mat":"vest"},
    {"id":"baton","parent":"kid.handF","kind":"cyl","axis":"y","r":0.035,"r1":0.05,"len":0.36,"at":[0.03,-0.06,0.06],"rot":[0,0,1.15],"mat":"baton","z":3},
    {"id":"batonFire","parent":"baton","kind":"flame","at":[0,-0.19,0],"w":0.09,"h":0.3,"heat":0.8,"seed":3,"z":2},
    {"id":"dust","parent":"rig","kind":"puffs","at":[-0.4,0.55,0],"n":3,"r":0.045,"spread":0.4,"rate":1.4,"mat":"dust","z":-2}
  ],
  "clip": "run",
  "clips": {
    "run": { "ch": {
      "rig": {"rz":["sin",0.03,2.6,0,0]}
    } }
  }
};
