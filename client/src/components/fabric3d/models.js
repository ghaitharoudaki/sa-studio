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
// measured from straight above (90 = level). azimuth limits are relative to
// the start view; null means the camera can go all the way round.
export const SCENE_PRESETS = {
  sofa: {
    target: [0, 0.42, -0.1],
    azimuthDeg: 28,
    eyeHeight: 1.0,
    distance: 3.4,
    polar: [35, 85],
    distanceRange: [1.4, 5],
    azimuthRange: null,
  },
  curtains: {
    target: [0, 1.3, 0],
    azimuthDeg: -12,
    eyeHeight: 1.4,
    distance: 4.2,
    polar: [60, 95],
    distanceRange: [2, 6],
    azimuthRange: [-50, 50],
  },
  wall: {
    target: [0, 1.25, 0],
    azimuthDeg: 0,
    eyeHeight: 1.4,
    distance: 4.5,
    polar: [60, 95],
    distanceRange: [1.5, 6],
    azimuthRange: [-45, 45],
  },
  loungeChair: {
    target: [0, 0.5, 0],
    azimuthDeg: 30,
    eyeHeight: 0.9,
    distance: 2.6,
    polar: [35, 85],
    distanceRange: [1.2, 4],
    azimuthRange: null,
  },
  borders: {
    target: [0, 0.3, 0],
    azimuthDeg: 0,
    eyeHeight: 0.55,
    distance: 1.2,
    polar: [30, 95],
    distanceRange: [0.5, 2.2],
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
