// Rigged model (Living Ink) · data only: the Visual Lab model workspace edits and saves this file. See js/rig.js.
export default {
  "id": "drummer",
  "name": "Pip, the Hand-Drummer",
  "event": "concert",
  "ground": 0,
  "viewScale": 0.85,
  "gameScale": 1.33,
  "sceneAt": 14,
  "ink": 0.045,
  "cam": {"yaw":-0.5,"pitch":0.12},
  "mats": {
    "coat": {"base":"coral"},
    "trim": {"base":"cream"},
    "skin": {"base":"#f1c7a0"},
    "skin2": {"base":"#c98d64"},
    "skin3": {"base":"#8f5f45"},
    "blush": {"base":"#f08f86"},
    "boots": {"base":"#4a3646"},
    "hair": {"base":"#c9925a"},
    "legs": {"base":"#5a4a5e"},
    "drum": {"base":"coral","gloss":0.3},
    "drumHead": {"base":"cream"},
    "rope": {"base":"#8a5a38"}
  },
  "parts": [
    {"id":"rig","kind":"node","at":[0,0,0]},
    {"id":"p","parent":"rig","kit":"folk","at":[0,-0.45,0],"s":0.95,"clip":"stand","mats":{"coat":"coat","trim":"trim","skin":"skin3","hair":"hair","legs":"legs","boots":"boots","blush":"blush"}},
    {"id":"drum","parent":"rig","kind":"cyl","axis":"y","r":0.24,"r1":0.2,"len":0.5,"at":[0.42,-0.25,0.05],"mat":"drum","capMat":"drumHead"},
    {"id":"drumRope","parent":"drum","kind":"mark","at":[0,0,0.23],"pts":[[-0.18,-0.2],[0,0.15],[0.18,-0.2]],"w":0.025,"mat":"rope"},
    {"id":"beat","parent":"drum","kind":"sparkle","at":[0,-0.45,0],"n":2,"r":0.06,"spread":0.3,"rate":1.2,"mat":"drumHead"}
  ],
  "clip": "play",
  "clips": {
    "stand": { "ch": {

    } },
    "play": { "ch": {
      "p.armF": {"rz":["abs",-0.5,1.2,0,-0.9]},
      "p.armB": {"rz":["abs",-0.5,1.2,0.5,-0.8]},
      "p.head": {"rz":["sin",0.08,1.2,0,0]},
      "p.torso": {"y":["abs",-0.02,1.2,0,0]},
      "drum": {"sy":["abs",0.03,1.2,0,0]}
    } }
  }
};
