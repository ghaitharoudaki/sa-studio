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
};

export const PROCEDURAL_UV_METRES_PER_UNIT = 1;

// Furniture and decor for the optional room view, loaded only when a visitor
// turns the room on. Real sizes in metres; the room layouts place them.
export const ROOM_MODELS = {
  coffeeTable: '/models/coffee-table.v1.glb', // 1.30 × 0.49 m round
  pottedPlant: '/models/potted-plant.v1.glb', // 0.70 wide, 0.84 tall
  ceramicVase: '/models/ceramic-vase.v1.glb', // 0.20 × 0.40 m
  pictureFrame: '/models/picture-frame.v1.glb', // 0.75 × 0.50 m, centred
  sideTable: '/models/side-table.v2.glb', // 0.55 × 0.46, 0.55 tall
  planterBox: '/models/planter-box.v1.glb', // 0.91 × 0.42, 0.42 tall
  lantern: '/models/lantern.v1.glb', // 0.22 wide, 0.53 tall
  pendantLamp: '/models/pendant-lamp.v1.glb', // 0.43 wide, hangs 0.22-1.17 m
};

// Camera limits while the room is shown, merged over SCENE_PRESETS: the
// camera stays in front of the back wall and over the room's floor.
export const ROOM_CAMERA = {
  sofa: { azimuthRange: [-70, 70], distanceRange: [1.4, 5] },
  loungeChair: { azimuthRange: [-75, 75], distanceRange: [1.2, 4.5] },
  curtains: { distanceRange: [2, 5.5] },
  wall: { distanceRange: [1.5, 5.5] },
  borders: { azimuthRange: [-70, 70] },
};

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
  'Coffee Table Round 01 by Ulan Cabanilla, Poly Haven, CC0',
  'Potted Plant 02 by Rico Cilliers, Poly Haven, CC0',
  'Ceramic Vase 01 by James Ray Cock, Poly Haven, CC0',
  'Hanging Picture Frame 02 by James Ray Cock, Poly Haven, CC0',
  'Side Table 01 by James Ray Cock, Poly Haven, CC0',
  'Planter Box 01 by James Ray Cock, Poly Haven, CC0',
  'Wooden Lantern 01 by James Ray Cock, Poly Haven, CC0',
  'Modern Ceiling Lamp 01 by James Ray Cock, Poly Haven, CC0',
];
