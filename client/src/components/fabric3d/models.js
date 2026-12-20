// Model manifest for the 3D fabric viewer.
//
// uvMetresPerUnit is how many metres of real surface one UV unit spans on a
// model's fabric part, printed by `npm run models`. Procedural meshes have UVs
// in metres, so theirs is 1. Bump the file version (and re-run the script)
// whenever a model changes: /models/ files are cached forever.

export const MODELS = {
  sofa: {
    url: '/models/sofa.v1.glb',
    fabricMaterial: 'fabric',
    uvMetresPerUnit: 3.28,
  },
  loungeChair: {
    url: '/models/lounge-chair.v1.glb',
    fabricMaterial: 'fabric',
    uvMetresPerUnit: 2.97,
  },
  sideTable: {
    url: '/models/side-table.v1.glb',
  },
};

export const PROCEDURAL_UV_METRES_PER_UNIT = 1;

// Camera start and orbit limits per scene. Angles in degrees; polar is
// measured from straight above (90 = level); azimuth is measured from straight
// in front (0), and a null azimuthRange lets the camera go all the way round.
// fitWidth is how many metres must stay visible across a narrow (portrait)
// canvas: the start distance grows to fit it, within distanceRange.
export const SCENE_PRESETS = {
  sofa: {
    target: [0, 0.42, -0.1],
    azimuthDeg: 28,
    eyeHeight: 1.0,
    distance: 3.4,
    fitWidth: 2.8,
    polar: [35, 85],
    distanceRange: [1.4, 6],
    azimuthRange: null,
  },
  curtains: {
    target: [0, 1.25, 0],
    azimuthDeg: -12,
    eyeHeight: 1.4,
    distance: 5,
    fitWidth: 3.1,
    polar: [60, 95],
    distanceRange: [2, 7],
    azimuthRange: [-50, 50],
  },
  wall: {
    target: [0, 1.3, 0],
    azimuthDeg: 0,
    eyeHeight: 1.4,
    distance: 5,
    fitWidth: 3.3,
    polar: [60, 95],
    distanceRange: [1.5, 7],
    azimuthRange: [-45, 45],
  },
  loungeChair: {
    target: [0, 0.5, 0],
    azimuthDeg: 30,
    eyeHeight: 0.9,
    distance: 2.6,
    fitWidth: 1.7,
    polar: [35, 85],
    distanceRange: [1.2, 4.5],
    azimuthRange: null,
  },
  borders: {
    target: [0, 0.3, 0],
    azimuthDeg: 0,
    eyeHeight: 0.55,
    distance: 1.2,
    fitWidth: 0.85,
    polar: [30, 95],
    distanceRange: [0.5, 2.5],
    azimuthRange: [-80, 80],
  },
};

// Shown by the viewer's "Model credits" button. Model names, authors and
// licence names are not translated.
export const MODEL_CREDITS = [
  'Glam Velvet Sofa © 2021 Wayfair, CC BY 4.0',
  'Mid Century Lounge Chair by Kuutti Siitonen, Poly Haven, CC0',
  'Classic Nightstand 01 by Kirill Sannikov, Poly Haven, CC0',
];
