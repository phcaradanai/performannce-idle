// Rig kits: reusable assemblies a model instances with { "kit": "folk", ... } (see js/rig.js, "Kits").
// Data only. Material names starting with $ are slots the instance fills ("mats": { "coat": "red" }); parts and clips
// are addressed from the model as "<instance>.<part>"; "over": { "<part>": { ...fields } } adjusts one instance.
export default {
  // a picture-book person: big head, bean body, double-jointed-looking tube limbs. Pivot at the hips; ~1.2 units tall
  // standing. Clips: stand, walk, run, sit, ride (hands forward, seated), wave, cheer, sing, pedal.
  "folk": {
    "parts": [
      { "id": "torso", "kind": "ball", "r": [0.2, 0.27, 0.17], "at": [0, 0, 0], "off": [0, -0.25, 0], "mat": "$coat" },
      { "id": "belt", "kind": "cyl", "axis": "y", "r": 0.19, "len": 0.05, "at": [0, -0.06, 0], "mat": "$trim" },
      { "id": "head", "group": "hd", "kind": "ball", "r": [0.23, 0.215, 0.21], "at": [0.02, -0.66, 0], "mat": "$skin" },
      { "id": "hair", "group": "hd", "parent": "head", "kind": "ball", "r": [0.24, 0.16, 0.22], "at": [-0.035, -0.085, 0], "mat": "$hair" },
      { "id": "eyeF", "parent": "head", "kind": "eye", "r": 0.043, "at": [0.155, -0.01, 0.105], "dot": true },
      { "id": "eyeB", "parent": "head", "kind": "eye", "r": 0.04, "at": [0.165, -0.01, -0.085], "dot": true, "seed": 0.07 },
      { "id": "nose", "group": "hd", "parent": "head", "kind": "ball", "r": 0.04, "at": [0.225, 0.035, 0.01], "mat": "$skin" },
      { "id": "blush", "parent": "head", "kind": "ball", "r": [0.05, 0.03, 0.02], "at": [0.13, 0.075, 0.155], "mat": "$blush", "z": 1 },
      { "id": "mouth", "parent": "head", "kind": "mark", "pts": [[0.11, 0.1], [0.155, 0.135], [0.2, 0.1]], "at": [0, 0, 0.13], "w": 0.03 },
      { "id": "armB", "kind": "capsule", "at": [0.0, -0.4, -0.16], "to": [0.06, 0.3, 0], "r0": 0.06, "r1": 0.05, "mat": "$coat" },
      { "id": "handB", "parent": "armB", "kind": "ball", "r": 0.06, "at": [0.06, 0.32, 0], "mat": "$skin" },
      { "id": "legB", "kind": "capsule", "at": [0.02, -0.02, -0.08], "to": [0, 0.4, 0], "r0": 0.075, "r1": 0.065, "mat": "$legs" },
      { "id": "footB", "parent": "legB", "kind": "ball", "r": [0.1, 0.055, 0.07], "at": [0.04, 0.43, 0], "mat": "$boots" },
      { "id": "legF", "kind": "capsule", "at": [0.02, -0.02, 0.08], "to": [0, 0.4, 0], "r0": 0.075, "r1": 0.065, "mat": "$legs" },
      { "id": "footF", "parent": "legF", "kind": "ball", "r": [0.1, 0.055, 0.07], "at": [0.04, 0.43, 0], "mat": "$boots" },
      { "id": "armF", "kind": "capsule", "at": [0.0, -0.4, 0.16], "to": [0.06, 0.3, 0], "r0": 0.06, "r1": 0.05, "mat": "$coat", "z": 2 },
      { "id": "handF", "parent": "armF", "kind": "ball", "r": 0.06, "at": [0.06, 0.32, 0], "mat": "$skin", "z": 2 }
    ],
    "clips": {
      "stand": { "ch": { "torso": { "sy": ["sin", 0.02, 0.5, 0, 0] }, "head": { "rz": ["sin", 0.04, 0.25, 0, 0] }, "armF": { "rz": ["sin", 0.05, 0.5, 0, 0.1] }, "armB": { "rz": ["sin", 0.05, 0.5, 0.5, -0.1] } } },
      "walk": { "ch": {
        "legF": { "rz": ["sin", 0.5, 1.6, 0, 0] }, "legB": { "rz": ["sin", 0.5, 1.6, 0.5, 0] },
        "armF": { "rz": ["sin", 0.45, 1.6, 0.5, 0] }, "armB": { "rz": ["sin", 0.45, 1.6, 0, 0] },
        "torso": { "y": ["abs", -0.03, 1.6, 0, 0] }, "head": { "y": ["abs", -0.03, 1.6, 0.05, 0], "rz": ["sin", 0.05, 0.8, 0, 0] } } },
      "run": { "ch": {
        "legF": { "rz": ["sin", 0.9, 2.6, 0, -0.15] }, "legB": { "rz": ["sin", 0.9, 2.6, 0.5, -0.15] },
        "armF": { "rz": ["sin", 0.9, 2.6, 0.5, -0.5] }, "armB": { "rz": ["sin", 0.9, 2.6, 0, -0.5] },
        "torso": { "rz": -0.2, "y": ["abs", -0.06, 2.6, 0, 0] }, "head": { "y": ["abs", -0.05, 2.6, 0.05, 0] } } },
      "sit": { "ch": { "legF": { "rz": -1.35 }, "legB": { "rz": -1.25 }, "armF": { "rz": ["sin", 0.06, 0.6, 0, -0.5] }, "armB": { "rz": -0.4 }, "head": { "rz": ["sin", 0.05, 0.3, 0, 0] } } },
      "ride": { "ch": { "legF": { "rz": -1.2 }, "legB": { "rz": -1.1 }, "armF": { "rz": -1.1 }, "armB": { "rz": -1.0 }, "torso": { "rz": -0.18, "y": ["sin", 0.012, 3, 0, 0] }, "head": { "rz": ["sin", 0.05, 0.4, 0, 0.1] } } },
      "pedal": { "ch": { "legF": { "rz": ["sin", 0.55, 1.3, 0, -0.7] }, "legB": { "rz": ["sin", 0.55, 1.3, 0.5, -0.7] }, "armF": { "rz": -1.0 }, "armB": { "rz": -0.9 }, "torso": { "rz": -0.1 } } },
      "wave": { "ch": { "armF": { "rz": ["sin", 0.45, 1.4, 0, -2.5] }, "armB": { "rz": 0.15 }, "head": { "rz": ["sin", 0.08, 0.7, 0, -0.05] }, "torso": { "sy": ["sin", 0.02, 0.7, 0, 0] } } },
      "cheer": { "ch": { "armF": { "rz": ["sin", 0.25, 2, 0, -2.7] }, "armB": { "rz": ["sin", 0.25, 2, 0.5, -2.6] }, "torso": { "y": ["abs", -0.06, 2, 0, 0] }, "head": { "y": ["abs", -0.06, 2, 0, 0] } } },
      "sing": { "ch": { "armF": { "rz": ["sin", 0.35, 0.25, 0, -1.7] }, "armB": { "rz": ["sin", 0.3, 0.25, 0.3, -1.2] }, "head": { "rz": ["sin", 0.1, 0.2, 0, -0.15] }, "torso": { "sy": ["sin", 0.03, 0.5, 0, 0] } } }
    }
  }
};
